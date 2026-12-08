// COMMUNITY CONNECT V1.2 — TASK 8.3.2
// Internal profile types; values originate from server-side reads.
import type { CommunityAccountFacts } from "../community/community-access.policy.js";
import type { CommunityId, CommunityProfileVisibility } from "../community/community.types.js";

// Explicit projection of the current user_profiles model.
// No account credentials, contact details or raw media storage fields.
export interface UserProfileRow {
  readonly user_id: CommunityId;
  readonly full_name: string;
  readonly display_name: string | null;
  readonly bio: string | null;
  readonly avatar_id: CommunityId | null;
  readonly cover_id: CommunityId | null;
  readonly area_id: CommunityId | null;
  readonly profile_visibility: CommunityProfileVisibility;
  readonly created_at: Date;
  readonly updated_at: Date;
}

export interface UserProfileSnapshot {
  readonly account: CommunityAccountFacts;
  readonly profile: UserProfileRow;
}

// Normalized internal patch. Omitted keys are unchanged. Null clears only
// nullable columns. Validate with communityUpdateProfileSchema before use.
export interface UserProfilePatch {
  fullName?: string;
  displayName?: string | null;
  bio?: string | null;
  avatarMediaId?: CommunityId | null;
  coverMediaId?: CommunityId | null;
  areaId?: CommunityId | null;
  profileVisibility?: CommunityProfileVisibility;
}

// Explicit server authorization result, scoped to the current viewer and
// this exact profile snapshot. Null means do not disclose the reference.
// A non-null ID permits metadata disclosure only, not media byte delivery.
export interface UserProfileMediaProjection {
  readonly avatarMediaId: CommunityId | null;
  readonly coverMediaId: CommunityId | null;
}
