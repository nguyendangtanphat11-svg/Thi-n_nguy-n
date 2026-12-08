import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import {CAMPAIGN_STATUSES} from './organization-api.types';
import type {CampaignStatus,Page} from './organization-api.types';
export const MILESTONES=['PLANNING','WORK_IN_PROGRESS','MILESTONE_REACHED','WORK_FINISHED'] as const;
export const OUTCOMES=['GOAL_MET','PARTIALLY_MET','GOAL_NOT_MET','NOT_ASSESSED'] as const;
export const REGISTRATION_STATUSES=['PENDING','APPROVED','REJECTED','CANCELLED','REMOVED'] as const;
export const milestoneLabels:Record<typeof MILESTONES[number],string>={PLANNING:'Lập kế hoạch',WORK_IN_PROGRESS:'Đang triển khai',MILESTONE_REACHED:'Đạt cột mốc',WORK_FINISHED:'Hoàn tất công việc'};
export const outcomeLabels:Record<typeof OUTCOMES[number],string>={GOAL_MET:'Đạt mục tiêu',PARTIALLY_MET:'Đạt một phần',GOAL_NOT_MET:'Chưa đạt mục tiêu',NOT_ASSESSED:'Chưa đánh giá'};
export const registrationLabels:Record<typeof REGISTRATION_STATUSES[number],string>={PENDING:'Chờ duyệt',APPROVED:'Được duyệt',REJECTED:'Từ chối',CANCELLED:'Đã hủy',REMOVED:'Bị loại bỏ'};
export type Kind='UPDATE'|'REPORT';
export type Entry={version:1;kind:'UPDATE';milestone:typeof MILESTONES[number]}|{version:1;kind:'REPORT';outcome:typeof OUTCOMES[number]};
export interface ProgressRecord {id:string;campaignId:string;kind:Kind;createdAt:string;entry:Entry|null;contentAvailable:boolean}
export interface ProgressFilter {beforeId?:string|null;limit?:number}
export interface ProgressStatistics {organizationId:string;campaignId:string;campaignStatus:CampaignStatus;registrations:{total:number;unknown:number;byStatus:Record<typeof REGISTRATION_STATUSES[number],number>};updates:{total:number;unavailable:number;byMilestone:Record<typeof MILESTONES[number],number>;latest:ProgressRecord|null};reports:{total:number;unavailable:number;byOutcome:Record<typeof OUTCOMES[number],number>;latest:ProgressRecord|null;assessmentSource:'SELF_REPORTED'}}
function fail():never{throw createInvalidResponseError();}
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function id(v:unknown):string{return isId(v)?v:fail();}
function choice<K extends string>(v:unknown,keys:readonly K[]):K{return keys.find(k=>k===v)??fail();}
function date(v:unknown):string{return typeof v==='string'&&Number.isFinite(Date.parse(v))?v:fail();}
function count(v:unknown,max=Number.MAX_SAFE_INTEGER):number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max?v:fail();}
function record(v:unknown,campaignId:string,kind:Kind,expectedId?:string):ProgressRecord{
 const r=rec(v),i=id(r.id);if(id(r.campaignId)!==campaignId||r.kind!==kind||(expectedId!==undefined&&i!==expectedId))return fail();
 let entry:Entry|null=null;if(r.entry!==null){const e=rec(r.entry);if(e.version!==1||e.kind!==kind)return fail();entry=kind==='UPDATE'?{version:1,kind,milestone:choice(e.milestone,MILESTONES)}:{version:1,kind,outcome:choice(e.outcome,OUTCOMES)};}
 if(r.contentAvailable!==(entry!==null))return fail();return {id:i,campaignId,kind,createdAt:date(r.createdAt),entry,contentAvailable:entry!==null};
}
function limit(f:ProgressFilter){const n=f.limit??20;return Number.isInteger(n)&&n>=1&&n<=50?n:fail();}
function query(f:ProgressFilter){const q=new URLSearchParams({limit:String(limit(f))});if(f.beforeId!=null)q.set('beforeId',id(f.beforeId));return q;}
function page(v:unknown,campaignId:string,kind:Kind,f:ProgressFilter):Page<ProgressRecord>{const r=rec(v),n=limit(f);if(!Array.isArray(r.items)||r.items.length>n||typeof r.hasMore!=='boolean')return fail();const items=r.items.map(x=>record(x,campaignId,kind));let prev=f.beforeId??null;for(const x of items){if(prev!==null&&BigInt(x.id)>=BigInt(id(prev)))return fail();prev=x.id;}const next=r.nextCursor===null?null:id(r.nextCursor);if(r.hasMore!==(next!==null)||(next!==null&&(items.length!==n||next!==prev)))return fail();return {items,nextCursor:next};}
function counts<K extends string>(v:unknown,keys:readonly K[],total:number,unavailable:number):Record<K,number>{const r=rec(v);if(Object.keys(r).length!==keys.length)return fail();const pairs=keys.map(k=>[k,count(r[k],total)] as const);if(pairs.reduce((n,p)=>n+BigInt(p[1]),BigInt(unavailable))!==BigInt(total))return fail();return Object.fromEntries(pairs) as Record<K,number>;}
function stats(v:unknown,orgId:string,campaignId:string):ProgressStatistics{
 const r=rec(v);if(id(r.organizationId)!==orgId||id(r.campaignId)!==campaignId)return fail();const m=rec(r.registrations),u=rec(r.updates),p=rec(r.reports);const total=count(m.total),unknown=count(m.unknown,total),ut=count(u.total,2000),pt=count(p.total,2000),uu=count(u.unavailable,ut),pu=count(p.unavailable,pt);
 const byStatus=counts(m.byStatus,REGISTRATION_STATUSES,total,unknown),byMilestone=counts(u.byMilestone,MILESTONES,ut,uu),byOutcome=counts(p.byOutcome,OUTCOMES,pt,pu);
 const ul=u.latest===null?null:record(u.latest,campaignId,'UPDATE'),pl=p.latest===null?null:record(p.latest,campaignId,'REPORT');
 if((ul===null)!==(ut===0)||(pl===null)!==(pt===0)||p.assessmentSource!=='SELF_REPORTED')return fail();
 if(ul&&(ul.entry?.kind==='UPDATE'?byMilestone[ul.entry.milestone]===0:uu===0))return fail();if(pl&&(pl.entry?.kind==='REPORT'?byOutcome[pl.entry.outcome]===0:pu===0))return fail();
 return {organizationId:orgId,campaignId,campaignStatus:choice(r.campaignStatus,CAMPAIGN_STATUSES),registrations:{total,unknown,byStatus},updates:{total:ut,unavailable:uu,byMilestone,latest:ul},reports:{total:pt,unavailable:pu,byOutcome,latest:pl,assessmentSource:'SELF_REPORTED'}};
}
function base(orgId:string,campaignId:string){return `/me/organizations/${id(orgId)}/campaigns/${id(campaignId)}`;}
function segment(kind:Kind){return choice(kind,['UPDATE','REPORT'] as const)==='UPDATE'?'updates':'reports';}
function get(scope:string,path:string,signal?:AbortSignal){if(!scope.trim())return fail();return request(path,scope,'GET',undefined,signal);}
export const campaignProgressApi={
 async create(
  scope:string,
  orgId:string,
  campaignId:string,
  kind:Kind,
  value:string,
  signal?:AbortSignal
 ){

  if(!scope.trim())return fail();

  const body=kind==='UPDATE'
   ?{milestone:choice(value,MILESTONES)}
   :{outcome:choice(value,OUTCOMES)};

  const saved=record(
   await request(
    `${base(orgId,campaignId)}/${segment(kind)}`,
    scope,'POST',body,signal
   ),
   campaignId,
   kind
  );

  const entry=saved.entry;

  if(
   !entry||
   (entry.kind==='UPDATE'?entry.milestone:entry.outcome)!==value
  )return fail();

  return saved;
 },
 async list(scope:string,orgId:string,campaignId:string,kind:Kind,f:ProgressFilter={},signal?:AbortSignal){return page(await get(scope,`${base(orgId,campaignId)}/${segment(kind)}?${query(f)}`,signal),campaignId,kind,f);},
 async detail(scope:string,orgId:string,campaignId:string,kind:Kind,entryId:string,signal?:AbortSignal){return record(await get(scope,`${base(orgId,campaignId)}/${segment(kind)}/${id(entryId)}`,signal),campaignId,kind,entryId);},
 async statistics(scope:string,orgId:string,campaignId:string,signal?:AbortSignal){return stats(await get(scope,`${base(orgId,campaignId)}/progress/statistics`,signal),orgId,campaignId);},
};
export function entryLabel(row:ProgressRecord):string{return row.entry?.kind==='UPDATE'?milestoneLabels[row.entry.milestone]:row.entry?.kind==='REPORT'?outcomeLabels[row.entry.outcome]:'Nội dung không khả dụng';}
