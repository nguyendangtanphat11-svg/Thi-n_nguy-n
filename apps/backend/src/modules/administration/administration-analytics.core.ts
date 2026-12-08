import {PERMISSIONS as P} from '../../constants/permissions.js';
import {hasAdminSession,isAdminId,type AdminSessionFacts} from './administration.policy.js';

// Fixed aggregate sections; do not accept arbitrary table names, user IDs or area filters.
export const ANALYTICS_SECTIONS = ['USERS','COMMUNITY','MUTUAL_AID','ORGANIZATION'] as const;
export type AnalyticsSection = typeof ANALYTICS_SECTIONS[number];
export type AnalyticsMetric = 'users'|'activeUsers'|'posts'|'comments'|'supportRequests'|'resources'|'organizations'|'campaigns';
const RULES = Object.freeze({
  USERS: [P.ROLE_MANAGE,P.COMMUNITY_MODERATE],
  COMMUNITY: [P.COMMUNITY_MODERATE],
  MUTUAL_AID: [P.COORDINATION_REVIEW_SUPPORT,P.COORDINATION_REVIEW_PLEDGE],
  ORGANIZATION: [P.VERIFICATION_REVIEW],
} as const);
const METRICS: Readonly<Record<AnalyticsSection,readonly AnalyticsMetric[]>> = Object.freeze({
  USERS:['users','activeUsers'], COMMUNITY:['posts','comments'],
  MUTUAL_AID:['supportRequests','resources'], ORGANIZATION:['organizations','campaigns'],
});
export class AnalyticsError extends Error {
  constructor(public readonly code:'INVALID_REQUEST_BODY'|'FORBIDDEN'|'COMMUNITY_SERVICE_UNAVAILABLE'){super(code);this.name='AnalyticsError';}
}
const fail=(code:AnalyticsError['code']):never=>{throw new AnalyticsError(code);};
export function parseAnalyticsQuery(raw:unknown):{section:AnalyticsSection;days:7|30}{
  if(raw===null||typeof raw!=='object'||Array.isArray(raw))return fail('INVALID_REQUEST_BODY');
  if(![Object.prototype,null].includes(Object.getPrototypeOf(raw))||Reflect.ownKeys(raw).some(k=>k!=='section'&&k!=='days'))return fail('INVALID_REQUEST_BODY');
  const q=raw as Record<string,unknown>;
  if(!Object.hasOwn(q,'section')||!ANALYTICS_SECTIONS.some(v=>v===q.section))return fail('INVALID_REQUEST_BODY');
  if(Object.hasOwn(q,'days')&&q.days!=='7'&&q.days!=='30')return fail('INVALID_REQUEST_BODY');
  return {section:q.section as AnalyticsSection,days:q.days==='30'?30:7};
}
export interface AnalyticsScope { areaId:bigint;userId:bigint;status:string;startsAt:Date;expiresAt:Date|null;areaActive:boolean }
export interface AnalyticsCountInput { metric:AnalyticsMetric;actorId:bigint;areaIds:readonly bigint[];from:Date|null;until:Date }
export interface AnalyticsReadTx {
  revalidate():Promise<AdminSessionFacts>;
  loadOwnScopes(actorId:bigint,now:Date):Promise<readonly AnalyticsScope[]>;
  count(input:AnalyticsCountInput):Promise<number>;
}
export type AnalyticsTransaction = <T>(fn:(tx:AnalyticsReadTx)=>Promise<T>)=>Promise<T>;
const sameSet=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every(v=>b.includes(v));
const scoped=(s:AnalyticsSection)=>s==='MUTUAL_AID'||s==='ORGANIZATION';
function authorize(f:AdminSessionFacts,s:AnalyticsSection,now:Date):void{
  if(!hasAdminSession(f,now)||!RULES[s].every(p=>f.permissions.includes(p)))fail('FORBIDDEN');
}
function checkedTime(date:Date):number{
  if(!(date instanceof Date)||!Number.isFinite(date.getTime()))return fail('COMMUNITY_SERVICE_UNAVAILABLE');
  return date.getTime();
}
export function activeScopeIds(rows:readonly AnalyticsScope[],actorId:bigint,now:Date):bigint[]{
  const time=checkedTime(now);
  if(!Array.isArray(rows)||rows.length>100) return fail('COMMUNITY_SERVICE_UNAVAILABLE');
  const result:bigint[]=[];
  for(const r of rows){
    if(typeof r.areaId!=='bigint'||!isAdminId(String(r.areaId))||r.userId!==actorId||r.status!=='ACTIVE'||r.areaActive!==true||checkedTime(r.startsAt)>time||
      (r.expiresAt!==null&&(checkedTime(r.expiresAt)<=time||r.expiresAt<=r.startsAt))||result.includes(r.areaId))return fail('COMMUNITY_SERVICE_UNAVAILABLE');
    result.push(r.areaId);
  }
  if(!result.length)return fail('FORBIDDEN');
  return result.sort((a,b)=>a<b?-1:a>b?1:0);
}
function checkedCount(n:number):number{
  if(!Number.isSafeInteger(n)||n<0)return fail('COMMUNITY_SERVICE_UNAVAILABLE');
  return n;
}
export async function readAdminAnalytics(run:AnalyticsTransaction,raw:unknown,clock:()=>Date=()=>new Date()){
  const {section,days}=parseAnalyticsQuery(raw);
  return run(async tx=>{
    const first=await tx.revalidate();const now=new Date(checkedTime(clock()));authorize(first,section,now);
    const actorId=BigInt(first.userId);const from=new Date(now.getTime()-days*86400000);
    const original=scoped(section)?activeScopeIds(await tx.loadOwnScopes(actorId,now),actorId,now):[];
    const metrics=[];
    for(const metric of METRICS[section]){
      const request={metric,actorId,areaIds:[...original],until:new Date(now)};
      const total=checkedCount(await tx.count({...request,from:null}));
      const created=checkedCount(await tx.count({...request,areaIds:[...original],until:new Date(now),from:new Date(from)}));
      if(created>total)return fail('COMMUNITY_SERVICE_UNAVAILABLE');
      metrics.push({metric,total,created});
    }
    const final=await tx.revalidate();const end=new Date(checkedTime(clock()));authorize(final,section,end);
    if(end<now||first.userId!==final.userId||first.sessionId!==final.sessionId||first.mfaVerifiedAt!==final.mfaVerifiedAt||!sameSet(first.roles,final.roles)||!sameSet(first.permissions,final.permissions))return fail('FORBIDDEN');
    if(scoped(section)){
      const current=activeScopeIds(await tx.loadOwnScopes(actorId,end),actorId,end);
      if(current.length!==original.length||current.some((id,i)=>id!==original[i]))return fail('FORBIDDEN');
    }
    return {section,generatedAt:now.toISOString(),timezone:'UTC' as const,window:{days,from:from.toISOString(),until:now.toISOString()},scope:scoped(section)?'ASSIGNED_AREAS' as const:section==='USERS'?'NON_DELETED_ACCOUNTS' as const:'PERSONAL_COMMUNITY_CONTENT' as const,metrics};
  });
}
