// PROFILE.05 — member-facing read service. No route is mounted in this task.
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import { canReadCommunityProfile, getCommunityViewerId, requireCommunityResourceAccess } from "../community/community-access.policy.js";
import { requireCommunityActionIdentity, requireCommunityActionSession } from "../community/community-action-session.repository.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { createProfileDetailsRepository } from "./profile-details.repository.js";
import { projectPublicProfileDetails } from "./profile-details.privacy.js";
import type { PublicProfileDetails } from "./profile-details.privacy.js";

function requireEnabled(): void {
  if (process.env.PROFILE_DETAILS_ENABLED !== "true") throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}
/** Public means visible to eligible signed-in members for extended details.
 * Owner-only data is exclusively served by getOwnProfileDetails.
 * The HTTP route must derive actor from verified middleware, never input.
 */
// PROD-03.2B-readPublicProfileDetails
export async function readPublicProfileDetails(actor: CommunityActor, targetId: bigint): Promise<PublicProfileDetails> {
  requireEnabled();
  const identity = requireCommunityActionIdentity(actor);
  if (typeof targetId !== "bigint" || targetId < 1n || targetId > 18446744073709551615n) throw new CommunityError("NOT_FOUND");
  try {
    return await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      const { userId } = requireCommunityActionIdentity(fresh);
      if (userId !== identity.userId) throw new CommunityError("FORBIDDEN");
      const viewer = await tx.users.findUnique({ where: { id: userId }, select: { id: true, status: true, deleted_at: true } });
      const profile = await tx.user_profiles.findUnique({ where: { user_id: targetId }, select: {
        user_id: true, profile_visibility: true, avatar_id: true, cover_id: true,
        users: { select: { id: true, status: true, deleted_at: true } },
      } });
      const edge = userId === targetId ? null : await tx.user_blocks.findFirst({ where: { OR: [
        { blocker_id: userId, blocked_id: targetId }, { blocker_id: targetId, blocked_id: userId },
      ] }, select: { id: true } });
      const context: CommunityAccessContext = {
        actor: fresh, viewerAccount: viewer ? { id: viewer.id, status: viewer.status, deletedAt: viewer.deleted_at } : null,
        blockChecks: [{ viewerId: userId, targetId, blockedInEitherDirection: edge !== null }],
      };
      if (getCommunityViewerId(context) !== userId) throw new CommunityError("FORBIDDEN");
      if (!profile || profile.user_id !== targetId || profile.users.id !== targetId) throw new CommunityError("NOT_FOUND");
      // The public projection never bypasses overall PRIVATE, even for owner.
      requireCommunityResourceAccess(profile.profile_visibility === "PUBLIC" && canReadCommunityProfile(context, {
        account: { id: profile.users.id, status: profile.users.status, deletedAt: profile.users.deleted_at },
        visibility: profile.profile_visibility, avatarMediaId: profile.avatar_id, coverMediaId: profile.cover_id,
      }));
      const row = await createProfileDetailsRepository(tx).findInternal(targetId);
      requireEnabled();
      requireCommunityActionIdentity(fresh);
      return projectPublicProfileDetails(targetId, row);
    }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable" });
  } catch (error: unknown) { throw mapPostDatabaseError(error); }
}
