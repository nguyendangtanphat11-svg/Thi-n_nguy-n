import { ROLES } from "../../constants/roles.js";
import { readAdminMfaSessionAssurance } from "./mfa/mfa-session-assurance.js";
import { getPrismaClient } from "../../config/prisma.js";
import { getAccessPolicyFailure, getAccessRegistryFailure } from "./access-policy.js";
import type { AccessPolicyFailure } from "./access-policy.js";
import { requireEnabledMfaConfig, MfaConfigurationError } from "../../config/mfa.js";
import { MFA_CONSTANTS } from "./mfa/mfa.constants.js";
import { isValidTokenHash } from "./token.service.js";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

import type {
  LoginSessionDto,
  LoginUserDto,
} from "./auth.dto.js";

// ==================================================
// SESSION TYPES
// ==================================================

export interface SessionPrincipal {
  user: LoginUserDto;
  session: LoginSessionDto;
  permissions: string[];
  /** Internal, database-derived assurance. Never supplied by client. */
  mfaVerifiedAt?: string;
}

// Only loadPrincipal can register database-derived ADMIN assurance. A copied or
// fabricated principal, including a caller-supplied timestamp, cannot pass.
const adminSessionEvidence = new WeakMap<SessionPrincipal, string>();
function principalBinding(principal: SessionPrincipal): string {
  return JSON.stringify([principal.user.id, principal.user.status, principal.user.emailVerified,
    principal.user.roles, principal.permissions, principal.session.id, principal.session.platform,
    principal.session.expiresAt, principal.mfaVerifiedAt]);
}

/** For a server-loaded principal only, never a request body or JWT claims. */
export function getSessionAccessPolicyFailure(principal: SessionPrincipal): AccessPolicyFailure | null {
  if (!principal.user.roles.includes(ROLES.ADMIN)) {
    if (principal.mfaVerifiedAt !== undefined) return "MFA_REQUIRED";
    return getAccessPolicyFailure(principal.user.roles, principal.permissions);
  }
  const failure = getAccessRegistryFailure(principal.user.roles, principal.permissions);
  if (failure !== null) return failure;
  const evidence = adminSessionEvidence.get(principal);
  const verified = Date.parse(principal.mfaVerifiedAt ?? "");
  const expires = Date.parse(principal.session.expiresAt);
  const now = Date.now();
  if (!evidence || evidence !== principalBinding(principal) || principal.user.status !== "ACTIVE" ||
      principal.user.emailVerified !== true || principal.session.platform !== "WEB" ||
      !Number.isFinite(verified) || !Number.isFinite(expires) || verified > now ||
      expires <= now || expires <= verified || expires - verified > MFA_CONSTANTS.adminSessionMs) {
    return "MFA_REQUIRED";
  }
  try { requireEnabledMfaConfig(); }
  catch (error: unknown) {
    if (error instanceof MfaConfigurationError) return "MFA_REQUIRED";
    throw error;
  }
  return null;
}

export type RotationResult<T> =
  | { status: "SUCCESS"; result: T }
  | { status: "INVALID" }
  | { status: "REUSE_DETECTED" };

type SessionRow = {
  id: bigint;
  user_id: bigint;
  platform: LoginSessionDto["platform"];
  device_name: string | null;
  refresh_token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
  mfa_verified_at: Date | null;
};

type RevocationReason =
  | "LOGOUT"
  | "REMOTE_LOGOUT"
  | "LOGOUT_OTHERS"
  | "REFRESH_TOKEN_REUSE"
  | "ACCOUNT_INELIGIBLE";

// ==================================================
// LOAD ACTIVE SESSION PRINCIPAL
// ==================================================

