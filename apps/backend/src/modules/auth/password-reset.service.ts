import { createHmac, randomBytes, randomInt } from "node:crypto";
import { getAuthConfig } from "../../config/auth.js";
import { AuthError } from "../../errors/auth.error.js";
import { createPasswordResetMailer } from "../../integrations/email/email.service.js";
import type { PasswordResetEmailData } from "../../integrations/email/email.service.js";
import { recordRateLimitAudit } from "../../services/security-audit.service.js";
import { createOpaqueToken, hashOpaqueToken } from "../../utils/crypto.js";
import { AccountRateLimiter, AccountRateLimitError } from "./account-rate-limit.service.js";
import { createPasswordResetRepository } from "./password-reset.repository.js";
import { validatePasswordResetRequest, validatePasswordResetConfirm, validatePasswordResetOtp } from "./password-reset.validator.js";
import { hashPassword } from "./password.service.js";
import type { PasswordResetResponseDto, PasswordResetConfirmResponseDto } from "./auth.dto.js";

export const PASSWORD_RESET_DISPATCH_CONFIG = Object.freeze({ concurrency: 2, capacity: 100 });
export const PASSWORD_RESET_MESSAGE = "Nếu tài khoản đủ điều kiện, bạn sẽ nhận được email hướng dẫn khôi phục mật khẩu.";

type Dependencies = {
  repository?: Omit<ReturnType<typeof createPasswordResetRepository>, "exchangeOtp"> & Partial<Pick<ReturnType<typeof createPasswordResetRepository>, "exchangeOtp">>;
  sendEmail?: (data: PasswordResetEmailData) => Promise<void>;
};

// A bounded, process-local dispatcher keeps DB/SMTP/account state out of HTTP response timing.
// This is intentionally not a durable mail outbox: callers can retry after process interruption.
export function createPasswordResetService(dependencies: Dependencies = {}) {
  const repository = dependencies.repository ?? createPasswordResetRepository();
  const requestLimiter = new AccountRateLimiter();
  const confirmLimiter = new AccountRateLimiter();
  const otpLimiter = new AccountRateLimiter();
  // Per-process key: restart invalidates outstanding codes, preventing attempt-budget resets
  // against a surviving OTP. Reset grants remain database-backed and usable until expiry.
  const otpKey = randomBytes(32);
  const cooldowns = new Map<string, number>();
  const pending: Array<{ email: string; challenge: string }> = [];
  function otpDigest(email: string, challenge: string, code: string): string {
    return createHmac("sha256", otpKey).update(JSON.stringify(["password-reset-otp-v1", email, challenge, code])).digest("hex");
  }
  const idleWaiters: Array<() => void> = [];
  let active = 0;
  let scheduled = false;
  let lastWarning = 0;

  function warn(): void {
    if (Date.now() - lastWarning < 60_000) return;
    lastWarning = Date.now();
    console.warn("[PASSWORD_RESET] Background delivery unavailable; retry may be needed.");
  }

  async function deliver(email: string, challenge: string): Promise<void> {
    const token = randomInt(0, 1_000_000).toString().padStart(6, "0");
    const tokenHash = otpDigest(email, challenge, token);
    const issued = await repository.issue(email, tokenHash, Math.min(10, getAuthConfig().passwordResetTtlMinutes));
    if (!issued) return;
    try {
      const send = dependencies.sendEmail ?? createPasswordResetMailer();
      await send({ email: issued.email, token, expiresAt: issued.expiresAt });
    } catch {
      // Preserve previously delivered tokens; this transaction only revokes the newly issued one.
      await repository.deliveryFailed(issued.userId, issued.id);
      warn();
    }
  }

  function pump(): void {
    scheduled = false;
    while (active < PASSWORD_RESET_DISPATCH_CONFIG.concurrency && pending.length > 0) {
      const { email, challenge } = pending.shift()!;
      active += 1;
      void deliver(email, challenge).catch(warn).finally(() => {
        active -= 1;
        pump();
      });
    }
    if (active === 0 && pending.length === 0) idleWaiters.splice(0).forEach(resolve => resolve());
  }

  function request(input: unknown): PasswordResetResponseDto & { challenge: string } {
    const { email } = validatePasswordResetRequest(input);
    const challenge = createOpaqueToken().token;
    const result = { message: PASSWORD_RESET_MESSAGE, challenge };
    try {
      // Count every request, independent of existence, eligibility and delivery outcome.
      requestLimiter.reserve(email)("FAILURE");
    } catch (error) {
      if (!(error instanceof AccountRateLimitError)) throw error;
      void recordRateLimitAudit("ACCOUNT", "password-resets").catch(warn);
      return result;
    }
    const now = Date.now();
    for (const [key, until] of cooldowns) if (until <= now) cooldowns.delete(key);
    const accountKey = createHmac("sha256", otpKey).update(email).digest("hex");
    if (cooldowns.has(accountKey) || cooldowns.size >= 10_000) return result;
    if (pending.length + active < PASSWORD_RESET_DISPATCH_CONFIG.capacity) {
      cooldowns.set(accountKey, now + 60_000);
      pending.push({ email, challenge });
      if (!scheduled) { scheduled = true; setImmediate(pump); }
    } else {
      warn();
    }
    return result;
  }

  async function verifyOtp(input: unknown): Promise<{ token: string }> {
    const { email, challenge, code } = validatePasswordResetOtp(input);
    // Count every well-formed verification attempt, even for an unknown email.
    try { otpLimiter.reserve(email)("FAILURE"); }
    catch (error) {
      if (error instanceof AccountRateLimitError) await recordRateLimitAudit("ACCOUNT", "password-resets/confirm");
      throw error;
    }
    const grant = createOpaqueToken();
    const exchange = repository.exchangeOtp;
    if (!exchange || !await exchange(email, otpDigest(email, challenge, code), grant.tokenHash)) {
      throw new AuthError("INVALID_PASSWORD_RESET_TOKEN", 400, "Mã xác nhận không hợp lệ hoặc đã hết hạn.");
    }
    return { token: grant.token };
  }

  async function confirm(input: unknown): Promise<PasswordResetConfirmResponseDto> {
    const { token, newPassword } = validatePasswordResetConfirm(input);
    const tokenHash = hashOpaqueToken(token);
    const candidate = await repository.findCandidate(tokenHash);
    const invalid = () => new AuthError("INVALID_PASSWORD_RESET_TOKEN", 400, "Liên kết khôi phục không hợp lệ hoặc đã hết hạn.");
    if (!candidate) throw invalid();
    try {
      // Bound expensive password hashing per account across its valid reset tokens.
      confirmLimiter.reserve(candidate.user_id.toString())("FAILURE");
    } catch (error) {
      if (!(error instanceof AccountRateLimitError)) throw error;
      await recordRateLimitAudit("ACCOUNT", "password-resets/confirm");
      throw error;
    }
    const passwordHash = await hashPassword(newPassword);
    if (!await repository.confirm(candidate.user_id, tokenHash, passwordHash)) throw invalid();
    return { message: "Mật khẩu đã được cập nhật. Vui lòng đăng nhập lại.", signInRequired: true };
  }

  function whenIdle(): Promise<void> {
    if (!scheduled && active === 0 && pending.length === 0) return Promise.resolve();
    return new Promise(resolve => idleWaiters.push(resolve));
  }

  return { request, verifyOtp, confirm, whenIdle };
}

export const passwordResetService = createPasswordResetService();
