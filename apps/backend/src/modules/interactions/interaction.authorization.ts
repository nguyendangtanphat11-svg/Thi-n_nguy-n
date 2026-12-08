// COMMUNITY CONNECT V1.2 — D08.2 / D08.3 / D08.4
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import { requireCommunityViewer, meetsCommunityInteractionPrerequisites } from "../community/community-access.policy.js";
import type { CommunityAccessContext, CommunityPostFacts } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { INTERACTION_ACTION as A } from "./interaction.constants.js";
import type { InteractionAction } from "./interaction.types.js";

export function requireInteractionAction(actor: CommunityActor, action: InteractionAction, postId: bigint): bigint {
  const { userId } = requireCommunityActionIdentity(actor);
  if (action !== A.LIKE && action !== A.UNLIKE && action !== A.SAVE && action !== A.UNSAVE && action !== A.SHARE) {
    throw new CommunityError("FORBIDDEN");
  }
  if (typeof postId !== "bigint" || postId < COMMUNITY_ID_LIMITS.MIN || postId > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
  return userId;
}

export function authorizeInteraction(context: CommunityAccessContext, action: InteractionAction,
  postId: bigint, post: CommunityPostFacts | null): bigint {
  const ownerId = requireInteractionAction(context.actor, action, postId);
  if (requireCommunityViewer(context) !== ownerId) throw new CommunityError("FORBIDDEN");
  if (action === A.UNLIKE || action === A.UNSAVE) return ownerId;
  // Never fall back to OWNER access, even for the author's own post.
  // B03 owns the public allowlist; D08 must not activate it independently.
  if (post === null || post.id !== postId || !meetsCommunityInteractionPrerequisites(context, post)) {
    throw new CommunityError("NOT_FOUND");
  }
  return ownerId;
}
