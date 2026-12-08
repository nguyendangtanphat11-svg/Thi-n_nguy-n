// COMMUNITY CONNECT V1.2 — TASK 8.6.3
// Internal service helpers. Call within a single repository transaction.
import { CommunityError } from "../../errors/community.error.js";
import { canReadCommunityPost, canReadCommunityComment, requireCommunityResourceAccess } from "../community/community-access.policy.js";
import type { CommunityAccessContext, CommunityCommentFacts, CommunityPostFacts } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { toCommunityCommentFacts, toCommunityOwnCommentDto, toCommunityPublicCommentDto } from "./comment.dto.js";
import { loadCommentAccessContext } from "./comment.authorization.js";
import type { CommentReadRepository } from "./comment.repository.js";
import type { CommentSnapshot } from "./comment.types.js";

export type CommentReadScope = "PUBLIC" | "OWNER";
export interface AuthorizedCommentSnapshot {
  readonly context: CommunityAccessContext;
  readonly post: CommunityPostFacts;
  readonly snapshot: CommentSnapshot;
  readonly ancestors: readonly CommunityCommentFacts[];
}

export async function requireReadableCommentPost(repo: CommentReadRepository, actor: CommunityActor, postId: bigint, scope: CommentReadScope): Promise<CommunityPostFacts> {
  await loadCommentAccessContext(repo, actor);
  const post = await repo.findPost(postId);
  if (post === null || !post.categoryActive || post.facts.id !== postId) throw new CommunityError("NOT_FOUND");
  const context = await loadCommentAccessContext(repo, actor, [post.facts.author.id]);
  requireCommunityResourceAccess(canReadCommunityPost(context, post.facts, "PUBLIC") ||
    (scope === "OWNER" && canReadCommunityPost(context, post.facts, "OWNER")));
  return post.facts;
}

export async function requireReadableComment(repo: CommentReadRepository, actor: CommunityActor, postId: bigint, commentId: bigint, scope: CommentReadScope): Promise<AuthorizedCommentSnapshot> {
  const post = await requireReadableCommentPost(repo, actor, postId, scope);
  const snapshot = await repo.findComment(postId, commentId);
  if (snapshot === null || snapshot.comment.id !== commentId) throw new CommunityError("NOT_FOUND");
  const ancestors = (await repo.loadAncestors(snapshot)).map(toCommunityCommentFacts);
  const facts = toCommunityCommentFacts(snapshot);
  const context = await loadCommentAccessContext(repo, actor, [post.author.id, facts.author.id, ...ancestors.map(a => a.author.id)]);
  requireCommunityResourceAccess(canReadCommunityComment(context, facts, post, ancestors, scope));
  return { context, post, snapshot, ancestors };
}

export function mapAuthorizedPublicComment(value: AuthorizedCommentSnapshot) {
  return toCommunityPublicCommentDto(value.context, value.snapshot, value.post, value.ancestors);
}
export function mapAuthorizedOwnComment(value: AuthorizedCommentSnapshot) {
  return toCommunityOwnCommentDto(value.context, value.snapshot, value.post, value.ancestors);
}
