/** PROFILE.06 — authenticated extended profile information. */
export type ProfileDetailsTextFieldDto = 'nickname' | 'gender' | 'occupation' | 'workplace' | 'job_title' | 'university' | 'major' | 'high_school' | 'current_city' | 'hometown' | 'website_url' | 'github_url' | 'facebook_url' | 'linkedin_url';
export type ProfileDetailsListFieldDto = 'languages' | 'interests' | 'community_interests';
export type ProfileDetailsFieldDto = ProfileDetailsTextFieldDto | ProfileDetailsListFieldDto;
export type ProfileDetailsVisibilityDto = 'PUBLIC' | 'PRIVATE';
export type ProfileDetailsValueDto<K extends ProfileDetailsFieldDto> = K extends ProfileDetailsListFieldDto ? string[] : string;
export type ProfileDetailsPatchDto = Partial<Record<ProfileDetailsTextFieldDto, string | null>> & Partial<Record<ProfileDetailsListFieldDto, string[] | null>> & Partial<Record<`${ProfileDetailsFieldDto}_visibility`, ProfileDetailsVisibilityDto>> & { birth_date?: string | null };
export interface OwnProfileDetailsDto {
  userId: string;
  birthDate: string | null;
  fields: { [K in ProfileDetailsFieldDto]: { value: ProfileDetailsValueDto<K> | null; visibility: ProfileDetailsVisibilityDto } };
  updatedAt: string | null;
}
export interface PublicProfileDetailsDto {
  userId: string;
  fields: { [K in ProfileDetailsFieldDto]?: ProfileDetailsValueDto<K> };
}
