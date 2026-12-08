// FE04.11B — narrow, profile-specific publication. No generic media access grant.
import type { CommunityProfileFacts } from "../community/community-access.policy.js";
import type { MediaRepositoryCandidate } from "../media/media-repository.types.js";

export type ProfileImagePurpose = "AVATAR" | "COVER";

function validLink(profile: CommunityProfileFacts, media: MediaRepositoryCandidate, purpose: ProfileImagePurpose): boolean {
  const id = purpose === "AVATAR" ? profile.avatarMediaId : profile.coverMediaId;
  const other = purpose === "AVATAR" ? profile.coverMediaId : profile.avatarMediaId;
  return profile.account.status === "ACTIVE" && profile.account.deletedAt === null &&
    id !== null && id !== other && media.purpose === purpose &&
    media.facts.id === id && media.metadata.id === id &&
    media.facts.uploader.id === profile.account.id && media.facts.uploader.status === "ACTIVE" &&
    media.facts.uploader.deletedAt === null && media.facts.deletedAt === null &&
    media.metadata.status === media.facts.status && media.metadata.visibility === media.facts.visibility &&
    (media.metadata.mime_type === "image/jpeg" || media.metadata.mime_type === "image/png");
}

// Caller independently checks current session, PROFILE_READ and both block directions.
// The repository independently checks exclusive linkage, purpose namespace and all other usages.
export function isPublishedProfileImage(profile: CommunityProfileFacts, media: MediaRepositoryCandidate, purpose: ProfileImagePurpose): boolean {
  return profile.visibility === "PUBLIC" && validLink(profile, media, purpose) &&
    media.facts.status === "APPROVED" && media.facts.visibility === "PUBLIC";
}

// Only for an explicit owner PATCH selecting PUBLIC. Never reapprove hidden/rejected media.
// Previously approved PRIVATE images can be explicitly published too.
export function needsProfileImagePublication(profile: CommunityProfileFacts, media: MediaRepositoryCandidate, purpose: ProfileImagePurpose): boolean {
  return profile.visibility === "PUBLIC" && validLink(profile, media, purpose) &&
    media.facts.visibility === "PRIVATE" && (media.facts.status === "PENDING" || media.facts.status === "APPROVED");
}
