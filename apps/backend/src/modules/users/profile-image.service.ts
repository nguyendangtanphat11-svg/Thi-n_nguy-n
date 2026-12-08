import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { getOwnUserProfile } from "./user-profile.service.js";
import { verifyScopedCommunityMediaCandidate } from "../media/media-access.service.js";
import { readVerifiedCommunityBytes } from "../media/media-storage.service.js";
import { sameMediaStorageSnapshot, sameMediaAccessSnapshot } from "../media/media-access.policy.js";
import { withMediaAuthorizedRead, type MediaReadRepository } from "../media/media.repository.js";
import { canReadCommunityProfile, getCommunityViewerId } from "../community/community-access.policy.js";
import { isPublishedProfileImage } from "./profile-image-publication.policy.js";
import { communityIdSchema } from "../community/community.validator.js";

export async function readOwnProfileImage(actor: CommunityActor, slot: string) {
  if (slot !== "avatar" && slot !== "cover") throw new CommunityError("NOT_FOUND");
  const profile = await getOwnUserProfile(actor);
  const mediaId = slot === "avatar" ? profile.avatarMediaId : profile.coverMediaId;
  if (!mediaId) throw new CommunityError("NOT_FOUND");
  const scope = { kind: "PROFILE" as const, profileUserId: BigInt(profile.userId),
    purpose: slot === "avatar" ? "AVATAR" as const : "COVER" as const };
  const first = await verifyScopedCommunityMediaCandidate(actor, BigInt(mediaId), scope);
  if (!["image/jpeg", "image/png"].includes(first.metadata.mime_type)) throw new CommunityError("NOT_FOUND");
  const bytes = await readVerifiedCommunityBytes(first);
  const current = await getOwnUserProfile(actor);
  if ((slot === "avatar" ? current.avatarMediaId : current.coverMediaId) !== mediaId) throw new CommunityError("NOT_FOUND");
  const last = await verifyScopedCommunityMediaCandidate(actor, BigInt(mediaId), scope);
  if (!sameMediaStorageSnapshot(first, last)) throw new CommunityError("MEDIA_UNAVAILABLE");
  return { mimeType: first.metadata.mime_type, imageBase64: bytes.toString("base64") };
}

// Authenticated member delivery, separate from the owner-only metadata boundary.
// Do not infer publication from profile visibility alone: both media publication
// and profile visibility must permit access. No media ID is accepted from HTTP.
export async function readMemberProfileImage(actor: CommunityActor, userId: string, slot: string) {
  const parsed = communityIdSchema.safeParse(userId);
  if (!parsed.success || (slot !== "avatar" && slot !== "cover") || actor.kind !== "AUTHENTICATED") {
    throw new CommunityError("NOT_FOUND");
  }
  if (actor.principal.user.id === parsed.data) return readOwnProfileImage(actor, slot);
  const targetId = BigInt(parsed.data);
  const purpose = slot === "avatar" ? "AVATAR" as const : "COVER" as const;
  const load = async (repo: MediaReadRepository, freshActor: CommunityActor) => {
    if (freshActor.kind !== "AUTHENTICATED") throw new CommunityError("NOT_FOUND");
    const viewer = BigInt(freshActor.principal.user.id);
    const profile = await repo.findProfileFacts(targetId);
    if (!profile || profile.account.id !== targetId || profile.visibility !== "PUBLIC" || viewer === targetId) throw new CommunityError("NOT_FOUND");
    const context = { actor: freshActor, viewerAccount: await repo.findAccount(viewer),
      blockChecks: [await repo.findBlockFacts(viewer, targetId)] };
    if (getCommunityViewerId(context) !== viewer || !canReadCommunityProfile(context, profile)) throw new CommunityError("NOT_FOUND");
    const mediaId = purpose === "AVATAR" ? profile.avatarMediaId : profile.coverMediaId;
    if (mediaId === null || (purpose === "AVATAR" ? profile.coverMediaId : profile.avatarMediaId) === mediaId) throw new CommunityError("NOT_FOUND");
    const link = await repo.findProfileLinkedCandidate(mediaId, targetId, purpose);
    if (!link || link.profileUserId !== targetId || link.purpose !== purpose) throw new CommunityError("NOT_FOUND");
    const media = link.media;
    // This narrow release is independent of the intentionally closed generic media policy.
    if (!isPublishedProfileImage(profile, media, purpose)) throw new CommunityError("NOT_FOUND");
    return media;
  };
  const first = await withMediaAuthorizedRead(actor, load);
  const bytes = await readVerifiedCommunityBytes(first);
  const last = await withMediaAuthorizedRead(actor, load);
  if (!sameMediaAccessSnapshot(first, last)) throw new CommunityError("NOT_FOUND");
  return { mimeType: last.metadata.mime_type, imageBase64: bytes.toString("base64") };
}
