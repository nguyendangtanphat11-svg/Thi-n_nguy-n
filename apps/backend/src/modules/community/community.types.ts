// ==================================================
// COMMUNITY CONNECT V1.2
// TASK 8.2.2 - COMMUNITY TYPES
// ==================================================

import type { SessionPrincipal } from "../auth/session.repository.js";
import type {
  COMMUNITY_VISIBILITY,
  COMMUNITY_DEFAULT_STATUS,
} from "./community.constants.js";

// Internal identifiers remain bigint. External DTO identifiers are strings.
// Type aliases alone do not validate input or serialize bigint values.
export type CommunityId = bigint;
export type CommunityApiId = string;

export type CommunityVisibility =
  (typeof COMMUNITY_VISIBILITY)[keyof typeof COMMUNITY_VISIBILITY];

export type CommunityProfileVisibility = CommunityVisibility;
export type CommunityMediaVisibility = CommunityVisibility;

// Initial status only; the complete moderation lifecycle is not defined here.
export type CommunityInitialStatus =
  (typeof COMMUNITY_DEFAULT_STATUS)[keyof typeof COMMUNITY_DEFAULT_STATUS];

// Construct this context only from server-verified authentication state.
// Never construct an authenticated context from a client-supplied user ID.
export type CommunityActor =
  | Readonly<{ kind: "GUEST" }>
  | Readonly<{
      kind: "AUTHENTICATED";
      principal: SessionPrincipal;
    }>;

// Normalized pagination input after request validation.
// Cursor format and database ordering will be defined by the paginator.
export interface CommunityPageQuery {
  readonly limit: number;
  readonly cursor: string | null;
}

// Internal pagination result. Map each item to a safe DTO before responding.
export interface CommunityPage<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}
