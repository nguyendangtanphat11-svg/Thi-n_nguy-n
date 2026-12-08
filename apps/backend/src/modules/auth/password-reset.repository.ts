import { getPrismaClient } from "../../config/prisma.js";
import type { PrismaClient } from "../../generated/prisma/client.js";

export const PASSWORD_RESET_AUDIT_ACTIONS = Object.freeze({
  REQUESTED: "PASSWORD_RESET_REQUESTED",
  DELIVERY_FAILED: "PASSWORD_RESET_DELIVERY_FAILED",
  COMPLETED: "PASSWORD_RESET_COMPLETED",
} as const);

type Database = Pick<PrismaClient, "$transaction" | "users" | "auth_tokens">;
const eligible = { status: "ACTIVE" as const, email_verified_at: { not: null }, deleted_at: null };

// Every writer locks users first, matching login and refresh. No SMTP inside a transaction.
export function createPasswordResetRepository(database?: Database) {
  const db = () => database ?? getPrismaClient();

  async function issue(email: string, tokenHash: string, ttlMinutes: number) {
    const candidate = await db().users.findUnique({ where: { email }, select: { id: true } });
    if (!candidate) return null;
    return db().$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${candidate.id} FOR UPDATE`;
      const user = await tx.users.findFirst({
        where: { id: candidate.id, email, ...eligible }, select: { id: true, email: true },
      });
      if (!user?.email) return null;
      const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
      const token = await tx.auth_tokens.create({
        data: { user_id: user.id, token_hash: tokenHash, token_type: "RESET_PASSWORD", expires_at: expiresAt },
        select: { id: true },
      });
      // Do not invalidate older links merely because somebody requested another email.
      await tx.audit_logs.create({ data: {
        actor_id: null, action: PASSWORD_RESET_AUDIT_ACTIONS.REQUESTED,
        entity_type: "USER", entity_id: user.id, details: { delivery: "QUEUED" },
      }, select: { id: true } });
      return { id: token.id, userId: user.id, email: user.email, expiresAt };
    }, { isolationLevel: "ReadCommitted" });
  }

  async function deliveryFailed(userId: bigint, tokenId: bigint): Promise<void> {
    await db().$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      await tx.auth_tokens.updateMany({
        where: { id: tokenId, user_id: userId, token_type: "RESET_PASSWORD", used_at: null, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      await tx.audit_logs.create({ data: {
        actor_id: null, action: PASSWORD_RESET_AUDIT_ACTIONS.DELIVERY_FAILED,
        entity_type: "USER", entity_id: userId, details: { reason: "EMAIL_DELIVERY_FAILED" },
      }, select: { id: true } });
    }, { isolationLevel: "ReadCommitted" });
  }

  async function findCandidate(tokenHash: string) {
    return db().auth_tokens.findFirst({
      where: { token_hash: tokenHash, token_type: "RESET_PASSWORD", used_at: null,
        revoked_at: null, expires_at: { gt: new Date() }, users: eligible },
      select: { user_id: true },
    });
  }

  async function confirm(userId: bigint, tokenHash: string, passwordHash: string): Promise<boolean> {
    return db().$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      const user = await tx.users.findFirst({ where: { id: userId, ...eligible }, select: { id: true } });
      if (!user) return false;
      const now = new Date();
      const claimed = await tx.auth_tokens.updateMany({
        where: { user_id: userId, token_hash: tokenHash, token_type: "RESET_PASSWORD",
          used_at: null, revoked_at: null, expires_at: { gt: now } },
        data: { used_at: now },
      });
      if (claimed.count !== 1) return false;
      await tx.users.update({ where: { id: userId }, data: { password_hash: passwordHash, updated_at: now }, select: { id: true } });
      await tx.auth_tokens.updateMany({
        where: { user_id: userId, token_type: "RESET_PASSWORD", used_at: null, revoked_at: null },
        data: { revoked_at: now },
      });
      // The user lock serializes creation/rotation; lock sessions in ID order before histories.
      await tx.$queryRaw`SELECT id FROM user_sessions WHERE user_id = ${userId} ORDER BY id FOR UPDATE`;
      const sessions = await tx.user_sessions.updateMany({ where: { user_id: userId, revoked_at: null }, data: { revoked_at: now } });
      await tx.session_refresh_tokens.updateMany({
        where: { user_sessions: { user_id: userId }, revoked_at: null }, data: { revoked_at: now },
      });
      await tx.audit_logs.create({ data: {
        actor_id: userId, action: PASSWORD_RESET_AUDIT_ACTIONS.COMPLETED,
        entity_type: "USER", entity_id: userId, details: { sessionsRevoked: sessions.count, signInRequired: true },
      }, select: { id: true } });
      return true;
    }, { isolationLevel: "ReadCommitted" });
  }

  async function exchangeOtp(email: string, otpHash: string, grantHash: string) {
    const candidate = await db().users.findUnique({ where: { email }, select: { id: true } });
    if (!candidate) return false;
    return db().$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${candidate.id} FOR UPDATE`;
      const user = await tx.users.findFirst({ where: { id: candidate.id, email, ...eligible }, select: { id: true } });
      if (!user) return false;
      const now = new Date();
      const claimed = await tx.auth_tokens.updateMany({
        where: { user_id: user.id, token_hash: otpHash, token_type: "RESET_PASSWORD",
          used_at: null, revoked_at: null, expires_at: { gt: now } },
        data: { used_at: now },
      });
      if (claimed.count !== 1) return false;
      await tx.auth_tokens.create({ data: { user_id: user.id, token_hash: grantHash,
        token_type: "RESET_PASSWORD", expires_at: new Date(now.getTime() + 5 * 60_000) }, select: { id: true } });
      return true;
    }, { isolationLevel: "ReadCommitted" });
  }

  return { issue, deliveryFailed, findCandidate, confirm, exchangeOtp };
}
