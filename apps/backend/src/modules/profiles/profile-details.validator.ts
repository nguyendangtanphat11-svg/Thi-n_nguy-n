// QA-PROFILE-003
// PROFILE.04 — validate the internal patch contract before entering a transaction.
import { CommunityError } from "../../errors/community.error.js";
import { PROFILE_DETAIL_TEXT_LIMITS, PROFILE_DETAIL_LIST_FIELDS } from "./profile-details.types.js";
import type { ProfileDetailPatch, ProfileDetailTextField, ProfileDetailField } from "./profile-details.types.js";

const TEXT_FIELDS = Object.keys(PROFILE_DETAIL_TEXT_LIMITS) as ProfileDetailTextField[];
const FIELDS: readonly ProfileDetailField[] = [...TEXT_FIELDS, ...PROFILE_DETAIL_LIST_FIELDS];
const ALLOWED = new Set<string>(["birth_date", "birth_date_visibility", ...FIELDS, ...FIELDS.map(f => `${f}_visibility`)]);
const URL_FIELDS = new Set<string>(["website_url", "github_url", "facebook_url", "linkedin_url"]);
function invalid(): never { throw new CommunityError("INVALID_REQUEST_BODY"); }
function cleanText(value: unknown, max: number): string | null {
  if (value === null) return null;
  if (typeof value !== "string") return invalid();
  const text = value.trim();
  if (!text || [...text].length > max || /[\u0000-\u001f\u007f]/u.test(text)) return invalid();
  return text;
}
function cleanLink(value: string): string {
  // Only hyperlinks, never fetch a user-provided URL from the backend.
  let url: URL;
  try { url = new URL(value); } catch { return invalid(); }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return invalid();
  if ([...url.href].length > 500) return invalid();
  return url.href;
}
function cleanDate(value: unknown): Date | null {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value) || value < "1000-01-01") return invalid();
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value || value > new Date().toISOString().slice(0, 10)) return invalid();
  return date;
}
export function parseProfileDetailsPatch(input: unknown): ProfileDetailPatch {
  if (input === null || typeof input !== "object" || Array.isArray(input)) return invalid();
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) return invalid();
  const body = input as Record<string, unknown>;
  const keys = Object.keys(body);
  if (!keys.length || keys.some(key => !ALLOWED.has(key) || body[key] === undefined)) return invalid();
  const patch: ProfileDetailPatch = {};
  for (const field of TEXT_FIELDS) {
    if (!Object.hasOwn(body, field)) continue;
    const value = cleanText(body[field], PROFILE_DETAIL_TEXT_LIMITS[field]);
    patch[field] = value !== null && URL_FIELDS.has(field) ? cleanLink(value) : value;
  }
  for (const field of PROFILE_DETAIL_LIST_FIELDS) {
    if (!Object.hasOwn(body, field)) continue;
    const raw = body[field];
    if (raw === null) { patch[field] = null; continue; }
    if (!Array.isArray(raw) || raw.length > 20) return invalid();
    const list: string[] = [];
    for (const item of raw) {
      const text = cleanText(item, 80);
      if (text === null) return invalid();
      if (!list.includes(text)) list.push(text);
    }
    patch[field] = list.length ? list : null;
  }
  for (const field of FIELDS) {
    const key = `${field}_visibility` as const;
    if (!Object.hasOwn(body, key)) continue;
    const value = body[key];
    if (value !== "PUBLIC" && value !== "PRIVATE") return invalid();
    patch[key] = value;
  }
  if (Object.hasOwn(body, "birth_date")) patch.birth_date = cleanDate(body.birth_date);
  if (Object.hasOwn(body, "birth_date_visibility")) {
    const visibility = body.birth_date_visibility;

    if (visibility !== "PUBLIC" &&
        visibility !== "PRIVATE") return invalid();

    patch.birth_date_visibility = visibility;
  }

  return patch;
}
