// QA-PROFILE-003
// PROFILE.03 — INTERNAL ONLY. The service must authorize every read and write.
// For writes use a Serializable transaction and revalidate/lock the actor's
// session using requireCommunityActionSession before invoking these primitives.
import { Prisma } from "../../generated/prisma/client.js";
import { PROFILE_DETAIL_TEXT_LIMITS, PROFILE_DETAIL_LIST_FIELDS } from "./profile-details.types.js";
import type { ProfileDetailPatch, ProfileDetailTextField } from "./profile-details.types.js";

type ProfileDetailsDb = Pick<Prisma.TransactionClient, "user_profiles" | "user_profile_details">;
const TEXT_FIELDS = Object.keys(PROFILE_DETAIL_TEXT_LIMITS) as ProfileDetailTextField[];
const FIELDS = [...TEXT_FIELDS, ...PROFILE_DETAIL_LIST_FIELDS] as const;
const ALLOWED = new Set<string>(["birth_date", "birth_date_visibility", ...FIELDS, ...FIELDS.map(f => `${f}_visibility`)]);
const SELECT = {
  user_id: true, birth_date: true, birth_date_visibility: true,
  nickname: true, nickname_visibility: true,
  gender: true, gender_visibility: true,
  occupation: true, occupation_visibility: true,
  workplace: true, workplace_visibility: true,
  job_title: true, job_title_visibility: true,
  university: true, university_visibility: true,
  major: true, major_visibility: true,
  high_school: true, high_school_visibility: true,
  current_city: true, current_city_visibility: true,
  hometown: true, hometown_visibility: true,
  languages: true, languages_visibility: true,
  interests: true, interests_visibility: true,
  community_interests: true, community_interests_visibility: true,
  website_url: true, website_url_visibility: true,
  github_url: true, github_url_visibility: true,
  facebook_url: true, facebook_url_visibility: true,
  linkedin_url: true, linkedin_url_visibility: true,
  created_at: true, updated_at: true,
} as const satisfies Prisma.user_profile_detailsSelect;
export type ProfileDetailsRow = Prisma.user_profile_detailsGetPayload<{ select: typeof SELECT }>;
type WriteData = Omit<Prisma.user_profile_detailsUncheckedCreateInput, "user_id" | "created_at" | "updated_at">;

function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < 1n || id > 18446744073709551615n) throw new Error("Invalid profile ID");
}
function prepareWrite(patch: ProfileDetailPatch): WriteData {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new Error("Invalid profile details patch");
  for (const key of Object.keys(patch)) if (!ALLOWED.has(key)) throw new Error("Unknown profile details field");
  const data: WriteData = {};
  for (const field of TEXT_FIELDS) {
    const value = patch[field];
    if (value !== undefined) {
      if (value !== null && (typeof value !== "string" || !value.trim() || [...value].length > PROFILE_DETAIL_TEXT_LIMITS[field])) throw new Error("Invalid profile details text");
      data[field] = value;
    }
  }
  for (const field of PROFILE_DETAIL_LIST_FIELDS) {
    const value = patch[field];
    if (value !== undefined) {
      if (value !== null && (!Array.isArray(value) || value.length > 20 || value.some(item => typeof item !== "string" || !item.trim() || [...item].length > 80))) throw new Error("Invalid profile details list");
      data[field] = value === null || value.length === 0 ? Prisma.DbNull : [...value];
    }
  }
  for (const field of FIELDS) {
    const key = `${field}_visibility` as const;
    const visibility = patch[key];
    if (visibility !== undefined && visibility !== "PUBLIC" && visibility !== "PRIVATE") throw new Error("Invalid profile details visibility");
    const value = patch[field];
    if (value === null || (Array.isArray(value) && value.length === 0)) data[key] = "PRIVATE";
    else if (visibility !== undefined) data[key] = visibility;
  }
  if (patch.birth_date !== undefined) {
    if (patch.birth_date !== null && (!(patch.birth_date instanceof Date) || !Number.isFinite(patch.birth_date.getTime()) || patch.birth_date.getTime() > Date.now())) throw new Error("Invalid profile birth date");
    data.birth_date = patch.birth_date;
  }
  if (patch.birth_date === null) {
    data.birth_date_visibility = "PRIVATE";
  } else if (patch.birth_date_visibility !== undefined) {

    if (patch.birth_date_visibility !== "PUBLIC" &&
        patch.birth_date_visibility !== "PRIVATE") {
      throw new Error("Invalid birthday visibility");
    }

    data.birth_date_visibility =
      patch.birth_date_visibility;
  }

  return data;
}

/** Never return this raw row as a public response or log its contents. */
export function createProfileDetailsRepository(db: ProfileDetailsDb) {
  return Object.freeze({
    async findInternal(userId: bigint): Promise<ProfileDetailsRow | null> {
      assertId(userId);
      return db.user_profile_details.findUnique({ where: { user_id: userId }, select: SELECT });
    },
    /** Owner ID MUST come from the revalidated server session, not the body. */
    async saveForOwner(ownerId: bigint, patch: ProfileDetailPatch): Promise<ProfileDetailsRow | null> {
      assertId(ownerId);
      const data = prepareWrite(patch);
      const parent = await db.user_profiles.findUnique({ where: { user_id: ownerId }, select: { user_id: true } });
      if (parent === null) return null;
      const existing = await db.user_profile_details.findUnique({ where: { user_id: ownerId }, select: SELECT });
      if (Object.keys(data).length === 0) return existing;
      if (existing === null) {
        return db.user_profile_details.create({ data: { ...data, user_id: ownerId }, select: SELECT });
      }
      return db.user_profile_details.update({ where: { user_id: ownerId }, data, select: SELECT });
    },
  });
}
