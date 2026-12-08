// QA-PROFILE-003
// PROFILE.03 — internal persistence contract, not an HTTP DTO.
export const PROFILE_DETAIL_TEXT_LIMITS = {
  nickname: 80, gender: 40, occupation: 120, workplace: 150,
  job_title: 120, university: 150, major: 120, high_school: 150,
  current_city: 120, hometown: 120, website_url: 500,
  github_url: 500, facebook_url: 500, linkedin_url: 500,
} as const;
export const PROFILE_DETAIL_LIST_FIELDS = ["languages", "interests", "community_interests"] as const;
export type ProfileDetailTextField = keyof typeof PROFILE_DETAIL_TEXT_LIMITS;
export type ProfileDetailListField = typeof PROFILE_DETAIL_LIST_FIELDS[number];
export type ProfileDetailField = ProfileDetailTextField | ProfileDetailListField;
export type ProfileDetailVisibility = "PUBLIC" | "PRIVATE";
export type ProfileDetailPatch = Partial<Record<ProfileDetailTextField, string | null>> &
  Partial<Record<ProfileDetailListField, readonly string[] | null>> &
  Partial<Record<`${ProfileDetailField}_visibility`, ProfileDetailVisibility>> & {
    birth_date?: Date | null;
    birth_date_visibility?: ProfileDetailVisibility;
  };
