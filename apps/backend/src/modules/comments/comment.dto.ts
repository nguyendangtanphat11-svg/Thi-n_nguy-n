// COMMUNITY CONNECT V1.2 — TASK 8.6.1
// Mapping only from trusted snapshots loaded in the same transaction.
import type {
  CommunityCommentDto, CommunityOwnCommentDto, CommunityUserSummaryDto,
} from "@community-connect/api-contracts";
import {
  canReadCommunityComment, canReadCommunityProfile, requireCommunityResourceAccess,
} from "../community/community-access.policy.js";
import type {
  CommunityAccessContext, CommunityCommentFacts, CommunityPostFacts,
} from "../community/community-access.policy.js";
import {
  toCommunityIdDto, toNullableCommunityIdDto, toCommunityDateTimeDto,
} from "../community/community.dto.js";
import type { CommentSnapshot } from "./comment.types.js";

export function toCommunityCommentFacts(snapshot: CommentSnapshot): CommunityCommentFacts {
  const { comment, authorAccount } = snapshot;
  if (comment.author_id !== authorAccount.id) throw new Error("Inconsistent comment snapshot.");
  toCommunityIdDto(comment.id);
  toCommunityIdDto(comment.post_id);
  toCommunityIdDto(comment.author_id);
  toNullableCommunityIdDto(comment.parent_id);
  return {
    id: comment.id,
    postId: comment.post_id,
    parentId: comment.parent_id,
    author: authorAccount,
    status: comment.status,
    deletedAt: comment.deleted_at,
  };
}

function projectAuthor(context: CommunityAccessContext, snapshot: CommentSnapshot): CommunityUserSummaryDto | null {
  const source = snapshot.authorProfile;
  if (source === null) return null;
  const account = source.profile.account;
  if (account.id !== snapshot.comment.author_id ||
      account.status !== snapshot.authorAccount.status ||
      (account.deletedAt?.getTime() ?? null) !== (snapshot.authorAccount.deletedAt?.getTime() ?? null)) {
    throw new Error("Inconsistent comment author profile snapshot.");
  }
  if (!canReadCommunityProfile(context, source.profile)) return null;
  return {
    userId: toCommunityIdDto(account.id),
    displayName: source.displayName,
    // Media metadata requires separate authorization.
    avatarMediaId: null,
  };
}

function projectComment(context: CommunityAccessContext, snapshot: CommentSnapshot): CommunityCommentDto {
  const { comment } = snapshot;
  return {
    id: toCommunityIdDto(comment.id),
    postId: toCommunityIdDto(comment.post_id),
    parentId: toNullableCommunityIdDto(comment.parent_id),
    author: projectAuthor(context, snapshot),
    content: comment.content,
    createdAt: toCommunityDateTimeDto(comment.created_at),
  };
}

// Ancestors must be complete, nearest parent first; never supplied by clients.
export function toCommunityPublicCommentDto(
  context: CommunityAccessContext, snapshot: CommentSnapshot,
  post: CommunityPostFacts, ancestors: readonly CommunityCommentFacts[],
): CommunityCommentDto {
  requireCommunityResourceAccess(canReadCommunityComment(context, toCommunityCommentFacts(snapshot), post, ancestors, "PUBLIC"));
  return projectComment(context, snapshot);
}

export function toCommunityOwnCommentDto(
  context: CommunityAccessContext, snapshot: CommentSnapshot,
  post: CommunityPostFacts, ancestors: readonly CommunityCommentFacts[],
): CommunityOwnCommentDto {
  requireCommunityResourceAccess(canReadCommunityComment(context, toCommunityCommentFacts(snapshot), post, ancestors, "OWNER"));
  const status = snapshot.comment.status;
  if (typeof status !== "string" || status.length === 0 || status.length > 30 ||
      status.trim() !== status || /[\x00-\x1f\x7f-\x9f]/u.test(status)) {
    throw new RangeError("Invalid internal comment status.");
  }
  return { ...projectComment(context, snapshot), status };
}
