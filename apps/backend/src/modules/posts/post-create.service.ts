import { videoUploadEnabled } from "../media/media-file.limits.js";
// QA-FEED-001

import {createHash as createPublicationHash}
  from "node:crypto";

// COMMUNITY CONNECT V1.2 — TASK 8.5.4
import type { CommunityOwnPostDto } from "@community-connect/api-contracts";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionAuthorization } from "../community/community-action.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { prepareNewPostMedia } from "./post-media.service.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import {
  requirePostWriteEnabled,
  isPostDirectPublishEnabled,
} from "./post-write.config.js";
import { loadOwnPostAccessContext, requireCreatePostAuthorization, requirePostPrincipalId } from "./post.authorization.js";
import { mapPostDatabaseError } from "./post-error.policy.js";
import { parseCreatePost } from "./post.validator.js";
import { toCommunityOwnPostDto } from "./post.dto.js";
import { withPostAuthorizedRead, withPostWrite } from "./post.repository.js";

// D07: storage preflight outside write tx; attachment and post commit together.
// Category/area checks, insert and response mapping remain atomic.
export async function createOwnCommunityPost(actor: CommunityActor, input: unknown): Promise<CommunityOwnPostDto> {
  requirePostPrincipalId(actor);
  requirePostWriteEnabled();
  try {
    const data = await withPostAuthorizedRead(actor, async (repo, freshActor) => {
      const context = await loadOwnPostAccessContext(repo, freshActor);
      requireCreatePostAuthorization(context);
      const parsed = parseCreatePost(input);
      if ((parsed.mediaIds?.length ?? 0) !== 0) requireMediaUploadEnabled();
      const category = await repo.requireActiveCategory(parsed.categoryId);
      requireCommunityActionAuthorization(context, { action: A.CREATE_POST, categoryActive: category.is_active });
      return parsed;
    });
    const ids = data.mediaIds ?? [];
    const prepared = await prepareNewPostMedia(actor,ids);

    const hashes=new Map<bigint,string>();

    if (isPostDirectPublishEnabled()){

      const {readVerifiedCommunityBytes}=await import(
        "../media/media-storage.service.js"
      );

      for(const candidate of prepared.candidates){

        const bytes=await readVerifiedCommunityBytes(
          candidate
        );

        hashes.set(
          candidate.facts.id,
          createPublicationHash("sha256")
            .update(bytes)
            .digest("hex")
        );

      }

    }
    const videos=prepared.candidates.filter(c=>c.metadata.mime_type==="video/mp4");
    if(videos.length>1)throw new CommunityError("PAYLOAD_TOO_LARGE");
    if (videos.length && !videoUploadEnabled()) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
    return await withPostWrite(actor, async (repo, freshActor) => {
      requirePostWriteEnabled();
      const context = await loadOwnPostAccessContext(repo, freshActor);
      requireCreatePostAuthorization(context);
      const category = await repo.requireActiveCategory(data.categoryId);
      const ownerId = requireCommunityActionAuthorization(context, { action: A.CREATE_POST, categoryActive: category.is_active });
      if (ids.length !== 0) requireMediaUploadEnabled();
      if (prepared.ownerId !== ownerId) throw new CommunityError("FORBIDDEN");
      const snapshot = await repo.createPendingPost(ownerId,data,prepared,hashes);
      if (snapshot.post.author_id !== ownerId || snapshot.authorAccount.id !== ownerId) {
        throw new Error("Unexpected created post owner.");
      }
      const links = await repo.listCreatedPostLinks(ownerId, snapshot.post.id, prepared);
      if (ids.length !== 0) requireMediaUploadEnabled();
      return toCommunityOwnPostDto(context, snapshot, links);
    });
  } catch (error: unknown) {
    throw mapPostDatabaseError(error);
  }
}
