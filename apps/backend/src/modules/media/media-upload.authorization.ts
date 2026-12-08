// COMMUNITY CONNECT V1.2 — TASK 8.4.6
import { COMMUNITY_ACTION as A } from "../community/community-action.constants.js";
import { requireCommunityActionEligibility } from "../community/community-action.policy.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { PERMISSIONS } from "../../constants/permissions.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireCommunityViewer } from "../community/community-access.policy.js";
import { requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import type { MediaReadRepository } from "./media.repository.js";
import type { CommunityMediaPurpose } from "./media.types.js";
import { mediaPurposeSchema } from "./media.validator.js";

export async function authorizeMediaUpload(repo: MediaReadRepository, actor: CommunityActor, purpose: CommunityMediaPurpose): Promise<bigint> {
  const identity = requireCommunityActionIdentity(actor);
  if (!mediaPurposeSchema.safeParse(purpose).success) throw new CommunityError("FORBIDDEN");
  const viewerAccount = await repo.findAccount(identity.userId);
  const ownerId = requireCommunityViewer({ actor, viewerAccount, blockChecks: [] });
  // D07.4: upload is an unattached staging action, not permission to attach.
  // A real category and post ownership are checked when the post is written.
  if (purpose === "POST") {
    requirePostWriteEnabled();
    return requireCommunityActionEligibility({ actor, viewerAccount, blockChecks: [] }, A.CREATE_POST);
  }
  if (purpose !== "AVATAR" && purpose !== "COVER") throw new CommunityError("FORBIDDEN");
  const permissions = identity.principal.permissions;
  if (!permissions.includes(PERMISSIONS.PROFILE_READ) || !permissions.includes(PERMISSIONS.PROFILE_UPDATE)) {
    throw new CommunityError("FORBIDDEN");
  }
  return ownerId;
}
