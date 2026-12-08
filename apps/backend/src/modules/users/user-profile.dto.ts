// COMMUNITY CONNECT V1.2 — TASK 8.3.2
// Explicit profile DTO mapping. Authorization is a service responsibility.
// Never pass HTTP body data or a raw ORM relation graph to these functions.
import type {
  CommunityOwnProfileDto,
  CommunityPublicProfileDto,
  CommunityUserSummaryDto,
} from "@community-connect/api-contracts";
import { COMMUNITY_VISIBILITY } from "../community/community.constants.js";
import {
  toCommunityIdDto,
  toNullableCommunityIdDto,
  toCommunityDateTimeDto,
} from "../community/community.dto.js";
import type { CommunityProfileFacts } from "../community/community-access.policy.js";
import type {
  UserProfileSnapshot,
  UserProfileRow,
  UserProfileMediaProjection,
} from "./user-profile.types.js";

// Safe default until profile-media eligibility and purpose are verified.
export const HIDDEN_PROFILE_MEDIA: UserProfileMediaProjection = Object.freeze({
  avatarMediaId: null,
  coverMediaId: null,
});

// Detect inconsistent repository data before any authorization decision.
export function toUserProfileFacts(snapshot: UserProfileSnapshot): CommunityProfileFacts {
  const { account, profile } = snapshot;
  if (account.id !== profile.user_id) {
    throw new Error("Inconsistent profile account projection.");
  }
  return {
    account,
    visibility: profile.profile_visibility,
    avatarMediaId: profile.avatar_id,
    coverMediaId: profile.cover_id,
  };
}

function mediaIdDto(authorizedId: bigint | null, linkedId: bigint | null): string | null {
  // Never expose the stored reference unless explicitly authorized.
  if (authorizedId === null) return null;
  if (authorizedId !== linkedId) throw new Error("Inconsistent authorized profile media reference.");
  return toCommunityIdDto(authorizedId);
}

// Caller must authorize viewing the source profile before invoking.
export function toCommunityUserSummaryDto(
  row: UserProfileRow,
  media: UserProfileMediaProjection = HIDDEN_PROFILE_MEDIA,
): CommunityUserSummaryDto {
  return {
    userId: toCommunityIdDto(row.user_id),
    displayName: row.display_name,
    avatarMediaId: mediaIdDto(media.avatarMediaId, row.avatar_id),
  };
}

// Do not include fullName, areaId, contact data or account security fields.
export function toCommunityPublicProfileDto(
  row: UserProfileRow,
  media: UserProfileMediaProjection = HIDDEN_PROFILE_MEDIA,
): CommunityPublicProfileDto {
  return {
    ...toCommunityUserSummaryDto(row, media),
    bio: row.bio,
    coverMediaId: mediaIdDto(media.coverMediaId, row.cover_id),
  };
}

// Caller must verify ownership and the required profile permission.
export function toCommunityOwnProfileDto(
  row: UserProfileRow,
  media: UserProfileMediaProjection = HIDDEN_PROFILE_MEDIA,
  contact: Pick<CommunityOwnProfileDto, "email" | "phone"> = { email: null, phone: null },
): CommunityOwnProfileDto {
  if (row.profile_visibility !== COMMUNITY_VISIBILITY.PUBLIC &&
      row.profile_visibility !== COMMUNITY_VISIBILITY.PRIVATE) {
    throw new Error("Invalid internal profile visibility.");
  }
  return {
    ...toCommunityPublicProfileDto(row, media),
    fullName: row.full_name,
    email: contact.email,
    phone: contact.phone,
    areaId: toNullableCommunityIdDto(row.area_id),
    profileVisibility: row.profile_visibility,
    createdAt: toCommunityDateTimeDto(row.created_at),
    updatedAt: toCommunityDateTimeDto(row.updated_at),
  };
}
