import {
  parseContribution,
  sameContribution,
  type ContributionInput
} from './campaign-contribution';

import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import type {CampaignProfile,OrganizationProfile} from './organization-api.types';
import type {VerificationHistory} from './organization-verification-read.api';
export type CampaignDraft={title:string;description:string;goal:string;categoryId:string;areaId:string;startsAt:string;endsAt:string};
const statuses=['PENDING','APPROVED','REJECTED','REVOKED','EXPIRED'] as const;
export type CampaignVerification={id:string;campaignId:string;status:typeof statuses[number];createdAt:string;reviewedAt:string|null;expiresAt:string|null;reason:string|null};
export type CampaignHistory={items:CampaignVerification[];hasMore:boolean;nextCursor:string|null};
const fail=():never=>{throw createInvalidResponseError();};
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function iso(v:unknown):string{if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)return fail();return v;}
function nullableDate(v:unknown){return v===null?null:iso(v);}
function base(scope:string,org:string,campaign?:string){if(!scope.trim()||!isId(org)||(campaign!==undefined&&!isId(campaign)))return fail();return `/me/organizations/${org}/campaigns${campaign===undefined?'':'/'+campaign}`;}
export function validCampaignDraftWindow(startsAt:string,endsAt:string,now=Date.now()):boolean{
 const start=Date.parse(startsAt),end=Date.parse(endsAt);
 return [start,end,now].every(Number.isFinite)&&start>=now&&end>start;
}
export function draftPayload(x:CampaignDraft,area:string,now=Date.now()):CampaignDraft{
 const title=x.title.trim(),description=x.description.trim(),goal=x.goal.trim();
 if(!title||title.length>200||!description||description.length>4000||goal.length>4000||!isId(x.categoryId)||!isId(area)||x.areaId!==area)throw Error('Thông tin chiến dịch hoặc địa bàn không hợp lệ.');
 const startsAt=iso(x.startsAt),endsAt=iso(x.endsAt);if(!validCampaignDraftWindow(startsAt,endsAt,now))throw Error('Thời gian chiến dịch không hợp lệ.');
 return {title,description,goal,categoryId:x.categoryId,areaId:area,startsAt,endsAt};
}
export function localDateInput(isoValue:string):string{const d=new Date(iso(isoValue));const p=(n:number,l=2)=>String(n).padStart(l,'0');return `${p(d.getFullYear(),4)}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(),3)}`;}
export function localDateIso(value:string):string{if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?$/.test(value))throw Error('Ngày giờ không hợp lệ.');const d=new Date(value);if(!Number.isFinite(d.getTime()))throw Error('Ngày giờ không hợp lệ.');const normalized=value.length===16?value+':00.000':value.length===19?value+'.000':value.padEnd(23,'0');if(localDateInput(d.toISOString())!==normalized)throw Error('Ngày giờ không hợp lệ.');return d.toISOString();}
export function canDraft(org:OrganizationProfile,h:VerificationHistory|null,now=Date.now()):boolean{
 const v=h?.items[0];return org.status==='APPROVED'&&isId(org.areaId)&&!!v&&v.organizationId===org.id&&v.status==='APPROVED'&&v.reviewedAt!==null&&Number.isFinite(Date.parse(v.reviewedAt))&&Date.parse(v.reviewedAt)<=now&&(v.expiresAt===null||(Number.isFinite(Date.parse(v.expiresAt))&&Date.parse(v.expiresAt)>now));
}
export function canEdit(c:CampaignProfile,h:CampaignHistory|null,org:OrganizationProfile,eligible:boolean){return eligible&&c.organizationId===org.id&&c.areaId===org.areaId&&c.status==='PENDING'&&h!==null&&!h.hasMore&&h.items.length===0;}
function parseSaved(v:unknown,org:string,x:CampaignDraft,id?:string,prior?:string):CampaignProfile{const r=rec(v);const updatedAt=iso(r.updatedAt),createdAt=iso(r.createdAt);if(!isId(r.id)||(id!==undefined&&r.id!==id)||r.organizationId!==org||r.status!=='PENDING'||r.title!==x.title||r.description!==x.description||r.goal!==x.goal||r.categoryId!==x.categoryId||r.areaId!==x.areaId||r.startsAt!==x.startsAt||r.endsAt!==x.endsAt||(prior!==undefined&&Date.parse(updatedAt)<=Date.parse(prior)))return fail();return {...x,id:r.id,organizationId:org,status:'PENDING',createdAt,updatedAt,contribution:parseContribution(r.contribution,r.id)};}
export async function createCampaign(
  scope:string,
  org:OrganizationProfile,
  x:CampaignDraft&{contribution?:ContributionInput},
  signal?:AbortSignal
){

  const path=base(scope,org.id);

  if(
    org.status!=='APPROVED'||
    !isId(org.areaId)||
    !x.contribution
  )return fail();

  const body=draftPayload(x,org.areaId);

  const saved=parseSaved(

    await request(
      path,
      scope,
      'POST',
      {
        ...body,
        contribution:x.contribution
      },
      signal
    ),

    org.id,

    body

  );

  if(!sameContribution(
    saved.contribution??null,
    x.contribution
  ))return fail();

  return saved;

}
export async function editCampaign(scope:string,org:OrganizationProfile,c:CampaignProfile,x:CampaignDraft,signal?:AbortSignal){const path=base(scope,org.id,c.id);if(org.status!=='APPROVED'||!isId(org.areaId)||c.organizationId!==org.id||c.status!=='PENDING'||c.areaId!==org.areaId)return fail();const draft=draftPayload(x,org.areaId),expectedUpdatedAt=iso(c.updatedAt);return parseSaved(await request(path,scope,'PATCH',{draft,expectedUpdatedAt},signal),org.id,draft,c.id,expectedUpdatedAt);}
function verification(v:unknown,campaignId:string):CampaignVerification{const r=rec(v),status=statuses.find(s=>s===r.status);if(!isId(r.id)||r.campaignId!==campaignId||!status||(r.reason!==null&&!['INSUFFICIENT_EVIDENCE','INCONSISTENT_INFORMATION','OUT_OF_SCOPE'].some(x=>x===r.reason)))return fail();return {id:r.id,campaignId,status,createdAt:iso(r.createdAt),reviewedAt:nullableDate(r.reviewedAt),expiresAt:nullableDate(r.expiresAt),reason:r.reason as string|null};}
export async function campaignHistory(scope:string,org:string,id:string,signal?:AbortSignal):Promise<CampaignHistory>{const r=rec(await request(base(scope,org,id)+'/verifications?limit=1',scope,'GET',undefined,signal));if(!Array.isArray(r.items)||r.items.length>1||typeof r.hasMore!=='boolean')return fail();const items=r.items.map(v=>verification(v,id));if(r.nextCursor!==(r.hasMore?items[0]?.id:null)||(r.hasMore&&!items.length))return fail();return {items,hasMore:r.hasMore,nextCursor:r.nextCursor as string|null};}
export async function submitCampaign(scope:string,org:OrganizationProfile,c:CampaignProfile,signal?:AbortSignal){const path=base(scope,org.id,c.id);if(org.status!=='APPROVED'||!isId(org.areaId)||c.organizationId!==org.id||c.areaId!==org.areaId||c.status!=='PENDING'||Date.parse(c.startsAt)<Date.now())return fail();const version=iso(c.updatedAt);const r=rec(await request(path+'/verifications',scope,'POST',{expectedUpdatedAt:version},signal)),v=verification(r.verification,c.id),next=iso(r.expectedUpdatedAt);if(v.status!=='PENDING'||v.reviewedAt!==null||v.expiresAt!==null||v.reason!==null||Date.parse(next)<=Date.parse(version))return fail();return {verification:v,expectedUpdatedAt:next};}
