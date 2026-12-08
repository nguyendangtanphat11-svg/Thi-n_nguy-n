// COMMUNITY CONNECT V1.2 — TASK 8.4.8
import type { CommunityProfileFacts } from "../community/community-access.policy.js";
import type { MediaRepositoryCandidate } from "./media-repository.types.js";

export type ProfileMediaPurpose = "AVATAR" | "COVER";
export interface ProfileMediaPatch {
  readonly avatarMediaId?: bigint | null;
  readonly coverMediaId?: bigint | null;
}
export interface PreparedProfileMediaPatch {
  readonly ownerId: bigint;
  readonly original: CommunityProfileFacts;
  readonly patch: ProfileMediaPatch;
  readonly avatar: MediaRepositoryCandidate | null;
  readonly cover: MediaRepositoryCandidate | null;
}
