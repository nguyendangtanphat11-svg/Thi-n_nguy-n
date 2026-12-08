// COMMUNITY CONNECT V1.2 — TASK 8.6.5
import type { CommunityOwnCommentDto } from "@community-connect/api-contracts";
import { AuthError } from "../../errors/auth.error.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityViewer } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { toCommunityIdDto } from "../community/community.dto.js";
import { loadCommentAccessContext, requireReplyCommentAuthorization } from "./comment.authorization.js";
import { requireReadableComment } from "./comment.service.js";
import { commentUpdateSchema } from "./comment.validator.js";
import { withCommentRead, withCommentWrite } from "./comment.repository.js";
import { toCommunityCommentFacts, toCommunityOwnCommentDto } from "./comment.dto.js";
import { mapCommentDatabaseError } from "./comment-error.policy.js";

// Two levels for new replies; existing deeper data is not modified.
export async function replyToComment(actor: CommunityActor, postId: bigint, commentId: bigint, input: unknown): Promise<CommunityOwnCommentDto> {
  if (actor.kind !== "AUTHENTICATED") throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Bạn cần đăng nhập để tiếp tục.");
  requirePostWriteEnabled();
  toCommunityIdDto(postId);
  toCommunityIdDto(commentId);
  const { content } = commentUpdateSchema.parse(input);
  try {
    await withCommentRead(async repo => {
      requireReplyCommentAuthorization(await loadCommentAccessContext(repo, actor));
    });
    return await withCommentWrite(actor, async (repo, freshActor) => {
      requirePostWriteEnabled();
      const base = await loadCommentAccessContext(repo, freshActor);
      requireReplyCommentAuthorization(base);
      const ownerId = requireCommunityViewer(base);
      const parent = await requireReadableComment(repo, freshActor, postId, commentId, "PUBLIC");
      if (parent.snapshot.comment.parent_id !== null || parent.ancestors.length !== 0) {
        throw new CommunityError("INVALID_REQUEST_BODY");
      }
      requireCommunityActionAuthorization(parent.context, { action: A.REPLY_COMMENT, post: parent.post,
        parent: toCommunityCommentFacts(parent.snapshot), ancestors: parent.ancestors });
      const snapshot = await repo.createPendingComment(ownerId, postId, { content, parentId: commentId });
      if (snapshot.comment.author_id !== ownerId || snapshot.comment.post_id !== postId ||
          snapshot.comment.parent_id !== commentId || snapshot.comment.status !== "APPROVED" ||
          snapshot.comment.deleted_at !== null) throw new Error("Unexpected created reply.");
      const ancestor = toCommunityCommentFacts(parent.snapshot);
      const context = await loadCommentAccessContext(repo, freshActor, [parent.post.author.id, ancestor.author.id, ownerId]);
      return toCommunityOwnCommentDto(context, snapshot, parent.post, [ancestor]);
    });
  } catch (error: unknown) { throw mapCommentDatabaseError(error); }
}
