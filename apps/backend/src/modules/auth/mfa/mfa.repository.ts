import { getAdminMfaEmail } from "./mfa-email.config.js";
import { findActiveSessionInTransaction } from "../session.repository.js";
import type { SessionPrincipal } from "../session.repository.js";
import { isValidTokenHash } from "../token.service.js";
import { getPrismaClient } from "../../../config/prisma.js";
import { requireEnabledMfaConfig } from "../../../config/mfa.js";
import type { MfaConfig } from "../../../config/mfa.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { ROLES, isValidRoleCode } from "../../../constants/roles.js";
import { isValidPermissionCode } from "../../../constants/permissions.js";
import { MFA_CONSTANTS as C } from "./mfa.constants.js";
import type { BoundMfaChallengeKind, EncryptedMfaSecret } from "./mfa.types.js";
import { createMfaChallengeToken, createMfaCredentialBinding, verifyMfaCredentialBinding,
  hashMfaChallengeToken, decryptMfaSecret, createMfaRecoveryCodes, hashMfaRecoveryCode } from "./mfa-crypto.service.js";
import { matchMfaTotp } from "./mfa-totp.service.js";

// Internal repository only. No HTTP endpoint or session issuance in B04.5.
// All callers must authenticate their password/bootstrap proof before invoking
// mutation methods; B04.6–B04.9 own that orchestration. Never expose rows to clients.
export class MfaRepositoryError extends Error {
  constructor() { super("MFA operation could not be completed."); this.name = "MfaRepositoryError"; }
}
function requireOne(count: number): void { if (count !== 1) throw new MfaRepositoryError(); }
function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < 1n || id > C.maxUnsignedBigInt) throw new MfaRepositoryError();
}
const activeChallenge = { consumed_at: null, revoked_at: null } as const;
const activeCode = { used_at: null, revoked_at: null } as const;
const accountSelect = { id: true, email: true, password_hash: true, status: true,
  email_verified_at: true, deleted_at: true } as const;
type Account = Prisma.usersGetPayload<{ select: typeof accountSelect }>;
const methodSelect = { id: true, user_id: true, generation: true, status: true,
  secret_ciphertext: true, secret_nonce: true, secret_tag: true, key_id: true,
  enrollment_expires_at: true, confirmed_at: true, revoked_at: true, last_used_step: true,
  failure_window_started_at: true, failed_attempts: true, locked_until: true } as const;
type Method = Prisma.user_mfa_methodsGetPayload<{ select: typeof methodSelect }>;
const challengeSelect = { id: true, user_id: true, method_id: true, method_generation: true,
  kind: true, credential_binding: true, binding_key_id: true, platform: true, device_name: true,
  expires_at: true, consumed_at: true, revoked_at: true, failed_attempts: true } as const;
type Challenge = Prisma.user_mfa_challengesGetPayload<{ select: typeof challengeSelect }>;
export type MfaVerificationFailure = { readonly status: "INVALID" | "LOCKED" };
export type MfaTotpResult = MfaVerificationFailure | { readonly status: "VERIFIED"; readonly step: bigint;
  readonly challengeId: bigint; readonly methodId: bigint; readonly generation: bigint;
  readonly recoveryCodes: readonly string[]; readonly deviceName: string | null; readonly verifiedAt: Date };
export type MfaRecoveryResult = MfaVerificationFailure | { readonly status: "VERIFIED"; readonly methodId: bigint;
  readonly generation: bigint };
export type MfaLoginCompletion<T> = MfaVerificationFailure | { readonly status: "SUCCESS"; readonly result: T };
export interface MfaLoginSessionInput {
  readonly refreshTokenHash: string;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}
const invalid = (): MfaVerificationFailure => ({ status: "INVALID" });
const locked = (): MfaVerificationFailure => ({ status: "LOCKED" });

