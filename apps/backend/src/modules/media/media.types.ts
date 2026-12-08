// COMMUNITY CONNECT V1.2 — TASK 8.4.2
// Internal metadata projections. No persistence, upload or authorization here.
import type { CommunityMediaPurposeDto, CommunityVisibilityDto } from "@community-connect/api-contracts";

export type CommunityMediaPurpose = CommunityMediaPurposeDto;
export type CommunityMediaVisibility = CommunityVisibilityDto;

// Minimal, already-authorized database projection for public/linked metadata.
export interface MediaProjection {
  readonly id: bigint;
  readonly mime_type: string;
  readonly file_size: bigint;
}

// Owner metadata is a separate projection; authorization must precede mapping.
export interface OwnMediaProjection extends MediaProjection {
  readonly original_name: string;
  readonly visibility: CommunityMediaVisibility;
  readonly status: string;
  readonly created_at: Date;
}
