// COMMUNITY CONNECT V1.2 — TASK 8.5.5
// Server-only snapshots; not HTTP DTOs or durable authorization grants.
import type { MediaRepositoryCandidate, MediaPostLinkCandidate } from "../media/media-repository.types.js";

export interface PostMediaLinkRow {
  readonly media_id: bigint;
  readonly sort_order: number;
}
export interface PreparedPostMedia {
  readonly ownerId: bigint;
  readonly candidates: readonly MediaRepositoryCandidate[];
}
// The service must establish storage provenance outside the transaction and
// recheck the exact candidate and resource scope in the final transaction.
export type VerifiedPostMediaLinks = readonly MediaPostLinkCandidate[];

// Internal preflight snapshot: compare previous ordered links in final tx.
export interface PreparedPostMediaUpdate {
  readonly previousLinks: readonly PostMediaLinkRow[];
  readonly finalMedia: PreparedPostMedia;
}