function encrypted(method: Method): EncryptedMfaSecret {
  if (!method.secret_ciphertext || !method.secret_nonce || !method.secret_tag || !method.key_id) throw new MfaRepositoryError();
  return { secret_ciphertext: method.secret_ciphertext, secret_nonce: method.secret_nonce,
    secret_tag: method.secret_tag, key_id: method.key_id };
}
function methodEligible(method: Method, kind: BoundMfaChallengeKind, now: Date): boolean {
  return kind === "ENROLL"
    ? method.status === "PENDING" && method.enrollment_expires_at !== null && method.enrollment_expires_at > now
    : method.status === "ACTIVE" && method.confirmed_at !== null && method.revoked_at === null;
}
function methodLocked(method: Method, now: Date): boolean {
  return (method.locked_until !== null && method.locked_until > now) ||
    (method.failed_attempts >= C.maxFailedAttempts && method.failure_window_started_at !== null &&
      now.getTime() - method.failure_window_started_at.getTime() < C.failureWindowMs);
}
function credential(account: Account, method: Method, kind: BoundMfaChallengeKind) {
  if (!account.email) throw new MfaRepositoryError();
  return { userId: account.id, methodId: method.id, generation: method.generation,
    kind, email: account.email, passwordHash: account.password_hash };
}
function emailLoginCredential(account: Account, method: Method, token: string, code: string) {
  const base = credential(account, method, "LOGIN");
  return { ...base, passwordHash: `${base.passwordHash}\0email-otp/v1\0${token}\0${code}\0${getAdminMfaEmail()}` };
}
function lifetime(kind: BoundMfaChallengeKind): number {
  return kind === "ENROLL" ? C.enrollmentChallengeMs : kind === "LOGIN" ? C.loginChallengeMs : C.recoveryChallengeMs;
}

class MfaRepository {
  private passwordSnapshotChecked = false;
  private enrollmentAuthorized = false;
  private enrollmentStarted = false;
  private enrollmentChallengeIssued = false;
  constructor(private readonly tx: Prisma.TransactionClient, private readonly account: Account,
    private readonly config: MfaConfig) {}

  assertReadyToCommit(): void {
    if (this.enrollmentAuthorized || (this.enrollmentStarted && !this.enrollmentChallengeIssued)) throw new MfaRepositoryError();
  }

