// COMMUNITY CONNECT V1.2 — TASK 8.4.4
// Internal only. Never serialize a candidate or storage reference to HTTP.
import type { CommunityMediaFacts } from "../community/community-access.policy.js";
import type { CommunityMediaPurpose, OwnMediaProjection } from "./media.types.js";
import type { COMMUNITY_LOCAL_STORAGE_PROVIDER } from "./media-storage-key.js";

export interface CommunityStorageReference {
  readonly provider: typeof COMMUNITY_LOCAL_STORAGE_PROVIDER;
  readonly key: string;
}

export interface MediaRepositoryCandidate {
  readonly metadata: OwnMediaProjection;
  readonly facts: CommunityMediaFacts;
  readonly storage: CommunityStorageReference;
  // Namespace-derived candidate, not independently proven provenance.
  readonly purpose: CommunityMediaPurpose;
}

export interface MediaProfileLinkCandidate {
  readonly media: MediaRepositoryCandidate;
  readonly profileUserId: bigint;
  readonly purpose: "AVATAR" | "COVER";
}

export interface MediaPostLinkCandidate {
  readonly media: MediaRepositoryCandidate;
  readonly postId: bigint;
  readonly sortOrder: number;
}

// Must be constructed by a future trusted Storage Service, after exclusive
// persistence of the canonical bytes. Not an HTTP DTO or a proof by itself.
export interface PersistedCommunityUpload extends CommunityStorageReference {
  readonly purpose: CommunityMediaPurpose;
  readonly originalName: string;
  readonly mimeType: string;
  readonly fileSize: bigint;
}
