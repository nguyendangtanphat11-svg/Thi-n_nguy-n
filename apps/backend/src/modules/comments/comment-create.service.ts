// COMMUNITY CONNECT V1.2 — TASK 8.6.4
import type { CommunityOwnCommentDto } from "@community-connect/api-contracts";
import { AuthError } from "../../errors/auth.error.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityViewer } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { toCommunityIdDto } from "../community/community.dto.js";
import { loadCommentAccessContext, requireCreateCommentAuthorization } from "./comment.authorization.js";
import { requireReadableCommentPost } from "./comment.service.js";
import { parseCreateComment } from "./comment.validator.js";
import { withCommentRead, withCommentWrite } from "./comment.repository.js";
import { toCommunityOwnCommentDto } from "./comment.dto.js";
import { mapCommentDatabaseError } from "./comment-error.policy.js";

export async function createRootComment(actor: CommunityActor, postId: bigint, input: unknown): Promise<CommunityOwnCommentDto> {
  if (actor.kind !== "AUTHENTICATED") throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Bạn cần đăng nhập để tiếp tục.");
  requirePostWriteEnabled();
  toCommunityIdDto(postId);
  const data = parseCreateComment(input);
  if (data.parentId !== null) throw new CommunityError("INVALID_REQUEST_BODY");
  try {
    // Check action eligibility before looking up a post or opening a write transaction.
    await withCommentRead(async repo => {
      const context = await loadCommentAccessContext(repo, actor);
      requireCreateCommentAuthorization(context);
    });
    return await withCommentWrite(actor, async (repo, freshActor) => {
      requirePostWriteEnabled();
      const base = await loadCommentAccessContext(repo, freshActor);
      requireCreateCommentAuthorization(base);
      const ownerId = requireCommunityViewer(base);
      const post = await requireReadableCommentPost(repo, freshActor, postId, "PUBLIC");
      const context = await loadCommentAccessContext(repo, freshActor, [post.author.id, ownerId]);
      requireCommunityActionAuthorization(context, { action: A.CREATE_COMMENT, post });
      const snapshot = await repo.createPendingComment(ownerId, postId, data);
      if (snapshot.comment.author_id !== ownerId || snapshot.comment.post_id !== postId || snapshot.comment.parent_id !== null || snapshot.comment.status !== "APPROVED" || snapshot.comment.deleted_at !== null) throw new Error("Unexpected created comment.");
      return toCommunityOwnCommentDto(context, snapshot, post, []);
    });
  } catch (error: unknown) {
    throw mapCommentDatabaseError(error);
  }
}
