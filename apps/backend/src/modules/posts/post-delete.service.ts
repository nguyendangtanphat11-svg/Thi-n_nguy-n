// COMMUNITY CONNECT V1.2 — TASK 8.5.8
// Actor must originate from verified middleware. No filesystem operations.
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { requireCommunityViewer } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import {
  loadOwnPostAccessContext,
  requireDeletePostAuthorization,
  requirePostPrincipalId,
} from "./post.authorization.js";
import { requirePostWriteEnabled } from "./post-write.config.js";
import { mapPostDatabaseError } from "./post-error.policy.js";
import { toCommunityPostFacts } from "./post.dto.js";
import { withPostWrite } from "./post.repository.js";

export async function deleteOwnCommunityPost(actor: CommunityActor, postId: bigint): Promise<void> {
  requirePostPrincipalId(actor);
  if (typeof postId !== "bigint" || postId < COMMUNITY_ID_LIMITS.MIN || postId > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("NOT_FOUND");
  }
  requirePostWriteEnabled();
  try {
    await withPostWrite(actor, async (repo, freshActor) => {
      requirePostWriteEnabled();
      const context = await loadOwnPostAccessContext(repo, freshActor);
      // Check eligibility before resource lookup to avoid existence disclosure.
      requireDeletePostAuthorization(context);
      const ownerId = requireCommunityViewer(context);
      const current = await repo.findOwnPost(ownerId, postId);
      if (current === null || current.post.id !== postId) throw new CommunityError("NOT_FOUND");
      requireCommunityActionAuthorization(context, { action: A.DELETE_POST, post: toCommunityPostFacts(current) });
      // Repository repeats owner/account/status checks and applies an atomic
      // conditional UPDATE of deleted_at. No linked row or file is removed.
      await repo.softDeleteOwnPendingPost(ownerId, postId);
    });
  } catch (error: unknown) {
    throw mapPostDatabaseError(error);
  }
}
