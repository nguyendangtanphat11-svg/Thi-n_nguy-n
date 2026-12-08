// ==================================================
// COMMUNITY CONNECT V1.2
// TASK 8.2.2 - COMMUNITY CONSTANTS
// ==================================================

// Match the existing MySQL BIGINT UNSIGNED identifier range.
// Zero is not a valid resource identifier in the application.
export const COMMUNITY_ID_LIMITS = Object.freeze({
  MIN: 1n,
  MAX: 18_446_744_073_709_551_615n,
  MAX_DIGITS: 20,
} as const);

// Application-level pagination defaults, not database constraints.
export const COMMUNITY_PAGINATION = Object.freeze({
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  MIN_LIMIT: 1,
} as const);

// Column limits confirmed during Task 8.1.
export const COMMUNITY_FIELD_LIMITS = Object.freeze({
  POST_TITLE_MAX_LENGTH: 200,
  PROFILE_FULL_NAME_MAX_LENGTH: 150,
  PROFILE_DISPLAY_NAME_MAX_LENGTH: 100,
} as const);

// Existing database defaults. These are NOT exhaustive status lists.
// No public/moderated status is assumed or authorized here.
export const COMMUNITY_DEFAULT_STATUS = Object.freeze({
  POST: "PENDING",
  COMMENT: "PENDING",
  MEDIA: "PENDING",
  REPORT: "PENDING",
} as const);

// Existing visibility values on user_profiles and media_files.
// Do not apply these values to posts: posts has no visibility column.
export const COMMUNITY_VISIBILITY = Object.freeze({
  PUBLIC: "PUBLIC",
  PRIVATE: "PRIVATE",
} as const);

export const COMMUNITY_DEFAULT_VISIBILITY = Object.freeze({
  PROFILE: COMMUNITY_VISIBILITY.PRIVATE,
  MEDIA: COMMUNITY_VISIBILITY.PRIVATE,
} as const);
