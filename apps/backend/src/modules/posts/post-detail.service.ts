// COMMUNITY CONNECT V1.2 — TASK 8.5.6
// Read-only detail. Never fall back from PUBLIC to OWNER, even for the author.
import type { CommunityOwnPostDto, CommunityPostDto } from "@community-connect/api-contracts";
import { readPublicDetail } from "./post-public-read.service.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { canReadCommunityPost, requireCommunityResourceAccess, requireCommunityViewer } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { loadOwnPostAccessContext } from "./post.authorization.js";
import { mapPostDatabaseError } from "./post-error.policy.js";
import { toCommunityOwnPostDto, toCommunityPostFacts } from "./post.dto.js";
import { prepareOwnPostMediaProjection } from "./post-media.service.js";
import { withPostRead } from "./post.repository.js";
import { attachSharedOriginal } from "./post-shared-read.service.js";

function requireValidDetailId(postId: bigint): void {
  if (typeof postId !== "bigint" || postId < COMMUNITY_ID_LIMITS.MIN || postId > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("NOT_FOUND");
  }
}

export async function getPublicCommunityPostDetail(actor: CommunityActor, postId: bigint): Promise<CommunityPostDto> {
  requireValidDetailId(postId);
  return readPublicDetail(actor,postId);
}

export async function getOwnCommunityPostDetail(actor: CommunityActor, postId: bigint): Promise<CommunityOwnPostDto> {
  requireValidDetailId(postId);
  try {
    // Preflight authorizes the owner BEFORE any filesystem reads. Each link's
    // scoped access and storage integrity are verified by the 8.5.5 service.
    // Read-only operation intentionally does not require POST_WRITE_ENABLED or
    // MEDIA_UPLOAD_ENABLED: these flags govern mutations, not owner reads.
    const prepared = await prepareOwnPostMediaProjection(actor, postId);
    // No disk I/O in this final RepeatableRead transaction. Recheck all facts
    // and require exact ordered candidate equality, including the empty list.
    return await withPostRead(async repo => {
      const context = await loadOwnPostAccessContext(repo, actor);
      const ownerId = requireCommunityViewer(context);
      const snapshot = await repo.findOwnPost(ownerId, postId);
      if (snapshot === null || snapshot.post.id !== postId || prepared.ownerId !== ownerId) {
        throw new CommunityError("NOT_FOUND");
      }
      requireCommunityResourceAccess(canReadCommunityPost(context, toCommunityPostFacts(snapshot), "OWNER"));
      const links = await repo.postMedia.recheckLinkedPostMedia(ownerId, postId, prepared);
      return attachSharedOriginal(repo, context, snapshot, toCommunityOwnPostDto(context, snapshot, links));
    });
  } catch (error: unknown) {
    // Inconsistent/unavailable media hides the whole detail rather than silently
    // returning an incomplete projection. Keep known safe status mappings.
    throw mapPostDatabaseError(error);
  }
}


