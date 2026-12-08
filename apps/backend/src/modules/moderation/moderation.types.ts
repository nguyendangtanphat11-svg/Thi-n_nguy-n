// COMMUNITY CONNECT V1.2 — B03.3
import type {
  MODERATION_STATUS,
  MODERATION_TARGET,
  MODERATION_DECISION,
} from "./moderation.constants.js";

export type ModerationStatus =
  (typeof MODERATION_STATUS)[keyof typeof MODERATION_STATUS];

export type ModerationTargetKind =
  (typeof MODERATION_TARGET)[keyof typeof MODERATION_TARGET];

export type ModerationDecision =
  (typeof MODERATION_DECISION)[keyof typeof MODERATION_DECISION];

// Internal facts must originate from a trusted database snapshot.
// They are not an authenticated principal or a permission grant.
export interface ModerationStateFacts {
  readonly kind: ModerationTargetKind;
  readonly status: string;
  readonly deletedAt: Date | null;
}
