// COMMUNITY CONNECT V1.2 — TASK 8.6.2
// Internal data primitives; authorization belongs to services in the same transaction.
import { insertNotification } from "../notifications/notification.repository.js";
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import type { CommunityAccountFacts, CommunityBlockFacts } from "../community/community-access.policy.js";
import { buildCommunityPageWindow } from "../community/community-pagination.js";
import { MODERATION_STATUS } from "../moderation/moderation.constants.js";
import { isModerationStatus } from "../moderation/moderation-transition.policy.js";
import { parseCreateComment, parseUpdateComment } from "./comment.validator.js";
import type { CommentCreateInput, CommentUpdateInput, CommentListQuery, CommentRow, CommentSnapshot } from "./comment.types.js";
import type { CommentCandidateBatch, CommentPostSnapshot } from "./comment-repository.types.js";

import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionSession, requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";

type CommentDb = Pick<Prisma.TransactionClient, "comments" | "posts" | "users" | "user_blocks">;
// Technical traversal budget, not a business reply-depth rule.
const MAX_ANCESTOR_SCAN = 64;
const accountSelect = { id: true, status: true, deleted_at: true } as const;
const commentSelect = {
  id: true, post_id: true, author_id: true, parent_id: true,
  content: true, status: true, deleted_at: true, created_at: true,
  users: { select: { ...accountSelect, user_profiles: { select: {
    user_id: true, display_name: true, profile_visibility: true, avatar_id: true, cover_id: true,
  } } } },
} as const;
type SelectedComment = Prisma.commentsGetPayload<{ select: typeof commentSelect }>;