export async function loadPrincipal(
  tx: Prisma.TransactionClient,
  session: SessionRow,
  now: Date,
): Promise<SessionPrincipal | null> {
  if (
    session.revoked_at !== null ||
    session.expires_at <= now
  ) {
    return null;
  }

  const user = await tx.users.findUnique({
    where: { id: session.user_id },
    select: {
      id: true,
      email: true,
      status: true,
      email_verified_at: true,
      deleted_at: true,
    },
  });

  if (
    !user ||
    !user.email ||
    user.status !== "ACTIVE" ||
    user.email_verified_at === null ||
    user.deleted_at !== null
  ) {
    return null;
  }

  const assignments = await tx.user_roles.findMany({
    where: {
      user_id: user.id,
      roles: {
        is_active: true,
      },
    },
    select: {
      roles: {
        select: {
          code: true,
          role_permissions: {
            select: {
              permissions: {
                select: {
                  code: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const roles = [
    ...new Set(
      assignments.map(
        (item) => item.roles.code
      )
    ),
  ].sort();

  const permissions = [
    ...new Set(
      assignments.flatMap(
        (item) =>
          item.roles.role_permissions.map(
            (entry) => entry.permissions.code
          )
      )
    ),
  ].sort();

  // Read current database assurance. Never infer it from roles or JWT.
  const admin = roles.includes(ROLES.ADMIN);
  const mfaVerifiedAt = admin ? await readAdminMfaSessionAssurance(tx, session, now) : null;
  if ((admin && !mfaVerifiedAt) || (!admin && session.mfa_verified_at !== null)) return null;
  if (getAccessRegistryFailure(roles, permissions) !== null) return null;

  const principal: SessionPrincipal = {
    user: {
      id: user.id.toString(),
      email: user.email,
      roles,
      status: "ACTIVE",
      emailVerified: true,
    },

    session: {
      id: session.id.toString(),
      platform: session.platform,
      deviceName: session.device_name,
      expiresAt:
        session.expires_at.toISOString(),
    },

    permissions,
    ...(mfaVerifiedAt ? { mfaVerifiedAt } : {}),
  };
  if (mfaVerifiedAt) adminSessionEvidence.set(principal, principalBinding(principal));
  return getSessionAccessPolicyFailure(principal) === null ? principal : null;
}

// ==================================================
// LOCK USER AND SESSION
// ==================================================

export async function lockSession(
  tx: Prisma.TransactionClient,
  userId: bigint,
  sessionId: bigint,
): Promise<SessionRow | null> {
  return lockSessionWithMode(tx,userId,sessionId,'UPDATE');
}

/** Read-only gate: keep the same Serializable lock order without exclusive locks. */
export async function lockSessionShared(
  tx: Prisma.TransactionClient,
  userId: bigint,
  sessionId: bigint,
): Promise<SessionRow | null> {
  return lockSessionWithMode(tx,userId,sessionId,'SHARE');
}

async function lockSessionWithMode(
  tx: Prisma.TransactionClient,
  userId: bigint,
  sessionId: bigint,
  mode:'UPDATE'|'SHARE',
): Promise<SessionRow | null> {
  const users = mode==='SHARE'
    ? await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM users WHERE id=${userId} FOR SHARE`
    : await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM users WHERE id=${userId} FOR UPDATE`;

  if (users.length !== 1) {
    return null;
  }

  const sessions = mode==='SHARE'
    ? await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM user_sessions WHERE id=${sessionId} AND user_id=${userId} FOR SHARE`
    : await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM user_sessions WHERE id=${sessionId} AND user_id=${userId} FOR UPDATE`;

  if (sessions.length !== 1) {
    return null;
  }

  return tx.user_sessions.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      user_id: true,
      platform: true,
      device_name: true,
      refresh_token_hash: true,
      expires_at: true,
      revoked_at: true,
      created_at: true,
      mfa_verified_at: true,
    },
  });
}

// ==================================================
// REVOKE ENTIRE SESSION TOKEN FAMILY
// ==================================================

export async function revokeSessionInTransaction(
  tx: Prisma.TransactionClient,
  session: Pick<SessionRow, "id" | "user_id">,
  reason: RevocationReason,
  now: Date,
): Promise<boolean> {
  const revoked = await tx.user_sessions.updateMany({
    where: {
      id: session.id,
      user_id: session.user_id,
      revoked_at: null,
    },
    data: {
      revoked_at: now,
    },
  });

  if (revoked.count !== 1) {
    return false;
  }

  await tx.session_refresh_tokens.updateMany({
    where: {
      session_id: session.id,
      revoked_at: null,
    },
    data: {
      revoked_at: now,
    },
  });

  await tx.audit_logs.create({
    data: {
      actor_id:
        (reason === "LOGOUT" ||
          reason === "REMOTE_LOGOUT" ||
          reason === "LOGOUT_OTHERS")
          ? session.user_id
          : null,

      action:
        reason === "REFRESH_TOKEN_REUSE"
          ? "REFRESH_TOKEN_REUSE_DETECTED"
          : "USER_SESSION_REVOKED",

      entity_type: "USER_SESSION",
      entity_id: session.id,

      details: {
        reason,
      },
    },
    select: {
      id: true,
    },
  });
  return true;
}

// ==================================================
// VALIDATE EXISTING SESSION
// ==================================================

export async function findActiveSessionInTransaction(
  tx: Prisma.TransactionClient,
  userId: bigint,
  sessionId: bigint,
  now?: Date,
): Promise<SessionPrincipal | null> {
  const session = await tx.user_sessions.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      user_id: true,
      platform: true,
      device_name: true,
      refresh_token_hash: true,
      expires_at: true,
      revoked_at: true,
      created_at: true,
      mfa_verified_at: true,
    },
  });

  if (!session || session.user_id !== userId) {
    return null;
  }

  return loadPrincipal(tx, session, now ?? new Date());
}

export async function findActiveSession(
  userId: bigint,
  sessionId: bigint,
): Promise<SessionPrincipal | null> {
  const prisma = getPrismaClient();

  // Read-only consistent snapshot.
  return prisma.$transaction(
    (tx) => findActiveSessionInTransaction(tx, userId, sessionId),
    {
      isolationLevel: "RepeatableRead",
      ...(process.env.NODE_ENV === "production"
        ? {maxWait:5000,timeout:12000}
        : {})
    },
  );
}

// ==================================================
// ROTATE REFRESH TOKEN
// ==================================================

export async function rotateRefreshToken<T>(
  currentHash: string,
  replacementHash: string,

  // Synchronous callback; must have no external
  // side effects. Exceptions trigger rollback.
  finalize: (
    principal: SessionPrincipal
  ) => T,
): Promise<RotationResult<T>> {

  if (
    !isValidTokenHash(currentHash) ||
    !isValidTokenHash(replacementHash) ||
    currentHash === replacementHash
  ) {
    throw new Error("Invalid token hashes.");
  }

  const prisma = getPrismaClient();

  // Find candidate. Recheck after acquiring locks.

  const candidate =
    await prisma.session_refresh_tokens.findUnique({
      where: {
        token_hash: currentHash,
      },
      select: {
        session_id: true,

        user_sessions: {
          select: {
            user_id: true,
          },
        },
      },
    });

  if (!candidate) {
    return { status: "INVALID" };
  }

  return prisma.$transaction(
    async (tx): Promise<RotationResult<T>> => {

      // 1. Lock user and session.

      const session = await lockSession(
        tx,
        candidate.user_sessions.user_id,
        candidate.session_id
      );

      if (!session) {
        return { status: "INVALID" };
      }

      const now = new Date(
        Math.floor(Date.now() / 1000) * 1000
      );

      if (
        session.revoked_at !== null ||
        session.expires_at <= now
      ) {
        return { status: "INVALID" };
      }

      // 2. Reload token after lock.

      const token =
        await tx.session_refresh_tokens.findUnique({
          where: {
            token_hash: currentHash,
          },
          select: {
            id: true,
            session_id: true,
            expires_at: true,
            used_at: true,
            revoked_at: true,
            replaced_by_id: true,
          },
        });

      if (
        !token ||
        token.session_id !== session.id
      ) {
        return { status: "INVALID" };
      }

      // 3. Detect token reuse.

      if (
        token.used_at !== null ||
        token.replaced_by_id !== null
      ) {
        await revokeSessionInTransaction(
          tx,
          session,
          "REFRESH_TOKEN_REUSE",
          now
        );

        // Return rather than throw.
        // Revocation must commit before HTTP 401.

        return {
          status: "REUSE_DETECTED",
        };
      }

      // 4. Validate current token.

      if (
        token.revoked_at !== null ||
        token.expires_at <= now ||
        session.refresh_token_hash !== currentHash
      ) {
        return { status: "INVALID" };
      }

      // 5. Recheck account and current roles.

      const principal = await loadPrincipal(
        tx,
        session,
        now
      );

      if (!principal) {
        await revokeSessionInTransaction(
          tx,
          session,
          "ACCOUNT_INELIGIBLE",
          now
        );

        return { status: "INVALID" };
      }

      // 6. Create replacement token.
      // Preserve the original session expiration.

      const replacement =
        await tx.session_refresh_tokens.create({
          data: {
            session_id: session.id,
            token_hash: replacementHash,
            expires_at: session.expires_at,
            used_at: null,
            revoked_at: null,
            replaced_by_id: null,
            created_at: now,
          },
          select: {
            id: true,
          },
        });

      // 7. Consume previous refresh token.

      const consumed =
        await tx.session_refresh_tokens.updateMany({
          where: {
            id: token.id,
            session_id: session.id,
            used_at: null,
            revoked_at: null,
            replaced_by_id: null,
          },
          data: {
            used_at: now,
            replaced_by_id: replacement.id,
          },
        });

      if (consumed.count !== 1) {
        throw new Error(
          "Refresh token rotation conflict."
        );
      }

      // 8. Update current session token.

      const updated =
        await tx.user_sessions.updateMany({
          where: {
            id: session.id,
            revoked_at: null,
            refresh_token_hash: currentHash,
          },
          data: {
            refresh_token_hash:
              replacementHash,

            last_used_at: now,
          },
        });

      if (updated.count !== 1) {
        throw new Error(
          "Session rotation conflict."
        );
      }

      // 9. Audit successful rotation.

      await tx.audit_logs.create({
        data: {
          actor_id: session.user_id,
          action: "USER_SESSION_REFRESHED",
          entity_type: "USER_SESSION",
          entity_id: session.id,
          details: {
            expiresAt:
              session.expires_at.toISOString(),
          },
        },
        select: {
          id: true,
        },
      });

      // 10. Finalize JWT before commit.

      return {
        status: "SUCCESS",
        result: finalize(principal),
      };
    },
    {
      isolationLevel: "ReadCommitted",
    }
  );
}

// ==================================================
// LOGOUT CURRENT SESSION
// ==================================================

export async function revokeLoginSession(
  userId: bigint,
  sessionId: bigint,
  expectedRefreshHash?: string,
): Promise<void> {
  if (expectedRefreshHash !== undefined && !isValidTokenHash(expectedRefreshHash)) {
    return;
  }
  const prisma = getPrismaClient();

  await prisma.$transaction(
    async (tx) => {
      const session = await lockSession(
        tx,
        userId,
        sessionId
      );

      if (!session || session.revoked_at !== null) {
        return;
      }

      // Cookie-based logout must still own the current token after the lock.
      // Access-token and internal revocation callers omit expectedRefreshHash.
      if (expectedRefreshHash !== undefined &&
          session.refresh_token_hash !== expectedRefreshHash) {
        return;
      }

      await revokeSessionInTransaction(
        tx,
        session,
        "LOGOUT",
        new Date()
      );
    },
    {
      isolationLevel: "ReadCommitted",
    }
  );
}
