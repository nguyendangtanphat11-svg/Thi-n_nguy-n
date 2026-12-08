import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuthenticatedPrincipal } from "../../../middlewares/authentication.middleware.js";
import { getPrismaClient } from "../../../config/prisma.js";
import { AuthError } from "../../../errors/auth.error.js";
import { PERMISSIONS } from "../../../constants/permissions.js";
import { ROLES } from "../../../constants/roles.js";
import { lockSession, loadPrincipal } from "../session.repository.js";
import { createMfaChallengeToken } from "./mfa-crypto.service.js";
import { MFA_CONSTANTS as C } from "./mfa.constants.js";
import { requireEnabledMfaConfig } from "../../../config/mfa.js";
import { getAdminMfaEmail } from "./mfa-email.config.js";
const bodySchema = z.object({ email: z.string().trim().toLowerCase().email().max(255) }).strict();
const forbidden = () => new AuthError("FORBIDDEN", 403, "Không có quyền cấp tài khoản ADMIN hoặc cần đăng nhập lại.");
const unavailable = () => new AuthError("FORBIDDEN", 403, "Không thể cấp ADMIN cho tài khoản này. Tài khoản phải hoạt động, đã xác minh email và chưa có quyền ADMIN.");
export const provisionAdminController: RequestHandler = async (req, res) => {
  requireEnabledMfaConfig(); getAdminMfaEmail();
  const actor = getAuthenticatedPrincipal(req);
  const recent = (value: string | undefined) => !!value && Date.now() - Date.parse(value) >= 0 && Date.now() - Date.parse(value) < 5 * 60_000;
  if (!actor.user.roles.includes(ROLES.ADMIN) || !actor.permissions.includes(PERMISSIONS.ROLE_MANAGE) || !recent(actor.mfaVerifiedAt)) throw forbidden();
  const { email } = bodySchema.parse(req.body);
  const actorId = BigInt(actor.user.id), sessionId = BigInt(actor.session.id);
  const result = await getPrismaClient().$transaction(async tx => {
    const candidate = await tx.users.findUnique({ where: { email }, select: { id: true } });
    if (!candidate || candidate.id === actorId) throw unavailable();
    const ids = [actorId, candidate.id].sort((a,b) => a < b ? -1 : 1);
    for (const id of ids) {
      const rows = await tx.$queryRaw<{ id: bigint }[]>`SELECT id FROM users WHERE id = ${id} FOR UPDATE`;
      if (rows.length !== 1) throw unavailable();
    }
    const row = await lockSession(tx, actorId, sessionId);
    const fresh = row && await loadPrincipal(tx, row, new Date());
    if (!fresh || !fresh.user.roles.includes(ROLES.ADMIN) || !fresh.permissions.includes(PERMISSIONS.ROLE_MANAGE) || !recent(fresh.mfaVerifiedAt)) throw forbidden();
    const target = await tx.users.findUnique({ where: { id: candidate.id }, select: { id: true, email: true, status: true, email_verified_at: true, deleted_at: true } });
    if (!target || target.email !== email || target.status !== "ACTIVE" || !target.email_verified_at || target.deleted_at) throw unavailable();
    const role = await tx.roles.findFirst({ where: { code: ROLES.ADMIN, is_active: true }, select: { id: true } });
    if (!role || await tx.user_roles.findFirst({ where: { user_id: target.id, role_id: role.id }, select: { id: true } }) || await tx.user_mfa_methods.findUnique({ where: { user_id: target.id }, select: { id: true } })) throw unavailable();
    const now = new Date();
    // Keep system ADMIN separate from active community groups.
    const activeGroupOwner = await tx.community_groups.findFirst({
      where: {
        owner_id: target.id,
        status: "ACTIVE",
        deleted_at: null,
      },
      select: { id: true },
    });

    const activeGroupMembership = await tx.group_members.findFirst({
      where: {
        user_id: target.id,
        status: { in: ["ACTIVE", "PENDING"] },
        community_groups: {
          is: {
            status: "ACTIVE",
            deleted_at: null,
          },
        },
      },
      select: { id: true },
    });

    if (activeGroupOwner || activeGroupMembership) {
      throw unavailable();
    }

    await tx.user_roles.create({ data: { user_id: target.id, role_id: role.id, assigned_by: actorId, created_at: now }, select: { id: true } });
    await tx.$queryRaw`SELECT id FROM user_sessions WHERE user_id = ${target.id} ORDER BY id FOR UPDATE`;
    await tx.user_sessions.updateMany({ where: { user_id: target.id, revoked_at: null }, data: { revoked_at: now } });
    await tx.session_refresh_tokens.updateMany({ where: { user_sessions: { user_id: target.id }, revoked_at: null }, data: { revoked_at: now } });
    await tx.user_mfa_challenges.updateMany({ where: { user_id: target.id, consumed_at: null, revoked_at: null }, data: { revoked_at: now } });
    const { token, tokenHash } = createMfaChallengeToken();
    const expiresAt = new Date(now.getTime() + C.bootstrapChallengeMs);
    await tx.user_mfa_challenges.create({ data: { user_id: target.id, kind: "BOOTSTRAP", token_hash: new Uint8Array(tokenHash), created_at: now, expires_at: expiresAt }, select: { id: true } });
    await tx.audit_logs.create({ data: { actor_id: actorId, action: "ADMIN_ROLE_GRANTED", entity_type: "USER", entity_id: target.id, details: { mfaEnrollmentRequired: true } }, select: { id: true } });
    return { userId: target.id.toString(), bootstrapToken: token, expiresAt: expiresAt.toISOString() };
  }, { isolationLevel: "Serializable" });
  res.status(201).json(result);
};
