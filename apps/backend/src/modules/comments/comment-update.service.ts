// COMMUNITY CONNECT V1.2 — TASK 8.6.7
import type { CommunityOwnCommentDto } from "@community-connect/api-contracts";
import { AuthError } from "../../errors/auth.error.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityViewer, requireCommunityResourceAccess } from "../community/community-access.policy.js";
import { toCommunityIdDto } from "../community/community.dto.js";
import type { CommunityActor } from "../community/community.types.js";
import { loadCommentAccessContext, requireUpdateCommentAuthorization } from "./comment.authorization.js";
import { toCommunityCommentFacts } from "./comment.dto.js";
import { requireReadableComment, mapAuthorizedOwnComment } from "./comment.service.js";
import { parseUpdateComment } from "./comment.validator.js";
import { withCommentRead, withCommentWrite } from "./comment.repository.js";
import { mapCommentDatabaseError } from "./comment-error.policy.js";

export async function updateOwnComment(actor: CommunityActor, postId: bigint, commentId: bigint, input: unknown): Promise<CommunityOwnCommentDto> {
  if (actor.kind !== "AUTHENTICATED") throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Bạn cần đăng nhập để tiếp tục.");
  requirePostWriteEnabled();
  toCommunityIdDto(postId);
  toCommunityIdDto(commentId);
  const data = parseUpdateComment(input);
  try {
    // Authorization must succeed before resource lookup or a write transaction.
    await withCommentRead(async repo => {
      requireUpdateCommentAuthorization(await loadCommentAccessContext(repo, actor));
    });
    return await withCommentWrite(actor, async (repo, freshActor) => {
      requirePostWriteEnabled();
      const base = await loadCommentAccessContext(repo, freshActor);
      requireUpdateCommentAuthorization(base);
      const ownerId = requireCommunityViewer(base);
      const current = await requireReadableComment(repo, freshActor, postId, commentId, "OWNER");
      const previous = current.snapshot.comment;
      requireCommunityResourceAccess(previous.author_id === ownerId);
      const expectedStatus = previous.status;
      requireCommunityActionAuthorization(current.context, { action: A.UPDATE_COMMENT,
        post: current.post, comment: toCommunityCommentFacts(current.snapshot), ancestors: current.ancestors });
      const updated = await repo.updateOwnPendingComment(ownerId, postId, commentId, data, current.snapshot.comment);
      const row = updated.comment;
      if (row.id !== commentId || row.post_id !== postId || row.author_id !== ownerId ||
          row.parent_id !== current.snapshot.comment.parent_id || row.deleted_at !== null ||
          row.status !== expectedStatus || row.content !== data.content) {
        throw new Error("Unexpected updated comment projection.");
      }
      // Recheck all access and map before commit; mapper failure rolls back.
      const result = await requireReadableComment(repo, freshActor, postId, commentId, "OWNER");
      if (result.snapshot.comment.content !== data.content) throw new CommunityError("CONFLICT");
      return mapAuthorizedOwnComment(result);
    });
  } catch (error: unknown) {
    throw mapCommentDatabaseError(error);
  }
}
