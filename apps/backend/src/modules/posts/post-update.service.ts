// COMMUNITY CONNECT V1.2 — TASK 8.5.7
// Actor originates from verified authentication. No disk I/O in write tx.
import type { CommunityOwnPostDto } from "@community-connect/api-contracts";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { requireCommunityViewer } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import type { MediaRepositoryCandidate } from "../media/media-repository.types.js";
import { loadOwnPostAccessContext, requirePostPrincipalId, requireUpdatePostAuthorization } from "./post.authorization.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import { requirePostWriteEnabled } from "./post-write.config.js";
import { mapPostDatabaseError } from "./post-error.policy.js";
import { parseUpdatePost } from "./post.validator.js";
import { toCommunityOwnPostDto, toCommunityPostFacts } from "./post.dto.js";
import { assertPostMediaIds } from "./post-media.repository.js";
import type { PreparedPostMediaUpdate } from "./post-media.types.js";
import { withPostAuthorizedRead, withPostWrite } from "./post.repository.js";

export async function updateOwnCommunityPost(actor: CommunityActor, postId: bigint, input: unknown): Promise<CommunityOwnPostDto> {
  requirePostPrincipalId(actor);
  if (typeof postId !== "bigint" || postId < COMMUNITY_ID_LIMITS.MIN || postId > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("NOT_FOUND");
  }
  requirePostWriteEnabled();
  try {
    const initial = await withPostAuthorizedRead(actor, async (repo, freshActor) => {
      const context = await loadOwnPostAccessContext(repo, freshActor);
      requireUpdatePostAuthorization(context); // eligibility before resource lookup
      const ownerId = requireCommunityViewer(context);
      const current = await repo.findOwnPost(ownerId, postId);
      if (current === null) throw new CommunityError("NOT_FOUND");
      requireCommunityActionAuthorization(context, { action: A.UPDATE_POST, post: toCommunityPostFacts(current) });
      const patch = parseUpdatePost(input);
      if (patch.mediaIds !== undefined) requireMediaUploadEnabled();
      const previousLinks = await repo.postMedia.listOwnPostMediaLinks(ownerId, postId);
      const ids = patch.mediaIds ?? previousLinks.map(row => row.media_id);
      assertPostMediaIds(ids);
      const oldById = new Map(previousLinks.map(row => [row.media_id, row] as const));
      const candidates: MediaRepositoryCandidate[] = [];
      for (const id of ids) {
        const old = oldById.get(id);
        candidates.push(old === undefined ? await repo.postMedia.findUnattachedPostMedia(ownerId, id) :
          await repo.postMedia.findRetainedPostMedia(ownerId, postId, old));
      }
      const prepared: PreparedPostMediaUpdate = { previousLinks, finalMedia: { ownerId, candidates } };
      return { expected: current.post, patch, prepared };
    });
    // Verify only the final set (including retained files); removed links need
    // no storage access. Never serialize internal candidate data.
    if (initial.prepared.finalMedia.candidates.length !== 0) {
      const { verifyCommunityStorageCandidate } = await import("../media/media-storage.service.js");
      for (const candidate of initial.prepared.finalMedia.candidates) {
        try { await verifyCommunityStorageCandidate(candidate); }
        catch (error: unknown) {
          if (error instanceof CommunityError && error.code === "RATE_LIMIT_EXCEEDED") throw error;
          throw new CommunityError("MEDIA_UNAVAILABLE");
        }
      }
    }
    return await withPostWrite(actor, async (repo, freshActor) => {
      requirePostWriteEnabled();
      const context = await loadOwnPostAccessContext(repo, freshActor);
      requireUpdatePostAuthorization(context);
      const ownerId = requireCommunityViewer(context);
      const current = await repo.findOwnPost(ownerId, postId);
      if (current === null) throw new CommunityError("NOT_FOUND");
      requireCommunityActionAuthorization(context, { action: A.UPDATE_POST, post: toCommunityPostFacts(current) });
      if (initial.patch.mediaIds !== undefined) requireMediaUploadEnabled();
      const updated = await repo.updateOwnPendingPost(ownerId, postId, initial.patch, initial.expected, initial.prepared);
      const links = await repo.postMedia.recheckLinkedPostMedia(ownerId, postId, initial.prepared.finalMedia);
      if (initial.patch.mediaIds !== undefined) requireMediaUploadEnabled();
      return toCommunityOwnPostDto(context, updated, links);
    });
  } catch (error: unknown) { throw mapPostDatabaseError(error); }
}
