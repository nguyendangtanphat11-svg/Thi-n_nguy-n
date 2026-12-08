// COMMUNITY CONNECT V1.2 — TASK 8.6.1
import type { CommunityAccountFacts, CommunityProfileFacts } from "../community/community-access.policy.js";
import type { CommunityId, CommunityPageQuery } from "../community/community.types.js";

export interface CommentCreateInput {
  readonly content: string;
  readonly parentId: CommunityId | null;
}

export interface CommentUpdateInput {
  readonly content: string;
}

export interface CommentListQuery extends CommunityPageQuery {
  readonly parentId: CommunityId | null;
}

export interface CommentRow {
  readonly id: CommunityId;
  readonly post_id: CommunityId;
  readonly author_id: CommunityId;
  readonly parent_id: CommunityId | null;
  readonly content: string;
  readonly status: string;
  readonly deleted_at: Date | null;
  readonly created_at: Date;
}

export interface CommentAuthorProjection {
  readonly profile: CommunityProfileFacts;
  readonly displayName: string | null;
}

// Trusted server-loaded facts only; never accept a snapshot from HTTP.
export interface CommentSnapshot {
  readonly comment: CommentRow;
  readonly authorAccount: CommunityAccountFacts;
  readonly authorProfile: CommentAuthorProjection | null;
}
