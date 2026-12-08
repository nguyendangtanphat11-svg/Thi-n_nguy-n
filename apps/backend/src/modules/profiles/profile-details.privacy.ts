// QA-PROFILE-003
// PROFILE.05 — allowlisted public projection. No owner-only metadata.
import { PROFILE_DETAIL_TEXT_LIMITS, PROFILE_DETAIL_LIST_FIELDS } from "./profile-details.types.js";
import type { ProfileDetailField, ProfileDetailTextField } from "./profile-details.types.js";

export interface PublicProfileDetails {
  userId: string;
  birthday?: string;
  fields: Partial<Record<ProfileDetailField, string | string[]>>;
}
const TEXT_FIELDS = Object.keys(PROFILE_DETAIL_TEXT_LIMITS) as ProfileDetailTextField[];
const URL_FIELDS = new Set<ProfileDetailField>(["website_url", "github_url", "facebook_url", "linkedin_url"]);
function safeText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && [...value].length <= max && !/[\u0000-\u001f\u007f]/u.test(value);
}
function safeLink(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}
/** INTERNAL: invoke only after server-side profile and viewer authorization. */
export function projectPublicProfileDetails(userId: bigint, input: unknown): PublicProfileDetails {
  const dto: PublicProfileDetails = { userId: userId.toString(), fields: {} };
  if (input === null || typeof input !== "object" || Array.isArray(input)) return dto;
  const row = input as Record<string, unknown>;
  if (row.user_id !== userId) return dto;

  if (
    row.birth_date_visibility === "PUBLIC" &&
    row.birth_date instanceof Date &&
    Number.isFinite(row.birth_date.getTime())
  ) {
    // Public response contains month/day only.
    dto.birthday =
      row.birth_date.toISOString().slice(5, 10);
  }
  for (const field of TEXT_FIELDS) {
    if (row[`${field}_visibility`] !== "PUBLIC") continue;
    const value = row[field];
    if (safeText(value, PROFILE_DETAIL_TEXT_LIMITS[field]) && (!URL_FIELDS.has(field) || safeLink(value))) dto.fields[field] = value;
  }
  for (const field of PROFILE_DETAIL_LIST_FIELDS) {
    if (row[`${field}_visibility`] !== "PUBLIC") continue;
    const value = row[field];
    if (Array.isArray(value) && value.length > 0 && value.length <= 20 && value.every(item => safeText(item, 80))) dto.fields[field] = [...value];
  }
  return dto;
}
