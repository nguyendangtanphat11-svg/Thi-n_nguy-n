// COMMUNITY CONNECT V1.2 — TASK 8.4.8
// Owner-only metadata projection. Filesystem checks happen outside transactions;
// the exact verified DB/storage snapshot is rechecked in the final transaction.
import { CommunityError } from "../../errors/community.error.js";
import { getCommunityViewerId } from "../community/community-access.policy.js";
import type { CommunityAccessContext, CommunityProfileFacts } from "../community/community-access.policy.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema } from "../community/community.validator.js";
import { verifyScopedCommunityMediaCandidate } from "./media-access.service.js";
import { requireScopedMediaMetadataAccess, sameMediaStorageSnapshot } from "./media-access.policy.js";
import type { MediaReadRepository } from "./media.repository.js";
import type { MediaRepositoryCandidate } from "./media-repository.types.js";
import type { ProfileMediaPurpose } from "./profile-media.types.js";

export interface OwnerProfileMediaProjection {
  readonly avatarMediaId: bigint | null;
  readonly coverMediaId: bigint | null;
}
export interface VerifiedOwnerProfileMedia {
  readonly avatar: MediaRepositoryCandidate | null;
  readonly cover: MediaRepositoryCandidate | null;
}
const hidden: OwnerProfileMediaProjection = Object.freeze({ avatarMediaId: null, coverMediaId: null });

async function verifySlot(actor: CommunityActor, ownerId: bigint, mediaId: bigint | null,
  purpose: ProfileMediaPurpose): Promise<MediaRepositoryCandidate | null> {
  if (mediaId === null) return null;
  try {
    return await verifyScopedCommunityMediaCandidate(actor, mediaId,
      { kind: "PROFILE", profileUserId: ownerId, purpose });
  } catch (error) {
    if (error instanceof CommunityError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

// Call only after profile read authorization, outside any database transaction.
// Skip slots being replaced/unlinked; these will use new verified candidates.
export async function prepareOwnerProfileMedia(actor: CommunityActor, profile: CommunityProfileFacts,
  skip: Readonly<{ avatar?: boolean; cover?: boolean }> = {}): Promise<VerifiedOwnerProfileMedia> {
  if (actor.kind !== "AUTHENTICATED") return { avatar: null, cover: null };
  const id = communityIdSchema.safeParse(actor.principal.user.id);
  if (!id.success || BigInt(id.data) !== profile.account.id) return { avatar: null, cover: null };
  const ownerId = profile.account.id;
  const avatar = skip.avatar ? null : await verifySlot(actor, ownerId, profile.avatarMediaId, "AVATAR");
  const cover = skip.cover ? null : await verifySlot(actor, ownerId, profile.coverMediaId, "COVER");
  return Object.freeze({ avatar, cover });
}

async function recheckSlot(repo: MediaReadRepository, context: CommunityAccessContext,
  profile: CommunityProfileFacts, purpose: ProfileMediaPurpose,
  verified: MediaRepositoryCandidate | null): Promise<bigint | null> {
  const id = purpose === "AVATAR" ? profile.avatarMediaId : profile.coverMediaId;
  if (id === null || verified === null || verified.facts.id !== id || verified.purpose !== purpose) return null;
  const linked = await repo.findProfileLinkedCandidate(id, profile.account.id, purpose);
  if (linked === null || !sameMediaStorageSnapshot(verified, linked.media)) return null;
  try {
    requireScopedMediaMetadataAccess({ context, candidate: linked.media, scope: { kind: "PROFILE", profile } });
    return id;
  } catch (error) {
    if (error instanceof CommunityError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

// Inside the final transaction, after obtaining fresh profile and viewer facts.
// No storage read, no nested transaction, and no public/guest projection.
export async function recheckOwnerProfileMedia(repo: MediaReadRepository, context: CommunityAccessContext,
  profile: CommunityProfileFacts, verified: VerifiedOwnerProfileMedia): Promise<OwnerProfileMediaProjection> {
  if (getCommunityViewerId(context) !== profile.account.id) return hidden;
  const avatarMediaId = await recheckSlot(repo, context, profile, "AVATAR", verified.avatar);
  const coverMediaId = await recheckSlot(repo, context, profile, "COVER", verified.cover);
  return Object.freeze({ avatarMediaId, coverMediaId });
}
