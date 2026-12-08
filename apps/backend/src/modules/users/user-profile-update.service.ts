// COMMUNITY CONNECT V1.2 — TASK 8.3.5 / 8.3.6
// Profile update service. Actor must originate from verified HTTP middleware.
import type { CommunityOwnProfileDto } from "@community-connect/api-contracts";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityUpdateProfileSchema } from "../community/community.validator.js";
import {
  assertOwnProfileUpdate,
  projectOwnProfile,
  requireProfileOperation,
  runProfileOperation,
} from "./user-profile-security.policy.js";
import { withUserProfileRead, withUserProfileWrite } from "./user-profile.repository.js";
import { toUserProfileFacts } from "./user-profile.dto.js";
import { prepareProfileMediaPatch } from "../media/profile-media.service.js";
import { prepareOwnerProfileMedia, recheckOwnerProfileMedia } from "../media/profile-media-projection.js";
import { loadUserProfileAccessContext } from "./user-profile.service.js";
import type { UserProfilePatch } from "./user-profile.types.js";

// Validate again at the service boundary, including direct internal calls.
// Do not copy unknown keys or coerce arbitrary values into IDs.
export function parseUserProfilePatch(input: unknown): UserProfilePatch {
  const data = communityUpdateProfileSchema.parse(input);
  const patch: UserProfilePatch = {};
  if (data.fullName !== undefined) patch.fullName = data.fullName;
  if (data.displayName !== undefined) patch.displayName = data.displayName;
  if (data.bio !== undefined) patch.bio = data.bio;
  if (data.areaId !== undefined) {
    patch.areaId = data.areaId === null ? null : BigInt(data.areaId);
  }
  if (data.profileVisibility !== undefined) patch.profileVisibility = data.profileVisibility;
  // IDs are only candidates here. Non-null attachments require the separate
  // storage preflight and transactional recheck. Omission differs from null.
  if (data.avatarMediaId !== undefined) patch.avatarMediaId = data.avatarMediaId === null ? null : BigInt(data.avatarMediaId);
  if (data.coverMediaId !== undefined) patch.coverMediaId = data.coverMediaId === null ? null : BigInt(data.coverMediaId);
  if (Object.keys(patch).length === 0) throw new CommunityError("INVALID_REQUEST_BODY");
  return patch;
}

// PATCH /me/profile. Owner ID always comes from verified authentication.
// Authorization, validation, update and safe DTO mapping remain in one
// Serializable transaction. Audit and error translation happen outside it.
export async function updateOwnUserProfile(
  actor: CommunityActor,
  input: unknown,
): Promise<CommunityOwnProfileDto> {
  return runProfileOperation(actor, async () => {
    // Initial read authorizes the owner before any storage checks.
    const initial = await withUserProfileRead(async repo => {
      const context = await loadUserProfileAccessContext(repo, actor);
      const userId = requireProfileOperation(context, "OWN_UPDATE");
      const patch = parseUserProfilePatch(input);
      const snapshot = await repo.findProfile(userId);
      if (snapshot === null) throw new CommunityError("NOT_FOUND");
      assertOwnProfileUpdate(context, snapshot, userId);
      return { patch, profile: toUserProfileFacts(snapshot) };
    });
    const { patch, profile } = initial;
    const attaches = typeof patch.avatarMediaId === "bigint" || typeof patch.coverMediaId === "bigint";
    // B01: prepareProfileMediaPatch checks MEDIA_UPLOAD_ENABLED for new links.
    // Existing null-only unlink behavior and ordinary profile edits are preserved.
    const prepared = attaches ? await prepareProfileMediaPatch(actor, {
      ...(patch.avatarMediaId === undefined ? {} : { avatarMediaId: patch.avatarMediaId === null ? null : patch.avatarMediaId.toString() }),
      ...(patch.coverMediaId === undefined ? {} : { coverMediaId: patch.coverMediaId === null ? null : patch.coverMediaId.toString() }),
    }) : undefined;
    const previous = await prepareOwnerProfileMedia(actor, profile, {
      avatar: patch.avatarMediaId !== undefined, cover: patch.coverMediaId !== undefined,
    });
    const verified = {
      avatar: patch.avatarMediaId === undefined ? previous.avatar : prepared?.avatar ?? null,
      cover: patch.coverMediaId === undefined ? previous.cover : prepared?.cover ?? null,
    };
    // The full PATCH, reauthorization, relation checks and DTO mapping are atomic.
    return withUserProfileWrite(actor, async (repo, freshActor) => {
      const context = await loadUserProfileAccessContext(repo, freshActor);
      const userId = requireProfileOperation(context, "OWN_UPDATE");
      const current = await repo.findProfile(userId);
      if (current === null) throw new CommunityError("NOT_FOUND");
      assertOwnProfileUpdate(context, current, userId);
      const updated = await repo.updateProfile(userId, patch,
        prepared === undefined ? undefined : { actor: freshActor, prepared });
      assertOwnProfileUpdate(context, updated, userId);
      const media = await recheckOwnerProfileMedia(repo.media, context, toUserProfileFacts(updated), verified);
      // Never report success with a newly attached ID that failed final projection.
      if ((typeof patch.avatarMediaId === "bigint" && media.avatarMediaId !== patch.avatarMediaId) ||
          (typeof patch.coverMediaId === "bigint" && media.coverMediaId !== patch.coverMediaId)) {
        throw new CommunityError("MEDIA_UNAVAILABLE");
      }
      // Only an explicit PUBLIC selection publishes verified linked images. Ordinary
      // name/bio edits alone do not publish old uploads. PRIVATE/unlink revokes the
      // scoped member route without deleting or changing unrelated media records.
      if (patch.profileVisibility === "PUBLIC") await repo.publishLinkedProfileImages(userId, verified);
      return projectOwnProfile(context, updated, userId, media, await repo.findOwnContact(userId));
    });
  });
}
