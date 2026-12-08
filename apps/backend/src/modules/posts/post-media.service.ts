// COMMUNITY CONNECT V1.2 — TASK 8.5.5
// Storage preflight outside write transactions. No public route or byte delivery.
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityResourceAccess, requireCommunityViewer, canReadCommunityPost } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import { verifyScopedCommunityMediaCandidate } from "../media/media-access.service.js";
import { loadOwnPostAccessContext, requireCreatePostAuthorization } from "./post.authorization.js";
import { requirePostWriteEnabled } from "./post-write.config.js";
import { toCommunityPostFacts } from "./post.dto.js";
import { assertPostMediaIds } from "./post-media.repository.js";
import { withPostRead, withPostAuthorizedRead } from "./post.repository.js";
import type { PreparedPostMedia } from "./post-media.types.js";
import type { MediaRepositoryCandidate } from "../media/media-repository.types.js";

export async function prepareNewPostMedia(actor: CommunityActor, ids: readonly bigint[]): Promise<PreparedPostMedia> {
  const requested = Object.freeze([...ids]);
  assertPostMediaIds(requested);
  requirePostWriteEnabled();
  if (requested.length !== 0) requireMediaUploadEnabled();
  const prepared = await withPostAuthorizedRead(actor, async (repo, freshActor) => {
    const context = await loadOwnPostAccessContext(repo, freshActor);
    requireCreatePostAuthorization(context); // eligibility only
    const ownerId = requireCommunityViewer(context);
    const candidates: MediaRepositoryCandidate[] = [];
    for (const id of requested) candidates.push(await repo.postMedia.findUnattachedPostMedia(ownerId, id));
    return { ownerId, candidates: Object.freeze(candidates) };
  });
  if (prepared.candidates.length !== 0) {
    const { verifyCommunityStorageCandidate } = await import("../media/media-storage.service.js");
    for (const candidate of prepared.candidates) {
      try { await verifyCommunityStorageCandidate(candidate); }
      catch (error: unknown) {
        if (error instanceof CommunityError && error.code === "RATE_LIMIT_EXCEEDED") throw error;
        throw new CommunityError("MEDIA_UNAVAILABLE");
      }
    }
  }
  return Object.freeze(prepared);
}

// Reusable by future owner-detail/update services, NOT public feeds. Verify
// current authorization before any filesystem reads. Limit to one post / 10 files.
// Final caller must reload post/context and recheckLinkedPostMedia in its tx.
export async function prepareOwnPostMediaProjection(actor: CommunityActor, postId: bigint): Promise<PreparedPostMedia> {
  const initial = await withPostRead(async repo => {
    const context = await loadOwnPostAccessContext(repo, actor);
    const ownerId = requireCommunityViewer(context);
    const snapshot = await repo.findOwnPost(ownerId, postId);
    if (snapshot === null) throw new CommunityError("NOT_FOUND");
    requireCommunityResourceAccess(canReadCommunityPost(context, toCommunityPostFacts(snapshot), "OWNER"));
    return { ownerId, links: await repo.postMedia.listOwnPostMediaLinks(ownerId, postId) };
  });
  const candidates: MediaRepositoryCandidate[] = [];
  for (const link of initial.links) {
    candidates.push(await verifyScopedCommunityMediaCandidate(actor, link.media_id, { kind: "POST", postId }));
  }
  return Object.freeze({ ownerId: initial.ownerId, candidates: Object.freeze(candidates) });
}
