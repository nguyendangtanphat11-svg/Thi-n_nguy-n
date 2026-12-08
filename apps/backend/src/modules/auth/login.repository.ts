import { getPrismaClient } from "../../config/prisma.js";
import { getAccessPolicyFailure } from "./access-policy.js";
import type { AccessPolicyFailure } from "./access-policy.js";
import { isValidTokenHash } from "./token.service.js";
import type { LoginPlatform, LoginUserDto, LoginSessionDto } from "./auth.dto.js";

export interface CreateLoginSessionData {
  userId: bigint;
  email: string;
  expectedPasswordHash: string;
  refreshTokenHash: string;
  platform: LoginPlatform;
  deviceName: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  ttlDays: number;
}

export interface CreateLoginSessionResult {
  user: LoginUserDto;
  session: LoginSessionDto;
  permissions: string[];
}

export type LoginFailureReason =
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_NOT_ACTIVE"
  | "EMAIL_NOT_VERIFIED"
  | "ACCOUNT_DELETED"
  | "ACCOUNT_CHANGED"
  | AccessPolicyFailure;

export class LoginSessionPolicyError extends Error {
  constructor(public readonly reason: AccessPolicyFailure) {
    super(reason);
    this.name = "LoginSessionPolicyError";
  }
}

// Keep compatibility with callers that previously passed only roles.
export function assertLoginRolePolicy(
  roles: readonly string[],
  permissions: readonly string[] = [],
): void {
  const failure = getAccessPolicyFailure(roles, permissions);
  if (failure !== null) throw new LoginSessionPolicyError(failure);
}

export async function findLoginAccount(email: string) {
  const prisma = getPrismaClient();
  return prisma.users.findUnique({
    where: { email },
    select: {
      id: true, email: true, password_hash: true, status: true,
      email_verified_at: true, deleted_at: true, last_login_at: true,
    },
  });
}

export async function recordLoginFailure(userId: bigint | null, reason: LoginFailureReason): Promise<void> {
  const prisma = getPrismaClient();
  await prisma.audit_logs.create({
    data: {
      actor_id: null, action: "USER_LOGIN_FAILED", entity_type: "USER",
      entity_id: userId, details: { reason },
    },
    select: { id: true },
  });
}

export function createLoginSession(data: CreateLoginSessionData): Promise<CreateLoginSessionResult | null>;
export function createLoginSession<T>(data: CreateLoginSessionData, finalize: (result: CreateLoginSessionResult) => T): Promise<T | null>;

export async function createLoginSession<T>(
  data: CreateLoginSessionData,
  finalize?: (result: CreateLoginSessionResult) => T,
): Promise<CreateLoginSessionResult | T | null> {
  if (!Number.isInteger(data.ttlDays) || data.ttlDays < 1 || data.ttlDays > 30) {
    throw new Error("Invalid session lifetime.");
  }
  if (!isValidTokenHash(data.refreshTokenHash)) throw new Error("Invalid refresh token hash.");
  const prisma = getPrismaClient();
  return prisma.$transaction(async (tx): Promise<CreateLoginSessionResult | T | null> => {
    const lockedUsers = await tx.$queryRaw<{ id: bigint }[]>`
      SELECT id FROM users WHERE id = ${data.userId} FOR UPDATE
    `;
    if (lockedUsers.length !== 1) return null;
    const user = await tx.users.findUnique({
      where: { id: data.userId },
      select: { id: true, email: true, password_hash: true, status: true, email_verified_at: true, deleted_at: true },
    });
    if (!user || !user.email || user.email !== data.email ||
        user.password_hash !== data.expectedPasswordHash || user.status !== "ACTIVE" ||
        user.email_verified_at === null || user.deleted_at !== null) return null;
    const assignments = await tx.user_roles.findMany({
      where: { user_id: user.id, roles: { is_active: true } },
      select: { roles: { select: {
        code: true,
        role_permissions: { select: { permissions: { select: { code: true } } } },
      } } },
    });
    const roles = [...new Set(assignments.map(item => item.roles.code))].sort();
    const permissions = [...new Set(assignments.flatMap(item =>
      item.roles.role_permissions.map(entry => entry.permissions.code)))].sort();
    // Reject invalid access data before creating any session or token history.
    assertLoginRolePolicy(roles, permissions);
    const now = new Date(Math.floor(Date.now() / 1000) * 1000);
    const expiresAt = new Date(now.getTime() + data.ttlDays * 24 * 60 * 60 * 1000);
    const session = await tx.user_sessions.create({
      data: {
        user_id: user.id, refresh_token_hash: data.refreshTokenHash,
        platform: data.platform, device_name: data.deviceName,
        ip_address: data.ipAddress, user_agent: data.userAgent,
        expires_at: expiresAt, revoked_at: null, last_used_at: now, created_at: now,
      },
      select: { id: true, platform: true, device_name: true, expires_at: true },
    });
    await tx.session_refresh_tokens.create({
      data: {
        session_id: session.id, token_hash: data.refreshTokenHash,
        expires_at: expiresAt, used_at: null, revoked_at: null, replaced_by_id: null, created_at: now,
      },
      select: { id: true },
    });
    await tx.users.update({
      where: { id: user.id }, data: { last_login_at: now, updated_at: now }, select: { id: true },
    });
    await tx.audit_logs.create({
      data: {
        actor_id: user.id, action: "USER_LOGIN_SUCCESS", entity_type: "USER_SESSION", entity_id: session.id,
        details: { platform: data.platform, roles, sessionExpiresAt: expiresAt.toISOString() },
      },
      select: { id: true },
    });
    const result: CreateLoginSessionResult = {
      user: { id: user.id.toString(), email: user.email, roles, status: "ACTIVE", emailVerified: true },
      session: { id: session.id.toString(), platform: session.platform, deviceName: session.device_name, expiresAt: session.expires_at.toISOString() },
      permissions,
    };
    // Synchronous finalization stays inside transaction; errors roll back.
    return finalize ? finalize(result) : result;
  }, { isolationLevel: "ReadCommitted" });
}