  // Never serialize account, password hash, or secret-bearing method rows.
  get userId(): bigint { return this.account.id; }
  async findMethod(): Promise<Method | null> {
    return this.tx.user_mfa_methods.findUnique({ where: { user_id: this.userId }, select: methodSelect });
  }
  assertPasswordSnapshot(email: string, expectedPasswordHash: string): void {
    if (this.account.email !== email || this.account.password_hash !== expectedPasswordHash) throw new MfaRepositoryError();
    this.passwordSnapshotChecked = true;
  }
  private async audit(action: "MFA_TOTP_VERIFIED" | "MFA_EMAIL_OTP_VERIFIED" | "MFA_ENROLLMENT_CONFIRMED" | "MFA_VERIFICATION_FAILED" |
    "MFA_RECOVERY_CODE_USED" | "MFA_SESSIONS_REVOKED" | "MFA_CHALLENGE_ISSUED" | "MFA_BOOTSTRAP_CONSUMED" |
    "MFA_ENROLLMENT_STARTED", entityId: bigint, details: Prisma.InputJsonObject): Promise<void> {
    await this.tx.audit_logs.create({ data: { actor_id: this.userId, action,
      entity_type: "USER_MFA", entity_id: entityId, details }, select: { id: true } });
  }
  private async revokeOpenChallenges(now = new Date()): Promise<number> {
    const result = await this.tx.user_mfa_challenges.updateMany({ where: { user_id: this.userId, ...activeChallenge }, data: { revoked_at: now } });
    return result.count;
  }
  private async revokeUnusedRecoveryCodes(method: Method, now = new Date()): Promise<number> {
    if (method.user_id !== this.userId) throw new MfaRepositoryError();
    const result = await this.tx.user_mfa_recovery_codes.updateMany({ where: { method_id: method.id, ...activeCode }, data: { revoked_at: now } });
    return result.count;
  }
  private async revokeSessions(now = new Date()): Promise<number> {
    // Match existing password reset/session lock ordering.
    await this.tx.$queryRaw`SELECT id FROM user_sessions WHERE user_id = ${this.userId} ORDER BY id FOR UPDATE`;
    const sessions = await this.tx.user_sessions.updateMany({ where: { user_id: this.userId, revoked_at: null }, data: { revoked_at: now } });
    await this.tx.session_refresh_tokens.updateMany({ where: { user_sessions: { user_id: this.userId }, revoked_at: null }, data: { revoked_at: now } });
    await this.audit("MFA_SESSIONS_REVOKED", this.userId, { count: sessions.count });
    return sessions.count;
  }
  // Only an operator-provisioned BOOTSTRAP, plus a password proof checked by
  // the enrollment service, may start initial or expired/revoked enrollment.
  async consumeBootstrap(token: unknown): Promise<boolean> {
    if (!this.passwordSnapshotChecked || this.enrollmentAuthorized || this.enrollmentStarted) throw new MfaRepositoryError();
    const now = new Date();
    const hash = hashMfaChallengeToken(token);
    if (!hash) return false;
    const method = await this.findMethod();
    if (method && (method.status === "ACTIVE" || methodLocked(method, now) ||
      (method.status === "PENDING" && method.enrollment_expires_at !== null && method.enrollment_expires_at > now))) return false;
    const row = await this.tx.user_mfa_challenges.findUnique({ where: { token_hash: new Uint8Array(hash) }, select: challengeSelect });
    if (!row || row.user_id !== this.userId || row.kind !== "BOOTSTRAP" || row.method_id !== null ||
      row.method_generation !== null || row.credential_binding !== null || row.binding_key_id !== null ||
      row.platform !== null || row.device_name !== null || row.consumed_at || row.revoked_at ||
      row.failed_attempts >= C.maxFailedAttempts || row.expires_at <= now) return false;
    requireOne((await this.tx.user_mfa_challenges.updateMany({ where: { id: row.id, user_id: this.userId,
      kind: "BOOTSTRAP", ...activeChallenge, expires_at: { gt: now } }, data: { consumed_at: now } })).count);
    await this.audit("MFA_BOOTSTRAP_CONSUMED", row.id, { kind: "BOOTSTRAP" });
    this.enrollmentAuthorized = true;
    return true;
  }
  // Must follow bootstrap consumption or recovery proof in the same transaction.
  // Ciphertext is generated for nextGeneration under the locked current method.
  async beginEnrollment(nextGeneration: bigint, secret: EncryptedMfaSecret): Promise<{ id: bigint; generation: bigint }> {
    if (!this.enrollmentAuthorized || this.enrollmentStarted) throw new MfaRepositoryError();
    const method = await this.findMethod();
    const now = new Date();
    assertId(nextGeneration);
    if (method?.status === "ACTIVE" || (method && methodLocked(method, now)) ||
      nextGeneration !== (method ? method.generation + 1n : 1n) ||
      secret.secret_ciphertext.byteLength !== C.secretBytes || secret.secret_nonce.byteLength !== C.nonceBytes ||
      secret.secret_tag.byteLength !== C.tagBytes || secret.key_id !== this.config.activeKeyId) throw new MfaRepositoryError();
    // AAD verification also prevents an encrypted secret for the wrong generation.
    const verifiedSecret = decryptMfaSecret(this.config, { userId: this.userId, generation: nextGeneration }, secret);
    verifiedSecret.fill(0);
    const state = { generation: nextGeneration, status: "PENDING" as const,
      secret_ciphertext: new Uint8Array(secret.secret_ciphertext),
      secret_nonce: new Uint8Array(secret.secret_nonce),
      secret_tag: new Uint8Array(secret.secret_tag), key_id: secret.key_id,
      enrollment_expires_at: new Date(now.getTime() + C.enrollmentChallengeMs),
      confirmed_at: null, revoked_at: null, last_used_step: null, failure_window_started_at: null,
      failed_attempts: 0, locked_until: null, updated_at: now };
    await this.revokeOpenChallenges(now);
    if (method) await this.revokeUnusedRecoveryCodes(method, now);
    await this.revokeSessions(now);
    const result = method
      ? await this.tx.user_mfa_methods.update({ where: { id: method.id }, data: state, select: { id: true, generation: true } })
      : await this.tx.user_mfa_methods.create({ data: { user_id: this.userId, ...state, created_at: now }, select: { id: true, generation: true } });
    await this.audit("MFA_ENROLLMENT_STARTED", result.id, { generation: result.generation.toString() });
    this.enrollmentAuthorized = false;
    this.enrollmentStarted = true;
    return result;
  }
  async issueBoundChallenge(kind: BoundMfaChallengeKind, deviceName: string | null = null, emailCode?: string): Promise<{ token: string; expiresAt: Date } | null> {
    if (kind === "ENROLL" ? !this.enrollmentStarted : !this.passwordSnapshotChecked) throw new MfaRepositoryError();
    if (!["ENROLL", "LOGIN", "RECOVERY"].includes(kind) || (kind !== "LOGIN" && deviceName !== null) ||
      (deviceName !== null && (deviceName.length < 1 || deviceName.length > 150 || /[\x00-\x1f\x7f]/u.test(deviceName)))) throw new MfaRepositoryError();
    const method = await this.findMethod();
    const now = new Date();
    if (!method || !methodEligible(method, kind, now) || methodLocked(method, now)) return null;
    // A valid password does not permit unlimited email sends. This cooldown is durable.
    if (kind === "LOGIN" && await this.tx.user_mfa_challenges.findFirst({ where: {
      user_id: this.userId, kind: "LOGIN", created_at: { gt: new Date(now.getTime() - 60_000) },
    }, select: { id: true } })) return null;
    // One outstanding bound challenge per user; reissuance never clears method attempts.
    await this.tx.user_mfa_challenges.updateMany({ where: { user_id: this.userId,
      kind: { in: ["ENROLL", "LOGIN", "RECOVERY"] }, ...activeChallenge }, data: { revoked_at: now } });
    const { token, tokenHash } = createMfaChallengeToken();
    if (kind === "LOGIN" && (typeof emailCode !== "string" || !/^[0-9]{6}$/.test(emailCode))) throw new MfaRepositoryError();
    if (kind !== "LOGIN" && emailCode !== undefined) throw new MfaRepositoryError();
    const identity = kind === "LOGIN" ? emailLoginCredential(this.account, method, token, emailCode!) : credential(this.account, method, kind);
    const binding = createMfaCredentialBinding(this.config, identity);
    const expiresAt = new Date(Math.min(now.getTime() + lifetime(kind),
      kind === "ENROLL" ? method.enrollment_expires_at!.getTime() : Number.MAX_SAFE_INTEGER));
    if (expiresAt <= now) throw new MfaRepositoryError();
    const row = await this.tx.user_mfa_challenges.create({ data: { user_id: this.userId,
      method_id: method.id, method_generation: method.generation, kind, token_hash: new Uint8Array(tokenHash),
      credential_binding: new Uint8Array(binding), binding_key_id: this.config.activeKeyId,
      platform: kind === "LOGIN" ? "WEB" : null, device_name: deviceName,
      created_at: now, expires_at: expiresAt }, select: { id: true } });
    await this.audit("MFA_CHALLENGE_ISSUED", row.id, { kind });
    if (kind === "ENROLL") this.enrollmentChallengeIssued = true;
    return { token, expiresAt };
  }
  private async readBound(token: unknown, kind: BoundMfaChallengeKind, now: Date): Promise<{ method: Method; row: Challenge } | null> {
    const hash = hashMfaChallengeToken(token);
    if (!hash) return null;
    const method = await this.findMethod();
    if (!method || !methodEligible(method, kind, now)) return null;
    const row = await this.tx.user_mfa_challenges.findUnique({ where: { token_hash: new Uint8Array(hash) }, select: challengeSelect });
    if (!row || row.user_id !== this.userId || row.kind !== kind || row.method_id !== method.id ||
      row.method_generation !== method.generation || row.consumed_at || row.revoked_at || row.expires_at <= now ||
      row.failed_attempts >= C.maxFailedAttempts || !row.credential_binding || !row.binding_key_id ||
      (kind === "LOGIN" ? row.platform !== "WEB" : row.platform !== null || row.device_name !== null)) return null;
    if (kind !== "LOGIN" && !verifyMfaCredentialBinding(this.config, credential(this.account, method, kind), row.binding_key_id, row.credential_binding)) return null;
    return { method, row };
  }
  private async recordFailure(method: Method, row: Challenge, now: Date): Promise<MfaVerificationFailure> {
    const sameWindow = method.failure_window_started_at !== null &&
      now.getTime() - method.failure_window_started_at.getTime() < C.failureWindowMs;
    const count = Math.min(C.maxFailedAttempts, (sameWindow ? method.failed_attempts : 0) + 1);
    const challengeCount = Math.min(C.maxFailedAttempts, row.failed_attempts + 1);
    const isLocked = count >= C.maxFailedAttempts;
    requireOne((await this.tx.user_mfa_methods.updateMany({ where: { id: method.id, user_id: this.userId, generation: method.generation },
      data: { failed_attempts: count, failure_window_started_at: sameWindow ? method.failure_window_started_at : now,
        locked_until: isLocked ? new Date(now.getTime() + C.lockDurationMs) : null, updated_at: now } })).count);
    requireOne((await this.tx.user_mfa_challenges.updateMany({ where: { id: row.id, user_id: this.userId, ...activeChallenge },
      data: { failed_attempts: challengeCount, revoked_at: isLocked || challengeCount >= C.maxFailedAttempts ? now : null } })).count);
    if (isLocked) await this.revokeOpenChallenges(now);
    await this.audit("MFA_VERIFICATION_FAILED", method.id, { kind: row.kind, locked: isLocked });
    // Caller MUST return this outcome from the transaction; throw only AFTER commit.
    return isLocked ? locked() : invalid();
  }
  private async consume(row: Challenge, now: Date): Promise<void> {
    requireOne((await this.tx.user_mfa_challenges.updateMany({ where: { id: row.id, user_id: this.userId,
      method_id: row.method_id, method_generation: row.method_generation, kind: row.kind,
      ...activeChallenge, expires_at: { gt: now }, failed_attempts: { lt: C.maxFailedAttempts } },
      data: { consumed_at: now } })).count);
  }
  async verifyTotp(token: unknown, kind: "ENROLL" | "LOGIN", code: unknown): Promise<MfaTotpResult> {
    // Public verification is enrollment-only. LOGIN must use completeLogin.
    if (kind !== "ENROLL") throw new MfaRepositoryError();
    return this.verifyTotpInternal(token, kind, code);
  }

