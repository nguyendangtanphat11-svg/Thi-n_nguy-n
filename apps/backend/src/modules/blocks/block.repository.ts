import {revokeMessengerPair} from '../messenger/messenger-request-revocation.js';
import { terminateFriendshipForBlock } from "../friends/friendship-block.js";
// COMMUNITY CONNECT V1.2 — D07.7
// Internal, actor-bound writes. No generic edge deletion or client-supplied owner.
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityAccountFacts, CommunityAccessContext } from "../community/community-access.policy.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import { authorizeBlock, authorizeUnblock, requireBlockAction } from "./block.authorization.js";
import { requireBlockWriteEnabled } from "./block-write.config.js";

type BlockDb = Pick<Prisma.TransactionClient, "users" | "user_blocks">;
async function findAccount(db: BlockDb, id: bigint): Promise<CommunityAccountFacts | null> {
  const row = await db.users.findUnique({ where: { id }, select: { id: true, status: true, deleted_at: true } });
  return row === null ? null : { id: row.id, status: row.status, deletedAt: row.deleted_at };
}

function createWriteRepository(db: BlockDb, actor: AuthenticatedCommunityActor, authorizedTargetId: bigint) {
  const ownerId = requireCommunityActionIdentity(actor).userId;
  async function context(targetId: bigint): Promise<CommunityAccessContext> {
    requireBlockWriteEnabled();
    if (targetId !== authorizedTargetId) throw new CommunityError("FORBIDDEN");
    if (requireBlockAction(actor, targetId) !== ownerId) throw new CommunityError("FORBIDDEN");
    return { actor, viewerAccount: await findAccount(db, ownerId), blockChecks: [] };
  }
  function where(targetId: bigint) { return { blocker_id: ownerId, blocked_id: targetId }; }
  async function exists(targetId: bigint): Promise<boolean> {
    const row = await db.user_blocks.findFirst({ where: where(targetId), select: { blocker_id: true, blocked_id: true } });
    if (row === null) return false;
    if (row.blocker_id !== ownerId || row.blocked_id !== targetId) throw new CommunityError("CONFLICT");
    return true;
  }
  return Object.freeze({
    async block(targetId: bigint): Promise<void> {
      const access = await context(targetId);
      const target = await findAccount(db, targetId);
      if (authorizeBlock(access, target, targetId) !== ownerId) throw new CommunityError("FORBIDDEN");
      // Actor lock serializes cooperating requests by the same blocker.
      // Unique constraint remains the final database invariant.
      if (!await exists(targetId)) {
        const row = await db.user_blocks.create({
          data: { blocker_id: ownerId, blocked_id: targetId },
          select: { blocker_id: true, blocked_id: true },
        });
        if (row.blocker_id !== ownerId || row.blocked_id !== targetId) throw new CommunityError("CONFLICT");
      }
      if (!await exists(targetId)) throw new CommunityError("CONFLICT");
    },
    async unblock(targetId: bigint): Promise<void> {
      const access = await context(targetId);
      if (authorizeUnblock(access, targetId) !== ownerId) throw new CommunityError("FORBIDDEN");
      // Intentionally do not load target account, target profile or reverse edge.
      const result = await db.user_blocks.deleteMany({ where: where(targetId) });
      if (result.count > 1 || await exists(targetId)) throw new CommunityError("CONFLICT");
    },
  });
}
export type BlockWriteRepository = ReturnType<typeof createWriteRepository>;

export function withBlockWrite<T>(actor: CommunityActor, targetId: bigint,
  work: (repo: BlockWriteRepository) => Promise<T>): Promise<T> {
  requireBlockAction(actor, targetId);
  requireBlockWriteEnabled();
  return getPrismaClient().$transaction(async tx => {
    const fresh = await requireCommunityActionSession(tx, actor);
    requireBlockAction(fresh, targetId);
    const base = createWriteRepository(tx, fresh, targetId);
    const ownerId = requireCommunityActionIdentity(fresh).userId;

    // PROD-03.2C.2B
    // Messenger locks both participant account rows.
    // Block mutations explicitly cooperate through the
    // authenticated owner's row without requiring a
    // public or active target for an unblock operation.
    if(process.env.NODE_ENV==='production'){

      const locked=await tx.$queryRaw<{id:bigint}[]>`
        SELECT id
        FROM users
        WHERE id=${ownerId}
        FOR UPDATE
      `;

      if(locked.length!==1||locked[0]?.id!==ownerId){
        throw new CommunityError('FORBIDDEN');
      }

      const current=await requireCommunityActionSession(
        tx,fresh
      );

      requireBlockAction(current,targetId);

      if(requireCommunityActionIdentity(current).userId!==ownerId){
        throw new CommunityError('FORBIDDEN');
      }
    }

    const result = await work({
      async block(id) { await base.block(id); await terminateFriendshipForBlock(tx, ownerId, id); await revokeMessengerPair(tx,ownerId,id); },
      async unblock(id) {
        const wasBlocked = await tx.user_blocks.findFirst({where:{blocker_id:ownerId,blocked_id:id},select:{id:true}});
        await base.unblock(id);
        if(wasBlocked){await terminateFriendshipForBlock(tx, ownerId, id);await revokeMessengerPair(tx,ownerId,id);}
      },
    });
    requireBlockWriteEnabled();
    const finalActor = await requireCommunityActionSession(tx, fresh);
    requireBlockAction(finalActor, targetId);
    return result;
  }, { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" });
}
