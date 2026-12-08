// SHARE.05 — Internal transaction primitives. Not mounted on an HTTP route.
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { AuthenticatedCommunityActor } from "../community/community-action-session.repository.js";
import { COMMUNITY_ACTION } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import { authorizeInteraction } from "./interaction.authorization.js";
import { INTERACTION_ACTION } from "./interaction.constants.js";
import { loadInteractionContext, loadInteractionPost } from "./interaction-target.repository.js";

const sourceSelect = { id: true, shared_post_id: true, category_id: true } as const;
const resultSelect = { id: true, shared_post_id: true, author_id: true, status: true,
  deleted_at: true, content: true, created_at: true } as const;
export type RepostRow = Prisma.postsGetPayload<{ select: typeof resultSelect }>;

async function authorizeSource(tx: Prisma.TransactionClient, actor: AuthenticatedCommunityActor,
  sourceId: bigint, ownerId: bigint) {
  const facts = await loadInteractionPost(tx, sourceId);
  if (!facts) throw new CommunityError("NOT_FOUND");
  const context = await loadInteractionContext(tx, actor, [facts.author.id]);
  if (authorizeInteraction(context, INTERACTION_ACTION.SHARE, sourceId, facts) !== ownerId ||
      requireCommunityActionAuthorization(context, { action: COMMUNITY_ACTION.CREATE_POST, categoryActive: true }) !== ownerId) {
    throw new CommunityError("FORBIDDEN");
  }
  const source = await tx.posts.findUnique({ where: { id: sourceId }, select: sourceSelect });
  if (!source) throw new CommunityError("NOT_FOUND");
  return source;
}

// Keep reposts one level deep. A shared wrapper AND its root must be readable.
export async function resolveRepostSource(tx: Prisma.TransactionClient, actor: AuthenticatedCommunityActor,
  sourceId: bigint, ownerId: bigint) {
  const source = await authorizeSource(tx, actor, sourceId, ownerId);
  if (source.shared_post_id === null) return source;
  if (source.shared_post_id === source.id) throw new CommunityError("NOT_FOUND");
  const root = await authorizeSource(tx, actor, source.shared_post_id, ownerId);
  if (root.shared_post_id !== null) throw new CommunityError("NOT_FOUND");
  return root;
}

// One live repost per (account, root). User-first session lock serializes writers.
// A retry with the same caption returns the original result, never a new row.
export async function createOrReuseRepost(tx: Prisma.TransactionClient, ownerId: bigint,
  source: { id: bigint; category_id: bigint }, caption: string): Promise<RepostRow> {
  const existing = await tx.posts.findMany({ where: { author_id: ownerId,
    shared_post_id: source.id, organization_id: null, group_id: null, deleted_at: null },
    take: 2, select: resultSelect });
  if (existing.length > 1) throw new CommunityError("CONFLICT");
  const previous = existing[0];
  if (previous && (previous.status !== "APPROVED" || previous.content !== caption)) {
    throw new CommunityError("CONFLICT");
  }
  if (previous) return previous;
  const row = await tx.posts.create({ data: {
    author_id: ownerId, organization_id: null, group_id: null,
    category_id: source.category_id, area_id: null, shared_post_id: source.id,
    title: "Chia sẻ bài viết", content: caption, status: "APPROVED",
  }, select: resultSelect });
  // Keep the existing legacy one-per-user marker for backwards compatibility.
  // Caption is stored ONLY in the independent post; legacy captions are untouched.
  const markers = await tx.post_shares.findMany({ where: { post_id: source.id, user_id: ownerId },
    take: 2, select: { id: true } });
  if (markers.length > 1) throw new CommunityError("CONFLICT");
  if (markers.length === 0) await tx.post_shares.create({ data: { post_id: source.id, user_id: ownerId } });
  await tx.audit_logs.create({ data: { actor_id: ownerId, entity_type: "POST", entity_id: row.id,
    action: "COMMUNITY_POST_RESHARE", details: { sharedPostId: source.id.toString() } } });
  return row;
}