  private async verifyTotpInternal(token: unknown, kind: "ENROLL" | "LOGIN", code: unknown): Promise<MfaTotpResult> {
    const now = new Date();
    const bound = await this.readBound(token, kind, now);
    if (!bound) return invalid();
    const { method, row } = bound;
    if (methodLocked(method, now)) return locked();
    if (kind === "LOGIN") {
      if (typeof token !== "string" || typeof code !== "string" || !/^[0-9]{6}$/.test(code) ||
          !row.binding_key_id || !row.credential_binding || method.last_used_step === null ||
          !verifyMfaCredentialBinding(this.config, emailLoginCredential(this.account, method, token, code), row.binding_key_id, row.credential_binding)) {
        return this.recordFailure(method, row, now);
      }
      requireOne((await this.tx.user_mfa_methods.updateMany({ where: { id: method.id, user_id: this.userId, generation: method.generation, status: "ACTIVE" },
        data: { failed_attempts: 0, failure_window_started_at: null, locked_until: null, updated_at: now } })).count);
      await this.consume(row, now);
      await this.revokeOpenChallenges(now);
      await this.audit("MFA_EMAIL_OTP_VERIFIED", method.id, { generation: method.generation.toString(), kind });
      return { status: "VERIFIED", step: method.last_used_step, challengeId: row.id, methodId: method.id,
        generation: method.generation, recoveryCodes: [], deviceName: row.device_name, verifiedAt: now };
    }
    const secret = decryptMfaSecret(this.config, { userId: this.userId, generation: method.generation }, encrypted(method));
    let step: bigint | null;
    try { step = matchMfaTotp(secret, code, method.last_used_step, now.getTime()); }
    finally { secret.fill(0); }
    if (step === null) return this.recordFailure(method, row, now);
    const activation = { status: "ACTIVE" as const, confirmed_at: now, enrollment_expires_at: null };
    requireOne((await this.tx.user_mfa_methods.updateMany({ where: { id: method.id, user_id: this.userId,
      generation: method.generation, status: method.status, OR: [{ last_used_step: null }, { last_used_step: { lt: step } }] },
      data: { ...activation, last_used_step: step, failed_attempts: 0, failure_window_started_at: null, locked_until: null, updated_at: now } })).count);
    await this.consume(row, now);
    const codes = kind === "ENROLL" ? createMfaRecoveryCodes(method.id, method.generation) : [];
    if (kind === "ENROLL") {
      await this.revokeUnusedRecoveryCodes(method, now);
      requireCount((await this.tx.user_mfa_recovery_codes.createMany({ data: codes.map(c => ({ method_id: method.id,
        method_generation: method.generation, code_hash: new Uint8Array(c.codeHash), created_at: now })) })).count, C.recoveryCodeCount);
      await this.revokeSessions(now);
    }
    await this.revokeOpenChallenges(now);
    await this.audit(kind === "ENROLL" ? "MFA_ENROLLMENT_CONFIRMED" : "MFA_TOTP_VERIFIED", method.id,
      { generation: method.generation.toString(), kind });
    return { status: "VERIFIED", step, challengeId: row.id, methodId: method.id,
      generation: method.generation, recoveryCodes: codes.map(c => c.code), deviceName: row.device_name, verifiedAt: now };
  }
  // LOGIN has no standalone successful consumption path. The existing user lock
  // protects the method, challenge, sessions and token history until commit.
  async completeLogin<T>(token: unknown, code: unknown, input: MfaLoginSessionInput,
    finalize: (principal: SessionPrincipal) => T): Promise<MfaLoginCompletion<T>> {
    if (!isValidTokenHash(input.refreshTokenHash)) throw new MfaRepositoryError();
    const verified = await this.verifyTotpInternal(token, "LOGIN", code);
    if (verified.status !== "VERIFIED") return verified; // persist failed attempts
    const now = verified.verifiedAt;
    const expiresAt = new Date(now.getTime() + C.adminSessionMs);
    if (expiresAt <= new Date()) throw new MfaRepositoryError();
    const session = await this.tx.user_sessions.create({
      data: { user_id: this.userId, refresh_token_hash: input.refreshTokenHash,
        platform: "WEB", device_name: verified.deviceName,
        ip_address: input.ipAddress, user_agent: input.userAgent,
        expires_at: expiresAt, revoked_at: null, last_used_at: now, created_at: now,
        mfa_verified_at: now }, select: { id: true },
    });
    await this.tx.session_refresh_tokens.create({ data: {
      session_id: session.id, token_hash: input.refreshTokenHash, expires_at: expiresAt,
      used_at: null, revoked_at: null, replaced_by_id: null, created_at: now,
    }, select: { id: true } });
    // Mandatory final authorization through the SAME session loader used by refresh.
    // B04.10 retains fail-closed behavior until the shared access policy consumes
    // database-derived assurance. In B04.9 this rejects ADMIN and rolls back ALL writes.
    const principal = await findActiveSessionInTransaction(this.tx, this.userId, session.id);
    if (!principal || !principal.user.roles.includes(ROLES.ADMIN) || !principal.mfaVerifiedAt)
      throw new MfaRepositoryError();
    requireOne((await this.tx.users.updateMany({ where: { id: this.userId },
      data: { last_login_at: now, updated_at: now } })).count);
    await this.tx.audit_logs.create({ data: { actor_id: this.userId, action: "USER_LOGIN_SUCCESS",
      entity_type: "USER_SESSION", entity_id: session.id, details: {
        platform: "WEB", roles: principal.user.roles, sessionExpiresAt: expiresAt.toISOString(),
        mfa: "EMAIL_OTP", methodGeneration: verified.generation.toString(),
      } }, select: { id: true } });
    // Synchronous JWT finalization; exceptions roll back TOTP, challenge and session.
    const result = finalize(principal);
    if (typeof result === "object" && result !== null && "then" in result) throw new MfaRepositoryError();
    return { status: "SUCCESS", result };
  }

