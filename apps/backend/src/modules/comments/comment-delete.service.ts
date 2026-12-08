// COMMUNITY CONNECT V1.2 — TASK 8.6.7
import { AuthError } from "../../errors/auth.error.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { isModerationStatus } from "../moderation/moderation-transition.policy.js";
import { canDeleteCommunityComment, requireCommunityResourceAccess, requireCommunityViewer } from "../community/community-access.policy.js";
import { toCommunityIdDto } from "../community/community.dto.js";
import type { CommunityActor } from "../community/community.types.js";
import { loadCommentAccessContext, requireDeleteCommentAuthorization } from "./comment.authorization.js";
import { toCommunityCommentFacts } from "./comment.dto.js";
import { requireReadableComment } from "./comment.service.js";
import { withCommentRead, withCommentWrite } from "./comment.repository.js";
import { mapCommentDatabaseError } from "./comment-error.policy.js";

export async function deleteOwnComment(actor: CommunityActor, postId: bigint, commentId: bigint): Promise<void> {
  if (actor.kind !== "AUTHENTICATED") throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Bạn cần đăng nhập để tiếp tục.");
  requirePostWriteEnabled();
  toCommunityIdDto(postId);
  toCommunityIdDto(commentId);
  try {
    await withCommentRead(async repo => {
      requireDeleteCommentAuthorization(await loadCommentAccessContext(repo, actor));
    });
    await withCommentWrite(actor, async (repo, freshActor) => {
      requirePostWriteEnabled();
      const base = await loadCommentAccessContext(repo, freshActor);
      requireDeleteCommentAuthorization(base);
      const ownerId = requireCommunityViewer(base);
      const current = await requireReadableComment(repo, freshActor, postId, commentId, "OWNER");
      const facts = toCommunityCommentFacts(current.snapshot);
      requireCommunityResourceAccess(facts.author.id === ownerId && isModerationStatus(facts.status) &&
        canDeleteCommunityComment(current.context, facts, current.post, current.ancestors));
      requireCommunityActionAuthorization(current.context, { action: A.DELETE_COMMENT,
        post: current.post, comment: facts, ancestors: current.ancestors });
      // Only the selected row is soft-deleted. Descendants remain stored.
      await repo.softDeleteOwnPendingComment(ownerId, postId, commentId, current.snapshot.comment);
    });
  } catch (error: unknown) {
    throw mapCommentDatabaseError(error);
  }
}
