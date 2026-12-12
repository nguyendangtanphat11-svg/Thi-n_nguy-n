import {parseContribution} from './campaign-contribution';
import { request, isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
import { ORGANIZATION_STATUSES, ORGANIZATION_REMOVAL_ACTIONS, CAMPAIGN_STATUSES, MEMBER_STATUSES } from './organization-api.types';
import type { Page, PageFilter, CampaignFilter, OrganizationProfile, OrganizationRemovalAction, CampaignProfile, CampaignCategory, OrganizationSummary, OrganizationDashboard, Counts } from './organization-api.types';

function fail():never { throw createInvalidResponseError(); }
function rec(v:unknown):Record<string,unknown> { if(!v || typeof v!=='object'||Array.isArray(v))return fail();return v as Record<string,unknown>; }
function id(v:unknown):string { return isId(v)?v:fail(); }
function text(v:unknown):string { return typeof v==='string'?v:fail(); }
function nullableText(v:unknown):string|null {return v===null?null:text(v);}
function nullableId(v:unknown):string|null {return v===null?null:id(v);}
function date(v:unknown):string {const s=text(v);if(!Number.isFinite(Date.parse(s)))return fail();return s;}
function choice<K extends string>(v:unknown,values:readonly K[]):K {return values.find(x=>x===v)??fail();}
function count(v:unknown):number {return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:fail();}
function scope(s:string):string {return typeof s==='string'&&s.trim().length>0?s:fail();}
function limit(f:PageFilter,max=50):number {const n=f.limit??20;return Number.isInteger(n)&&n>=1&&n<=max?n:fail();}
function query(f:PageFilter,key:'cursor'|'beforeId'):URLSearchParams {const p=new URLSearchParams({limit:String(limit(f))});if(f.cursor!=null)p.set(key,id(f.cursor));return p;}
function page<T extends {id:string}>(v:unknown,f:PageFilter,project:(x:unknown)=>T):Page<T>{
 const r=rec(v);if(!Array.isArray(r.items)||r.items.length>limit(f))return fail();
 const items=r.items.map(project);const next=r.nextCursor===null?null:id(r.nextCursor);let prev=f.cursor??null;
 for(const x of items){if(prev!==null&&BigInt(x.id)>=BigInt(id(prev)))return fail();prev=x.id;}
 if(next!==null&&(items.length===0||next!==prev))return fail();
 if(r.hasMore!==undefined&&r.hasMore!==(next!==null))return fail();
 return {items,nextCursor:next};
}
function org(v:unknown):OrganizationProfile {const r=rec(v);return {id:id(r.id),name:text(r.name),description:nullableText(r.description),areaId:nullableId(r.areaId),status:choice(r.status,ORGANIZATION_STATUSES),createdAt:date(r.createdAt),updatedAt:date(r.updatedAt),removalAction:r.removalAction==null?null:choice(r.removalAction,ORGANIZATION_REMOVAL_ACTIONS)};}
function campaign(v:unknown,orgId:string):CampaignProfile {const r=rec(v);if(id(r.organizationId)!==orgId)return fail();const startsAt=date(r.startsAt),endsAt=date(r.endsAt);if(Date.parse(endsAt)<=Date.parse(startsAt))return fail();return {contribution:parseContribution(r.contribution,id(r.id)),id:id(r.id),organizationId:orgId,categoryId:id(r.categoryId),areaId:nullableId(r.areaId),title:text(r.title),description:text(r.description),goal:nullableText(r.goal),startsAt,endsAt,status:choice(r.status,CAMPAIGN_STATUSES),createdAt:date(r.createdAt),updatedAt:date(r.updatedAt)};}
function counts<K extends string>(v:unknown,keys:readonly K[]):Counts<K>{const r=rec(v),b=rec(r.byStatus);const byStatus=Object.fromEntries(keys.map(k=>[k,count(b[k])])) as Record<K,number>;const total=count(r.total),unknown=count(r.unknown);if(Object.keys(b).length!==keys.length||Object.values<number>(byStatus).reduce((a,n)=>a+n,unknown)!==total)return fail();return {total,unknown,byStatus};}
function summary(v:unknown,orgId:string):OrganizationSummary{const r=rec(v);if(id(r.organizationId)!==orgId)return fail();return {organizationId:orgId,members:counts(r.members,MEMBER_STATUSES),campaigns:counts(r.campaigns,CAMPAIGN_STATUSES)};}
function dashboard(v:unknown,orgId:string):OrganizationDashboard{const r=rec(v),s=summary(v,orgId),p=rec(r.progress),o=rec(r.operational);const progress={updateCount:count(p.updateCount),reportCount:count(p.reportCount)};if(o.available===false){if(o.volunteers!==null||o.resources!==null)return fail();return {...s,progress,operational:{available:false,volunteers:null,resources:null}};}if(o.available!==true)return fail();const t=rec(o.volunteers),res=rec(o.resources);const organizationTasks=count(t.organizationTasks),campaignTasks=count(t.campaignTasks),totalTasks=count(t.totalTasks);if(organizationTasks+campaignTasks!==totalTasks||res.attribution!=='ORGANIZATION_ONLY')return fail();return {...s,progress,operational:{available:true,volunteers:{organizationTasks,campaignTasks,totalTasks},resources:{recordCount:count(res.recordCount),attribution:'ORGANIZATION_ONLY'}}};}
const base=(orgId:string)=>`/me/organizations/${id(orgId)}`;
const get=(s:string,path:string,signal?:AbortSignal)=>request(path,scope(s),'GET',undefined,signal);
export const organizationApi={
 async mine(s:string,f:PageFilter={},signal?:AbortSignal){return page(await get(s,`/me/organizations?${query(f,'cursor')}`,signal),f,org);},
 async campaignOrganizations(s:string,f:PageFilter={},signal?:AbortSignal){return page(await get(s,`/me/campaign-organizations?${query(f,'cursor')}`,signal),f,org);},
 async campaignOrganizationDetail(s:string,orgId:string,signal?:AbortSignal){
  const raw=rec(await get(s,`/me/campaign-organizations/${id(orgId)}`,signal));
  const profile=org(raw);
  if(profile.id!==orgId||typeof raw.canDraft!=='boolean')return fail();
  return {...profile,canDraft:raw.canDraft};
 },
 async detail(s:string,orgId:string,signal?:AbortSignal){const v=org(await get(s,base(orgId),signal));if(v.id!==orgId)return fail();return v;},
 async remove(s:string,profile:OrganizationProfile,action:OrganizationRemovalAction,signal:AbortSignal){
  if(profile.removalAction!==action)return fail();
  const path=base(profile.id);
  const body={expectedUpdatedAt:profile.updatedAt};
  const raw=action==='DELETE_DRAFT'
    ?await request(`${path}/delete-draft`,scope(s),'POST',body,signal)
    :action==='ARCHIVE_UNUSED'
      ?await request(`${path}/archive-unused`,scope(s),'POST',body,signal)
      :await request(`${path}/close-pending`,scope(s),'POST',{...body,action},signal);
  const result=rec(raw);
  if(result.organizationId!==profile.id||(action==='DELETE_DRAFT'?result.deleted!==true:result.status!=='ARCHIVED'))return fail();
 },
 async campaignCategories(s:string,signal?:AbortSignal):Promise<CampaignCategory[]>{const r=rec(await get(s,'/me/campaign-categories',signal));if(!Array.isArray(r.items)||r.items.length>100)return fail();const rows=r.items.map(v=>{const x=rec(v);return {id:id(x.id),name:text(x.name),description:nullableText(x.description)};});if(new Set(rows.map(x=>x.id)).size!==rows.length)return fail();return rows;},
 async campaigns(s:string,orgId:string,f:CampaignFilter={},signal?:AbortSignal){const q=query(f,'beforeId');if(f.categoryId!==undefined)q.set('categoryId',id(f.categoryId));if(f.q!==undefined){const term=f.q.trim();if(term.length>100)return fail();if(term)q.set('q',term);}const result=page(await get(s,`${base(orgId)}/campaigns?${q}`,signal),f,v=>campaign(v,orgId));if(f.categoryId&&result.items.some(v=>v.categoryId!==f.categoryId))return fail();return result;},
 async campaignDetail(s:string,orgId:string,campaignId:string,signal?:AbortSignal){const v=campaign(await get(s,`${base(orgId)}/campaigns/${id(campaignId)}`,signal),orgId);if(v.id!==campaignId)return fail();return v;},
 async summary(s:string,orgId:string,signal?:AbortSignal){return summary(await get(s,`${base(orgId)}/coordination/summary`,signal),orgId);},
 async dashboard(s:string,orgId:string,signal?:AbortSignal){return dashboard(await get(s,`${base(orgId)}/coordination/dashboard`,signal),orgId);},
};
