// COMMUNITY CONNECT V1.2 — TASK 8.5.2
// Domain types only: no request-controlled ownership, status, or organization.
import type { CommunityAccountFacts, CommunityProfileFacts } from "../community/community-access.policy.js";
import type { CommunityId, CommunityPageQuery } from "../community/community.types.js";
import type { PostCategoryRow } from "./post-category.types.js";

export interface PostCreateInput {
  readonly categoryId: CommunityId;
  readonly title: string;
  readonly content: string;
  readonly areaId?: CommunityId | null;
  readonly mediaIds?: readonly CommunityId[];
}

// Omission preserves a value; null clears area; [] requests unlinking media.
export type PostUpdateInput = Partial<PostCreateInput>;

export interface PostListQuery extends CommunityPageQuery {
  readonly categoryId?: CommunityId;
  readonly areaId?: CommunityId;
}

export interface PostRow {
  readonly id: CommunityId;
  readonly author_id: CommunityId;
  readonly organization_id: CommunityId | null;
  readonly shared_post_id: CommunityId | null;
  readonly category_id: CommunityId;
  readonly title: string;
  readonly content: string;
  readonly area_id: CommunityId | null;
  readonly status: string;
  readonly deleted_at: Date | null;
  readonly created_at: Date;
  readonly updated_at: Date;
}

// Only server-loaded facts, never constructed from the HTTP body.
export interface PostAuthorProjection {
  readonly profile: CommunityProfileFacts;
  readonly displayName: string | null;
}

export interface PostSnapshot {
  readonly post: PostRow;
  readonly authorAccount: CommunityAccountFacts;
  readonly category: PostCategoryRow;
  readonly authorProfile: PostAuthorProjection | null;
}
