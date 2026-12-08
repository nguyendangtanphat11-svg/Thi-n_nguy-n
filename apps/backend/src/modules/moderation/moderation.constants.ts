// COMMUNITY CONNECT V1.2 — B03.3
// Approved D03 business vocabulary. These values do not enable public access.
export const MODERATION_STATUS = Object.freeze({
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  HIDDEN: "HIDDEN",
} as const);

export const MODERATION_TARGET = Object.freeze({
  POST: "POST",
  COMMENT: "COMMENT",
  MEDIA: "MEDIA",
} as const);

export const MODERATION_DECISION = Object.freeze({
  APPROVE: "APPROVE",
  REJECT: "REJECT",
  HIDE: "HIDE",
} as const);
