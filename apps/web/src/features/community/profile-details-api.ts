// QA-PROFILE-003
import type { OwnProfileDetailsDto, PublicProfileDetailsDto, ProfileDetailsPatchDto, ProfileDetailsFieldDto } from '@community-connect/api-contracts';
import { isId, request } from './workspace-api';
import { createInvalidResponseError } from '../../services/api-error';

const TEXT = { nickname:80, gender:40, occupation:120, workplace:150, job_title:120, university:150, major:120, high_school:150, current_city:120, hometown:120, website_url:500, github_url:500, facebook_url:500, linkedin_url:500 } as const;
const LIST = ['languages','interests','community_interests'] as const;
const FIELDS = [...Object.keys(TEXT), ...LIST] as ProfileDetailsFieldDto[];
const URLS = new Set(['website_url','github_url','facebook_url','linkedin_url']);
const allowed = new Set<string>(FIELDS);
function record(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v); }
function exact(v: Record<string, unknown>, keys: readonly string[]): boolean { return Object.keys(v).length === keys.length && keys.every(k=>Object.hasOwn(v,k)); }
function text(v:unknown,max:number):v is string { return typeof v==='string' && v.trim().length>0 && [...v].length<=max && !/[\u0000-\u001f\u007f]/u.test(v); }
function link(v:string):boolean { try { const u=new URL(v); return u.protocol==='https:' && !!u.hostname && !u.username && !u.password; } catch {return false;} }
function validValue(k:ProfileDetailsFieldDto,v:unknown):boolean {
  if ((LIST as readonly string[]).includes(k)) return Array.isArray(v) && v.length>0 && v.length<=20 && v.every(x=>text(x,80));
  return text(v,TEXT[k as keyof typeof TEXT]) && (!URLS.has(k)||link(v));
}
function iso(v:unknown):boolean { if(typeof v!=='string')return false; const d=new Date(v);return Number.isFinite(d.getTime())&&d.toISOString()===v; }
function date(v:unknown):boolean { if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/u.test(v))return false;const d=new Date(`${v}T00:00:00.000Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v; }
function invalid():never {throw createInvalidResponseError();}
export function decodeOwnProfileDetails(value:unknown, expectedUserId:string):OwnProfileDetailsDto {
  if(!record(value)||!exact(value,['userId','birthDate','birthDateVisibility','fields','updatedAt'])||!isId(value.userId)||value.userId!==expectedUserId||!(value.birthDate===null||date(value.birthDate))||!(value.updatedAt===null||iso(value.updatedAt))||!record(value.fields)||!exact(value.fields,FIELDS))return invalid();
  for(const k of FIELDS){const f=value.fields[k];if(!record(f)||!exact(f,['value','visibility'])||(f.visibility!=='PUBLIC'&&f.visibility!=='PRIVATE')||!(f.value===null||validValue(k,f.value))||(f.value===null&&f.visibility!=='PRIVATE'))return invalid();}
  if (
    value.birthDateVisibility !== 'PUBLIC' &&
    value.birthDateVisibility !== 'PRIVATE'
  ) return invalid();

  if (
    value.birthDate === null &&
    value.birthDateVisibility !== 'PRIVATE'
  ) return invalid();

  return value as unknown as OwnProfileDetailsDto;
}
export function decodePublicProfileDetails(value:unknown,expectedUserId:string):PublicProfileDetailsDto {
  if(!record(value)||!(exact(value,['userId','fields'])||exact(value,['userId','fields','birthday']))||!isId(value.userId)||value.userId!==expectedUserId||!record(value.fields))return invalid();
  for(const [k,v] of Object.entries(value.fields)){if(!allowed.has(k)||!validValue(k as ProfileDetailsFieldDto,v))return invalid();}
  if (
    Object.hasOwn(value,'birthday') &&
    getPublicBirthday(value) === null
  ) return invalid();

  return value as unknown as PublicProfileDetailsDto;
}
function identity(scope:string,id:string):void {if(!scope||!isId(id))invalid();}
export async function getOwnProfileDetails(scope:string,userId:string,signal?:AbortSignal):Promise<OwnProfileDetailsDto>{
  identity(scope,userId);return decodeOwnProfileDetails(await request('/me/profile/details',scope,'GET',undefined,signal),userId);
}
export async function updateOwnProfileDetails(scope:string,userId:string,patch:ProfileDetailsPatchDto,signal?:AbortSignal):Promise<OwnProfileDetailsDto>{
  identity(scope,userId);return decodeOwnProfileDetails(await request('/me/profile/details',scope,'PATCH',patch,signal),userId);
}
export async function getPublicProfileDetails(scope:string,userId:string,signal?:AbortSignal):Promise<PublicProfileDetailsDto>{
  identity(scope,userId);return decodePublicProfileDetails(await request(`/users/${userId}/profile/details`,scope,'GET',undefined,signal),userId);
}


export function getBirthdayVisibility(
  value:unknown
):'PUBLIC'|'PRIVATE' {

  return record(value) &&
    value.birthDateVisibility === 'PUBLIC'
    ? 'PUBLIC' : 'PRIVATE';

}

export function getPublicBirthday(
  value:unknown
):string|null {

  if(!record(value) ||
     typeof value.birthday !== 'string' ||
     !/^\d{2}-\d{2}$/.test(value.birthday)) {
    return null;
  }

  return date('2000-'+value.birthday)
    ? value.birthday : null;

}
