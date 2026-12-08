import type { OwnProfileDetailsDto, ProfileDetailsFieldDto, ProfileDetailsPatchDto, ProfileDetailsVisibilityDto } from '@community-connect/api-contracts';

export const PRIVACY_FIELDS = ['nickname','gender','occupation','workplace','job_title','university','major','high_school','current_city','hometown','languages','interests','community_interests','website_url','github_url','facebook_url','linkedin_url'] as const satisfies readonly ProfileDetailsFieldDto[];
export type PrivacyDraft = Partial<Record<ProfileDetailsFieldDto,ProfileDetailsVisibilityDto>>;
export function hasProfileValue(value:unknown): value is string|string[] {
  return typeof value==='string' ? value.trim().length>0 : Array.isArray(value)&&value.length>0&&value.every(v=>typeof v==='string'&&v.trim().length>0);
}
export function createPrivacyPatch(data:OwnProfileDetailsDto,draft:PrivacyDraft):ProfileDetailsPatchDto {
  const patch:ProfileDetailsPatchDto={};
  for(const field of PRIVACY_FIELDS){
    const stored=data.fields[field]; const next=draft[field];
    if(!stored||!hasProfileValue(stored.value)||(next!=='PUBLIC'&&next!=='PRIVATE')||next===stored.visibility)continue;
    patch[`${field}_visibility`]=next;
  }
  return patch;
}
/** Local preview of saved extended details, not a substitute for server authorization. */
export function publicPreview(data:OwnProfileDetailsDto,profilePrivate:boolean):Partial<Record<ProfileDetailsFieldDto,string|string[]>> {
  const fields:Partial<Record<ProfileDetailsFieldDto,string|string[]>>={};
  if(profilePrivate)return fields;
  for(const field of PRIVACY_FIELDS){
    const stored=data.fields[field];
    if(stored?.visibility==='PUBLIC'&&hasProfileValue(stored.value))fields[field]=Array.isArray(stored.value)?[...stored.value]:stored.value;
  }
  return fields;
}
