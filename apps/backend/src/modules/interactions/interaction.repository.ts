// COMMUNITY CONNECT V1.2 — D08.7 / D08.8
// No generic repository mutation, no owner ID from caller. One action per transaction.
import { insertNotification } from "../notifications/notification.repository.js";
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityActionSession } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import { authorizeInteraction, requireInteractionAction } from "./interaction.authorization.js";
import { INTERACTION_ACTION as A } from "./interaction.constants.js";
import type { InteractionAction } from "./interaction.types.js";
import { loadInteractionContext, loadInteractionPost } from "./interaction-target.repository.js";
import { requireInteractionWriteEnabled } from "./interaction-write.config.js";

async function mutate(tx: Prisma.TransactionClient, action: InteractionAction, ownerId: bigint, postId: bigint): Promise<void> {
  // Personal Community scope only. For removal, this relation predicate does not
  // check visibility/status or disclose whether a target or edge exists.
  const where = { post_id: postId, user_id: ownerId, posts: { is: { organization_id: null, group_id: null } } };
  const key = { post_id_user_id: { post_id: postId, user_id: ownerId } };
  const data = { post_id: postId, user_id: ownerId };
  const select = { post_id: true, user_id: true } as const;
  switch (action) {
    case A.LIKE: {
      const existing = await tx.post_likes.findUnique({ where: key, select });
      const row = existing ?? await tx.post_likes.create({ data, select });
      if (!existing) {
        const post = await loadInteractionPost(tx,postId);
        if (post && post.author.id !== ownerId) await insertNotification(tx,{userId:post.author.id,type:"POST_LIKED",title:"Lượt thích mới",body:"Một thành viên đã thích bài viết của bạn.",payload:{postId:String(postId)}});
      }
      if (row.post_id !== postId || row.user_id !== ownerId) throw new CommunityError("CONFLICT");
      return;
    }
    case A.SAVE: {
      const existing = await tx.post_saves.findUnique({ where: key, select });
      const row = existing ?? await tx.post_saves.create({ data, select });
      if (row.post_id !== postId || row.user_id !== ownerId) throw new CommunityError("CONFLICT");
      return;
    }
    case A.SHARE: {
      // No unique index: every cooperating writer must hold the same user lock.
      const shareSelect = { id: true, post_id: true, user_id: true, caption: true } as const;
      const rows = await tx.post_shares.findMany({ where: { post_id: postId, user_id: ownerId },
        take: 2, select: shareSelect });
      if (rows.length > 1) throw new CommunityError("CONFLICT");
      // Never alter or publish a legacy caption. Omit caption from INSERT.
      const row = rows[0] ?? await tx.post_shares.create({ data, select: shareSelect });
      if (row.post_id !== postId || row.user_id !== ownerId || row.caption !== null) {
        throw new CommunityError("CONFLICT");
      }
      return;
    }
    case A.UNLIKE: {
      const deleted = await tx.post_likes.deleteMany({ where });
      if (deleted.count > 1 || await tx.post_likes.findFirst({ where, select })) throw new CommunityError("CONFLICT");
      return;
    }
    case A.UNSAVE: {
      const deleted = await tx.post_saves.deleteMany({ where });
      if (deleted.count > 1 || await tx.post_saves.findFirst({ where, select })) throw new CommunityError("CONFLICT");
      return;
    }
    default: throw new CommunityError("FORBIDDEN");
  }
}

// Verify the final edge state without returning IDs, existence or counts to callers.
async function verifyMutation(tx: Prisma.TransactionClient, action: InteractionAction,
  ownerId: bigint, postId: bigint): Promise<void> {
  const where = { post_id: postId, user_id: ownerId, posts: { is: { organization_id: null, group_id: null } } };
  switch (action) {
    case A.LIKE: case A.UNLIKE: {
      const count = await tx.post_likes.count({ where });
      if (count !== (action === A.LIKE ? 1 : 0)) throw new CommunityError("CONFLICT");
      return;
    }
    case A.SAVE: case A.UNSAVE: {
      const count = await tx.post_saves.count({ where });
      if (count !== (action === A.SAVE ? 1 : 0)) throw new CommunityError("CONFLICT");
      return;
    }
    case A.SHARE: {
      const rows = await tx.post_shares.findMany({ where, take: 2,
        select: { post_id: true, user_id: true, caption: true } });
      if (rows.length !== 1 || rows[0]?.post_id !== postId || rows[0]?.user_id !== ownerId ||
          rows[0]?.caption !== null) throw new CommunityError("CONFLICT");
      return;
    }
    default: throw new CommunityError("FORBIDDEN");
  }
}

export async function executeInteractionWrite(actor: CommunityActor, action: InteractionAction, postId: bigint): Promise<void> {
  const ownerId = requireInteractionAction(actor, action, postId);
  requireInteractionWriteEnabled();
  await getPrismaClient().$transaction(async tx => {
    // User-first lock serializes all cooperating requests from this account.
    const fresh = await requireCommunityActionSession(tx, actor);
    if (requireInteractionAction(fresh, action, postId) !== ownerId) throw new CommunityError("FORBIDDEN");
    const adding = action === A.LIKE || action === A.SAVE || action === A.SHARE;
    const post = adding ? await loadInteractionPost(tx, postId) : null;
    const context = await loadInteractionContext(tx, fresh, post === null ? [] : [post.author.id]);
    if (authorizeInteraction(context, action, postId, post) !== ownerId) throw new CommunityError("FORBIDDEN");
    requireInteractionWriteEnabled();
    await mutate(tx, action, ownerId, postId);
    await verifyMutation(tx, action, ownerId, postId);
    const finalActor = await requireCommunityActionSession(tx, fresh);
    if (requireInteractionAction(finalActor, action, postId) !== ownerId) throw new CommunityError("FORBIDDEN");
    const finalPost = adding ? await loadInteractionPost(tx, postId) : null;
    const finalContext = await loadInteractionContext(tx, finalActor, finalPost === null ? [] : [finalPost.author.id]);
    if (authorizeInteraction(finalContext, action, postId, finalPost) !== ownerId) throw new CommunityError("FORBIDDEN");
    requireInteractionWriteEnabled();
    // Check expiration/identity once more after the last asynchronous reads.
    requireInteractionAction(finalActor, action, postId);
  }, { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" });
}