function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < COMMUNITY_ID_LIMITS.MIN || id > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}
function accountFacts(row: { id: bigint; status: string; deleted_at: Date | null }): CommunityAccountFacts {
  return { id: row.id, status: row.status, deletedAt: row.deleted_at };
}
function toSnapshot(row: SelectedComment): CommentSnapshot {
  const { users, ...comment } = row;
  const authorAccount = accountFacts(users);
  const profile = users.user_profiles;
  if (authorAccount.id !== comment.author_id || (profile !== null && profile.user_id !== authorAccount.id)) {
    throw new Error("Inconsistent comment author projection.");
  }
  return { comment, authorAccount, authorProfile: profile === null ? null : {
    displayName: profile.display_name,
    profile: { account: authorAccount, visibility: profile.profile_visibility,
      avatarMediaId: profile.avatar_id, coverMediaId: profile.cover_id },
  } };
}
function createReadRepository(db: CommentDb) {
  async function findComment(postId: bigint, commentId: bigint): Promise<CommentSnapshot | null> {
    assertId(postId); assertId(commentId);
    const row = await db.comments.findFirst({ where: { id: commentId, post_id: postId, deleted_at: null }, select: commentSelect });
    return row === null ? null : toSnapshot(row);
  }
  return Object.freeze({
    findComment,
    async findPost(postId: bigint): Promise<CommentPostSnapshot | null> {
      assertId(postId);
      const row = await db.posts.findUnique({ where: { id: postId, group_id: null }, select: {
        id: true, author_id: true, organization_id: true, status: true, deleted_at: true,
        users: { select: accountSelect }, post_categories: { select: { is_active: true } },
      } });
      if (row === null) return null;
      if (row.users.id !== row.author_id) throw new Error("Inconsistent post author.");
      return { facts: { id: row.id, author: accountFacts(row.users), organizationId: row.organization_id,
        status: row.status, deletedAt: row.deleted_at }, categoryActive: row.post_categories.is_active };
    },
    async findAccount(userId: bigint): Promise<CommunityAccountFacts | null> {
      assertId(userId);
      const row = await db.users.findUnique({ where: { id: userId }, select: accountSelect });
      return row === null ? null : accountFacts(row);
    },
    async findBlockFacts(viewerId: bigint, targetId: bigint): Promise<CommunityBlockFacts> {
      assertId(viewerId); assertId(targetId);
      if (viewerId === targetId) return { viewerId, targetId, blockedInEitherDirection: false };
      const edge = await db.user_blocks.findFirst({ where: { OR: [
        { blocker_id: viewerId, blocked_id: targetId }, { blocker_id: targetId, blocked_id: viewerId },
      ] }, select: { id: true } });
      return { viewerId, targetId, blockedInEitherDirection: edge !== null };
    },
    // Candidates are NOT an authorized page. Service must check each row, parent
    // chain and actor, and never disclose candidate counts or hidden cursors.
    async listCandidates(postId: bigint, query: CommentListQuery): Promise<CommentCandidateBatch> {
      assertId(postId);
      if (query.parentId !== null) assertId(query.parentId);
      const window = buildCommunityPageWindow(query);
      const rows = await db.comments.findMany({ where: {
        post_id: postId, parent_id: query.parentId, deleted_at: null,
        ...(window.beforeId === null ? {} : { id: { lt: window.beforeId } }),
      }, select: commentSelect, orderBy: { id: "desc" }, take: window.take });
      return { rows: rows.slice(0, query.limit).map(toSnapshot), hasMoreCandidates: rows.length > query.limit };
    },
    async listOwnCandidates(postId: bigint, query: CommentListQuery, ownerId: bigint): Promise<CommentCandidateBatch> {
      assertId(postId); assertId(ownerId);
      if(query.parentId !== null) assertId(query.parentId);
      const window=buildCommunityPageWindow(query);
      const rows=await db.comments.findMany({where:{post_id:postId,parent_id:query.parentId,author_id:ownerId,deleted_at:null,
        status:{in:["PENDING","APPROVED","REJECTED","HIDDEN"]},...(window.beforeId===null?{}:{id:{lt:window.beforeId}})},select:commentSelect,orderBy:{id:"desc"},take:window.take});
      if(rows.some(r=>r.author_id!==ownerId || !isModerationStatus(r.status)))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
      return {rows:rows.slice(0,query.limit).map(toSnapshot),hasMoreCandidates:rows.length>query.limit};
    },
    // Dormant filtered candidate query. Service must validate the post and
    // entire parent chain for this exact viewer BEFORE calling this method.
    async listModeratedCandidates(postId: bigint, query: CommentListQuery,
      viewerId: bigint | null): Promise<CommentCandidateBatch> {
      assertId(postId);
      if (query.parentId !== null) assertId(query.parentId);
      if (viewerId !== null) assertId(viewerId);
      const window = buildCommunityPageWindow(query);
      const rows = await db.comments.findMany({ where: {
        post_id: postId, parent_id: query.parentId, deleted_at: null, status: MODERATION_STATUS.APPROVED,
        users: { is: { status: "ACTIVE", deleted_at: null,
          ...(viewerId === null ? {} : {
            user_blocks_user_blocks_blocker_idTousers: { none: { blocked_id: viewerId } },
            user_blocks_user_blocks_blocked_idTousers: { none: { blocker_id: viewerId } },
          }),
        } },
        ...(window.beforeId === null ? {} : { id: { lt: window.beforeId } }),
      }, select: commentSelect, orderBy: { id: "desc" }, take: window.take });
      const snapshots = rows.map(toSnapshot);
      if (snapshots.some(x => x.comment.status !== MODERATION_STATUS.APPROVED || x.comment.deleted_at !== null ||
        x.authorAccount.status !== "ACTIVE" || x.authorAccount.deletedAt !== null)) {
        throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
      }
      return { rows: snapshots.slice(0, query.limit), hasMoreCandidates: rows.length > query.limit };
    },
    // Missing, deleted, cross-post, cyclic or excessively deep chains deny.
    async loadAncestors(snapshot: CommentSnapshot): Promise<readonly CommentSnapshot[]> {
      const { comment } = snapshot;
      assertId(comment.id); assertId(comment.post_id);
      const seen = new Set<bigint>([comment.id]);
      const ancestors: CommentSnapshot[] = [];
      let next = comment.parent_id;
      while (next !== null) {
        if (seen.has(next) || ancestors.length >= MAX_ANCESTOR_SCAN) throw new CommunityError("NOT_FOUND");
        seen.add(next);
        const parent = await findComment(comment.post_id, next);
        if (parent === null) throw new CommunityError("NOT_FOUND");
        ancestors.push(parent);
        next = parent.comment.parent_id;
      }
      return ancestors;
    },
  });
}
export type CommentReadRepository = ReturnType<typeof createReadRepository>;

