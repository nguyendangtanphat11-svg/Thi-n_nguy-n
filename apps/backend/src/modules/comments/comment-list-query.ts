// COMMUNITY CONNECT V1.2 — TASK 8.6.6
// Internal preparation only. NOT connected to the public service under B03.
// B03.8: filtered candidates before pagination. Still NOT activated.
import type { CommunityCommentListResponseDto } from "@community-connect/api-contracts";
import { CommunityError } from "../../errors/community.error.js";
import { canReadCommunityComment, getCommunityViewerId } from "../community/community-access.policy.js";
import type { CommunityCommentFacts } from "../community/community-access.policy.js";
import { toCommunityPageDto } from "../community/community.dto.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import type { CommunityActor } from "../community/community.types.js";
import { loadCommentAccessContext } from "./comment.authorization.js";
import { toCommunityCommentFacts } from "./comment.dto.js";
import type { CommentReadRepository } from "./comment.repository.js";
import { mapAuthorizedPublicComment, requireReadableComment, requireReadableCommentPost } from "./comment.service.js";
import type { AuthorizedCommentSnapshot } from "./comment.service.js";
import type { CommentListQuery } from "./comment.types.js";

// Caller must use one RepeatableRead transaction and server-verified actor.
// A raw candidate is never serialized. Return a cursor only from a visible row.
export async function prepareAuthorizedPublicCommentPage(
  repo: CommentReadRepository, actor: CommunityActor, postId: bigint, query: CommentListQuery,
): Promise<CommunityCommentListResponseDto> {
  buildCommunityPageWindow(query);
  const post = await requireReadableCommentPost(repo, actor, postId, "PUBLIC");
  let ancestors: readonly CommunityCommentFacts[] = [];
  if (query.parentId !== null) {
    const parent = await requireReadableComment(repo, actor, postId, query.parentId, "PUBLIC");
    ancestors = [toCommunityCommentFacts(parent.snapshot), ...parent.ancestors];
  }
  const base = await loadCommentAccessContext(repo, actor);
  const viewerId = getCommunityViewerId(base);
  const batch = await repo.listModeratedCandidates(postId, query, viewerId);
  const visible: AuthorizedCommentSnapshot[] = [];
  if (batch.rows.length > query.limit || (batch.hasMoreCandidates && batch.rows.length !== query.limit)) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
  for (const snapshot of batch.rows) {
    const facts = toCommunityCommentFacts(snapshot);
    if (facts.postId !== postId || facts.parentId !== query.parentId) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    const context = await loadCommentAccessContext(repo, actor, [post.author.id, facts.author.id, ...ancestors.map(a => a.author.id)]);
    if (!canReadCommunityComment(context, facts, post, ancestors, "PUBLIC")) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    visible.push({ context, snapshot, post, ancestors });
  }
  const page = finishCommunityPage(visible, query, value => value.snapshot.comment.id);
  const last = page.items[page.items.length - 1];
  return toCommunityPageDto({ items: page.items, nextCursor: batch.hasMoreCandidates && last !== undefined ?
    last.snapshot.comment.id.toString() : null }, mapAuthorizedPublicComment);
}
