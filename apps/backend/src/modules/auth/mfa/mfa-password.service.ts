import { randomBytes } from "node:crypto";
import { AuthError } from "../../../errors/auth.error.js";
import { findLoginAccount } from "../login.repository.js";
import { hashPassword, verifyPassword } from "../password.service.js";

export function invalidMfaCredentials(): AuthError {
  return new AuthError("INVALID_CREDENTIALS", 401, "Thông tin xác thực không hợp lệ hoặc đã hết hạn.");
}

let dummyHashPromise: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword(randomBytes(32).toString("hex"));
  return dummyHashPromise;
}

// Internal only. Call inside the shared withAccountLoginLimit wrapper.
// Returned password hash is solely a snapshot for locked repository revalidation.
export async function verifyMfaPassword(email: string, password: string): Promise<{
  userId: bigint; email: string; passwordHash: string;
}> {
  const dummyHash = await getDummyHash();
  const account = await findLoginAccount(email);
  const supported = account?.password_hash.startsWith("$argon2id$") === true;
  const matches = await verifyPassword(password, account && supported ? account.password_hash : dummyHash);
  if (!account || !supported || !matches || account.email !== email || account.status !== "ACTIVE" ||
      account.email_verified_at === null || account.deleted_at !== null) throw invalidMfaCredentials();
  return { userId: account.id, email: account.email, passwordHash: account.password_hash };
}
