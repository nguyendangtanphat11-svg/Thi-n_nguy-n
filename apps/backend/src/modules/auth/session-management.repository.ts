import { getPrismaClient } from "../../config/prisma.js";

import type { Prisma } from "../../generated/prisma/client.js";

import {
  findActiveSessionInTransaction,
  loadPrincipal,
  lockSession,
  revokeSessionInTransaction,
} from "./session.repository.js";

import type {
  ManagedSessionDto,
  SessionListQueryDto,
  SessionListResponseDto,
  RevokeOtherSessionsResponseDto,
} from "./session-management.dto.js";

// ==================================================
// REPOSITORY RESULT TYPES
// ==================================================

export type SingleSessionRevocationResult =
  | "INVALID_CURRENT_SESSION"
  | "CURRENT_SESSION"
  | "DONE";

// ==================================================
// ACTIVE SESSION LIST (READ-ONLY SNAPSHOT)
// ==================================================

export async function listManagedSessions(
  userId: bigint,
  currentSessionId: bigint,
  query: SessionListQueryDto,
): Promise<SessionListResponseDto | null> {
  const prisma = getPrismaClient();

  return prisma.$transaction(
    async (tx): Promise<SessionListResponseDto | null> => {
      const now = new Date();

      // Revalidate the caller in the same snapshot as the listing.
      const principal = await findActiveSessionInTransaction(
        tx, userId, currentSessionId, now,
      );
      if (!principal) return null;

      const rows = await tx.user_sessions.findMany({
        where: {
          user_id: userId,
          revoked_at: null,
          expires_at: { gt: now },
          ...(query.cursor === undefined
            ? {}
            : { id: { lt: BigInt(query.cursor) } }),
        },
        orderBy: { id: "desc" },
        take: query.limit + 1,
        select: {
          id: true,
          device_name: true,
          platform: true,
          created_at: true,
          last_used_at: true,
          expires_at: true,
        },
      });

      const hasMore = rows.length > query.limit;
      const page = rows.slice(0, query.limit);
      const sessions: ManagedSessionDto[] = page.map((row) => ({
        id: row.id.toString(),
        deviceName: row.device_name,
        platform: row.platform,
        createdAt: row.created_at.toISOString(),
        lastUsedAt: row.last_used_at?.toISOString() ?? null,
        expiresAt: row.expires_at.toISOString(),
        isCurrent: row.id === currentSessionId,
      }));

      return {
        currentSessionId: currentSessionId.toString(),
        sessions,
        nextCursor: hasMore ? (sessions[sessions.length - 1]?.id ?? null) : null,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

// ==================================================
// LOCK AND REVALIDATE THE CURRENT CALLER
// ==================================================

async function lockCurrentCaller(
  tx: Prisma.TransactionClient,
  userId: bigint,
  currentSessionId: bigint,
): Promise<Date | null> {
  // Preserve the existing user -> session lock order.
  const session = await lockSession(tx, userId, currentSessionId);
  if (!session) return null;

  // Evaluate expiry after acquiring the lock.
  const now = new Date();
  const principal = await loadPrincipal(tx, session, now);
  return principal ? now : null;
}

// ==================================================
// REVOKE ONE OTHER SESSION
// ==================================================

export async function revokeManagedSession(
  userId: bigint,
  currentSessionId: bigint,
  targetSessionId: bigint,
): Promise<SingleSessionRevocationResult> {
  const prisma = getPrismaClient();

  return prisma.$transaction(
    async (tx): Promise<SingleSessionRevocationResult> => {
      const now = await lockCurrentCaller(tx, userId, currentSessionId);
      if (!now) return "INVALID_CURRENT_SESSION";

      // The existing /logout API handles the current session and cookie.
      if (targetSessionId === currentSessionId) return "CURRENT_SESSION";

      // Never query or mutate another user's session by ID alone.
      const target = await tx.user_sessions.findFirst({
        where: {
          id: targetSessionId,
          user_id: userId,
          revoked_at: null,
          expires_at: { gt: now },
        },
        select: { id: true, user_id: true },
      });

      // Same outcome for nonexistent, foreign, expired and revoked sessions.
      if (!target) return "DONE";

      await revokeSessionInTransaction(tx, target, "REMOTE_LOGOUT", now);
      return "DONE";
    },
    { isolationLevel: "ReadCommitted" },
  );
}

// ==================================================
// REVOKE ALL OTHER ACTIVE SESSIONS
// ==================================================

const REVOCATION_BATCH_SIZE = 100;

export async function revokeOtherManagedSessions(
  userId: bigint,
  currentSessionId: bigint,
): Promise<RevokeOtherSessionsResponseDto | null> {
  const prisma = getPrismaClient();

  return prisma.$transaction(
    async (tx): Promise<RevokeOtherSessionsResponseDto | null> => {
      const now = await lockCurrentCaller(tx, userId, currentSessionId);
      if (!now) return null;

      let revokedCount = 0;
      let afterId = 0n;

      // Batches bound memory use, not the number of sessions revoked.
      // All writes and per-session audit entries share ONE transaction.
      for (;;) {
        const targets = await tx.user_sessions.findMany({
          where: {
            user_id: userId,
            id: { not: currentSessionId, gt: afterId },
            revoked_at: null,
            expires_at: { gt: now },
          },
          orderBy: { id: "asc" },
          take: REVOCATION_BATCH_SIZE,
          select: { id: true, user_id: true },
        });

        if (targets.length === 0) break;

        for (const target of targets) {
          const changed = await revokeSessionInTransaction(
            tx, target, "LOGOUT_OTHERS", now,
          );
          if (changed) revokedCount += 1;
          afterId = target.id;
        }

        if (targets.length < REVOCATION_BATCH_SIZE) break;
      }

      return { revokedCount };
    },
    { isolationLevel: "ReadCommitted" },
  );
}