  async consumeRecovery(token: unknown, code: unknown): Promise<MfaRecoveryResult> {
    const now = new Date();
    const bound = await this.readBound(token, "RECOVERY", now);
    if (!bound) return invalid();
    const { method, row } = bound;
    if (methodLocked(method, now)) return locked();
    const hash = hashMfaRecoveryCode(code, method.id, method.generation);
    const recovery = hash ? await this.tx.user_mfa_recovery_codes.findUnique({ where: { code_hash: new Uint8Array(hash) },
      select: { id: true, method_id: true, method_generation: true, used_at: true, revoked_at: true } }) : null;
    if (!recovery || recovery.method_id !== method.id || recovery.method_generation !== method.generation || recovery.used_at || recovery.revoked_at)
      return this.recordFailure(method, row, now);
    requireOne((await this.tx.user_mfa_recovery_codes.updateMany({ where: { id: recovery.id, method_id: method.id,
      method_generation: method.generation, ...activeCode }, data: { used_at: now } })).count);
    await this.consume(row, now);
    await this.revokeOpenChallenges(now);
    await this.revokeUnusedRecoveryCodes(method, now);
    await this.revokeSessions(now);
    requireOne((await this.tx.user_mfa_methods.updateMany({ where: { id: method.id, user_id: this.userId,
      generation: method.generation, status: "ACTIVE" }, data: { status: "REVOKED", secret_ciphertext: null,
      secret_nonce: null, secret_tag: null, key_id: null, enrollment_expires_at: null, last_used_step: null,
      revoked_at: now, updated_at: now, failed_attempts: 0, failure_window_started_at: null, locked_until: null } })).count);
    await this.audit("MFA_RECOVERY_CODE_USED", method.id, { generation: method.generation.toString() });
    this.enrollmentAuthorized = true;
    // B04.8 must start a new enrollment in same tx. Recovery never creates a session.
    return { status: "VERIFIED", methodId: method.id, generation: method.generation };
  }
}
function requireCount(actual: number, expected: number): void { if (actual !== expected) throw new MfaRepositoryError(); }

