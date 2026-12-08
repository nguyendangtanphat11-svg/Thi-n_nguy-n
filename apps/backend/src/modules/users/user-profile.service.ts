// COMMUNITY CONNECT V1.2 — TASK 8.3.4 / 8.3.6
// Read-only profile service. Actors originate from verified middleware.
import type {
  CommunityOwnProfileDto,
  CommunityPublicProfileDto,
} from "@community-connect/api-contracts";
import { AuthError } from "../../errors/auth.error.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import { getCommunityViewerId } from "../community/community-access.policy.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema } from "../community/community.validator.js";
import {
  requireProfileOperation,
  projectOwnProfile,
  projectPublicProfile,
  runProfileOperation,
} from "./user-profile-security.policy.js";
import { withUserProfileRead } from "./user-profile.repository.js";
import type { UserProfileReadRepository } from "./user-profile.repository.js";
import type { UserProfileSnapshot } from "./user-profile.types.js";
import { toUserProfileFacts } from "./user-profile.dto.js";
import { prepareOwnerProfileMedia, recheckOwnerProfileMedia } from "../media/profile-media-projection.js";

function invalidSession(): AuthError {
  return new AuthError("INVALID_ACCESS_TOKEN", 401,
    "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
}

// Session identifiers are server data, not request validation errors.
function principalId(actor: CommunityActor): bigint | null {
  if (actor.kind === "GUEST") return null;
  if (actor.kind !== "AUTHENTICATED") throw invalidSession();
  const result = communityIdSchema.safeParse(actor.principal.user.id);
  if (!result.success) throw invalidSession();
  return BigInt(result.data);
}

// Reusable by the update service, but only inside its own transaction.
// Refresh account facts and check both block directions for the exact target.
export async function loadUserProfileAccessContext(
  repo: UserProfileReadRepository,
  actor: CommunityActor,
  targetId?: bigint,
): Promise<CommunityAccessContext> {
  const viewerId = principalId(actor);
  const viewerAccount = viewerId === null ? null : await repo.findAccount(viewerId);
  const base: CommunityAccessContext = { actor, viewerAccount, blockChecks: [] };
  const verifiedId = getCommunityViewerId(base);
  if (verifiedId === null || targetId === undefined || verifiedId === targetId) {
    return base;
  }
  const block = await repo.findBlockFacts(verifiedId, targetId);
  return { ...base, blockChecks: [block] };
}

async function requireProfile(
  repo: UserProfileReadRepository,
  userId: bigint,
): Promise<UserProfileSnapshot> {
  const snapshot = await repo.findProfile(userId);
  if (snapshot === null) {
    throw new CommunityError("NOT_FOUND");
  }
  return snapshot;
}

// GET /me/profile. Only the current principal may receive the owner DTO.
export async function getOwnUserProfile(
  actor: CommunityActor,
): Promise<CommunityOwnProfileDto> {
  return runProfileOperation(actor, async () => {
    const initial = await withUserProfileRead(async repo => {
      const context = await loadUserProfileAccessContext(repo, actor);
      const userId = requireProfileOperation(context, "OWN_READ");
      const snapshot = await requireProfile(repo, userId);
      projectOwnProfile(context, snapshot, userId); // authorize before storage I/O
      return toUserProfileFacts(snapshot);
    });
    const verified = await prepareOwnerProfileMedia(actor, initial);
    return withUserProfileRead(async repo => {
      const context = await loadUserProfileAccessContext(repo, actor);
      const userId = requireProfileOperation(context, "OWN_READ");
      const snapshot = await requireProfile(repo, userId);
      projectOwnProfile(context, snapshot, userId);
      const media = await recheckOwnerProfileMedia(repo.media, context, toUserProfileFacts(snapshot), verified);
      return projectOwnProfile(context, snapshot, userId, media, await repo.findOwnContact(userId));
    });
  });
}

// GET /users/:userId. Always use the limited projection, even for the owner.
// Private/deleted/inactive/blocked profiles are concealed from unauthorized viewers.
export async function getPublicUserProfile(
  actor: CommunityActor,
  userId: bigint,
): Promise<CommunityPublicProfileDto> {
  if (typeof userId !== "bigint" || userId < COMMUNITY_ID_LIMITS.MIN ||
      userId > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("NOT_FOUND");
  }
  return runProfileOperation(actor, () => withUserProfileRead(async repo => {
    const context = await loadUserProfileAccessContext(repo, actor, userId);
    // Missing read permission is concealed even if the target does not exist.
    requireProfileOperation(context, "PUBLIC_READ");
    const snapshot = await requireProfile(repo, userId);
    return projectPublicProfile(context, snapshot, userId);
  }));
}
