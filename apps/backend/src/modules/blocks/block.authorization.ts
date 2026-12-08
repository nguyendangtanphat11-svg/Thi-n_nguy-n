// COMMUNITY CONNECT V1.2 — D07.7
import { PERMISSIONS } from "../../constants/permissions.js";
import { CommunityError } from "../../errors/community.error.js";
import { canBlockCommunityUser, canUnblockCommunityUser, requireCommunityViewer } from "../community/community-access.policy.js";
import type { CommunityAccountFacts, CommunityAccessContext } from "../community/community-access.policy.js";
import { requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import type { CommunityActor } from "../community/community.types.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";

export function requireBlockAction(actor: CommunityActor, targetId: bigint): bigint {
  const { principal, userId } = requireCommunityActionIdentity(actor);
  if (!principal.permissions.includes(PERMISSIONS.USER_BLOCK)) throw new CommunityError("FORBIDDEN");
  if (typeof targetId !== "bigint" || targetId < COMMUNITY_ID_LIMITS.MIN || targetId > COMMUNITY_ID_LIMITS.MAX || targetId === userId) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
  return userId;
}

export function authorizeBlock(context: CommunityAccessContext, target: CommunityAccountFacts | null, targetId: bigint): bigint {
  const ownerId = requireBlockAction(context.actor, targetId);
  if (requireCommunityViewer(context) !== ownerId) throw new CommunityError("FORBIDDEN");
  // Never require target profile visibility or absence of a reverse block.
  if (target === null || target.id !== targetId || !canBlockCommunityUser(context, target)) {
    throw new CommunityError("NOT_FOUND");
  }
  return ownerId;
}

export function authorizeUnblock(context: CommunityAccessContext, targetId: bigint): bigint {
  const ownerId = requireBlockAction(context.actor, targetId);
  if (requireCommunityViewer(context) !== ownerId ||
      !canUnblockCommunityUser(context, { blockerId: ownerId, blockedId: targetId })) {
    throw new CommunityError("FORBIDDEN");
  }
  return ownerId;
}