// Read only candidate ownership. Do not treat discovery as proof of authentication.
export async function findMfaChallengeOwner(token: unknown): Promise<bigint | null> {
  requireEnabledMfaConfig();
  const hash = hashMfaChallengeToken(token);
  if (!hash) return null;
  const row = await getPrismaClient().user_mfa_challenges.findUnique({ where: { token_hash: new Uint8Array(hash) }, select: { user_id: true } });
  return row?.user_id ?? null;
}

// Internal callback must not escape tx/repository or perform external I/O. A thrown
// error rolls back all changes. Invalid code results are returned to commit counters.
export async function withMfaTransaction<T>(userId: bigint,
  work: (repository: MfaRepository, tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  assertId(userId);
  const config = requireEnabledMfaConfig();
  return getPrismaClient().$transaction(async tx => {
    const users = await tx.$queryRaw<{ id: bigint }[]>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    if (users.length !== 1) throw new MfaRepositoryError();
    const account = await tx.users.findUnique({ where: { id: userId }, select: accountSelect });
    if (!account || !account.email || account.status !== "ACTIVE" || !account.email_verified_at || account.deleted_at ||
      !account.password_hash.startsWith("$argon2id$")) throw new MfaRepositoryError();
    const assignments = await tx.user_roles.findMany({ where: { user_id: userId, roles: { is_active: true } },
      select: { roles: { select: { code: true, role_permissions: { select: { permissions: { select: { code: true } } } } } } } });
    const roles = assignments.map(a => a.roles.code);
    const permissions = assignments.flatMap(a => a.roles.role_permissions.map(p => p.permissions.code));
    if (!roles.includes(ROLES.ADMIN) || !roles.every(isValidRoleCode) || !permissions.every(isValidPermissionCode)) throw new MfaRepositoryError();
    await tx.$queryRaw`SELECT id FROM user_mfa_methods WHERE user_id = ${userId} FOR UPDATE`;
    const repository = new MfaRepository(tx, account, config);
    const result = await work(repository, tx);
    repository.assertReadyToCommit();
    return result;
  }, {
    isolationLevel: process.env.NODE_ENV === "production"
      ? "ReadCommitted"
      : "Serializable",
    ...(process.env.NODE_ENV === "production"
      ? {maxWait:5000,timeout:20000}
      : {})
  });
}
