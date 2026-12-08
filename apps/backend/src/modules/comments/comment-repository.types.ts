// COMMUNITY CONNECT V1.2 — TASK 8.6.2
import type { CommunityPostFacts } from "../community/community-access.policy.js";
import type { CommentSnapshot } from "./comment.types.js";

// Internal candidates only. Never serialize these directly or expose a scan cursor.
export interface CommentCandidateBatch {
  readonly rows: readonly CommentSnapshot[];
  readonly hasMoreCandidates: boolean;
}
export interface CommentPostSnapshot {
  readonly facts: CommunityPostFacts;
  readonly categoryActive: boolean;
}