function sameRevision(a: CommentRow, b: CommentRow): boolean {
  return a.id === b.id && a.post_id === b.post_id && a.author_id === b.author_id && a.parent_id === b.parent_id &&
    a.content === b.content && a.status === b.status && a.created_at.getTime() === b.created_at.getTime() &&
    (a.deleted_at?.getTime() ?? null) === (b.deleted_at?.getTime() ?? null);
}
// Private factory: only the verified write wrapper can construct it.
function createWriteRepository(db: Prisma.TransactionClient, actor: AuthenticatedCommunityActor) {
  const reads = createReadRepository(db);
  async function requireActiveOwner(ownerId: bigint): Promise<void> {
    requirePostWriteEnabled();
    if (requireCommunityActionIdentity(actor).userId !== ownerId) throw new CommunityError("FORBIDDEN");
    const account = await reads.findAccount(ownerId);
    if (account === null || account.status !== "ACTIVE" || account.deletedAt !== null) throw new CommunityError("FORBIDDEN");
  }
  async function requireOwnModerated(ownerId: bigint, postId: bigint, commentId: bigint): Promise<CommentSnapshot> {
    await requireActiveOwner(ownerId);
    const row = await reads.findComment(postId, commentId);
    if (row === null || row.comment.author_id !== ownerId || !isModerationStatus(row.comment.status)) throw new CommunityError("NOT_FOUND");
    return row;
  }
  return Object.freeze({ ...reads,
    // Service must authorize the post and complete ancestor chain in this transaction.
    async createPendingComment(ownerId: bigint, postId: bigint, input: CommentCreateInput): Promise<CommentSnapshot> {
      await requireActiveOwner(ownerId); assertId(postId);
      const data = parseCreateComment({ content: input.content, parentId: input.parentId === null ? null : input.parentId.toString() });
      const post = await reads.findPost(postId);
      if (post === null || post.facts.deletedAt !== null || post.facts.organizationId !== null || !post.categoryActive ||
          post.facts.status !== MODERATION_STATUS.APPROVED ||
          post.facts.author.status !== "ACTIVE" || post.facts.author.deletedAt !== null) throw new CommunityError("NOT_FOUND");
      if (data.parentId !== null) {
        const parent = await reads.findComment(postId, data.parentId);
        if (parent === null || parent.comment.status !== MODERATION_STATUS.APPROVED ||
            parent.comment.parent_id !== null || parent.authorAccount.status !== "ACTIVE" ||
            parent.authorAccount.deletedAt !== null) throw new CommunityError("NOT_FOUND");
      }
      const row = await db.comments.create({ data: { post_id: postId, author_id: ownerId,
        parent_id: data.parentId, content: data.content, status: MODERATION_STATUS.APPROVED }, select: commentSelect });
      const parent = data.parentId === null ? null : await reads.findComment(postId, data.parentId);
      const recipient = parent?.comment.author_id ?? post.facts.author.id;
      if (recipient !== ownerId) await insertNotification(db,{userId:recipient,type:parent?"COMMENT_REPLIED":"POST_COMMENTED",title:parent?"Phản hồi mới":"Bình luận mới",body:parent?"Một thành viên đã phản hồi bình luận của bạn.":"Một thành viên đã bình luận bài viết của bạn.",payload:{postId:String(postId)}});
      return toSnapshot(row);
    },
    async updateOwnPendingComment(ownerId: bigint, postId: bigint, commentId: bigint, input: CommentUpdateInput, expected: CommentRow): Promise<CommentSnapshot> {
      const current = await requireOwnModerated(ownerId, postId, commentId);
      if (!sameRevision(current.comment, expected)) throw new CommunityError("CONFLICT");
      const patch = parseUpdateComment({ content: input.content });
      if (patch.content === current.comment.content) return current;
      const nextStatus = current.comment.status;
      const result = await db.comments.updateMany({ where: { id: commentId, post_id: postId, author_id: ownerId,
        parent_id: current.comment.parent_id, status: current.comment.status, deleted_at: null, content: current.comment.content,
        created_at: current.comment.created_at }, data: { content: patch.content, status: nextStatus } });
      if (result.count !== 1) throw new CommunityError("CONFLICT");
      return requireOwnModerated(ownerId, postId, commentId);
    },
    async softDeleteOwnPendingComment(ownerId: bigint, postId: bigint, commentId: bigint, expected: CommentRow): Promise<void> {
      const current = await requireOwnModerated(ownerId, postId, commentId);
      if (!sameRevision(current.comment, expected)) throw new CommunityError("CONFLICT");
      const result = await db.comments.updateMany({ where: { id: commentId, post_id: postId, author_id: ownerId,
        parent_id: current.comment.parent_id, status: current.comment.status, deleted_at: null, content: current.comment.content,
        created_at: current.comment.created_at }, data: { deleted_at: new Date() } });
      if (result.count !== 1) throw new CommunityError("CONFLICT");
    },
  });
}
export type CommentWriteRepository = ReturnType<typeof createWriteRepository>;
export function withCommentRead<T>(work: (repo: CommentReadRepository) => Promise<T>): Promise<T> {
  return getPrismaClient().$transaction(tx => work(createReadRepository(tx)), { isolationLevel: "RepeatableRead" });
}
export function withCommentWrite<T>(actor: CommunityActor,
  work: (repo: CommentWriteRepository, freshActor: AuthenticatedCommunityActor) => Promise<T>): Promise<T> {
  // Operational gate is independent of user/action authorization.
  requirePostWriteEnabled();

  if (
    process.env.NODE_ENV === "production" &&
    process.env.PROD_COMMENT_WRITE_ENABLED !== "true"
  ) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
  return getPrismaClient().$transaction(async tx => {
    const freshActor = await requireCommunityActionSession(tx, actor);
    const result = await work(createWriteRepository(tx, freshActor), freshActor);
    requirePostWriteEnabled();

  if (
    process.env.NODE_ENV === "production" &&
    process.env.PROD_COMMENT_WRITE_ENABLED !== "true"
  ) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
    await requireCommunityActionSession(tx, freshActor);
    return result;
  }, { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" });
}
