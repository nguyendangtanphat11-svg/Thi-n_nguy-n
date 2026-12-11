import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';

export type ReviewKind='organization'|'campaign';
export type ReviewKey={kind:'organization';organizationId:string;verificationId:string}|{kind:'campaign';organizationId:string;campaignId:string;verificationId:string};
export type ReviewRow=ReviewKey & {title:string;submittedAt:string;expectedUpdatedAt:string};
export type ReviewPage={items:ReviewRow[];nextCursor:string|null};
type ReviewActions={inspect:boolean;approvalMode:'production'|'development'|'test'|null;reject:boolean};
export type ReviewDetail={key:ReviewKey;title:string;description:string|null;goal:string|null;areaName:string|null;areaId:string|null;submittedAt:string;expectedUpdatedAt:string;period:{startsAt:string;endsAt:string}|null;evidence:{items:{id:string;documentType:string|null;createdAt:string}[];invalidLinkCount:number;hasMore:boolean}|null;actions:ReviewActions};
const fail=():never=>{throw createInvalidResponseError();};
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function id(v:unknown):string{return isId(v)?v:fail();}
function text(v:unknown):string{return typeof v==='string'?v:fail();}
function nullableText(v:unknown):string|null{return v===null?null:text(v);}
function nullableId(v:unknown):string|null{return v===null?null:id(v);}
function date(v:unknown):string{const s=text(v);return Number.isFinite(Date.parse(s))?s:fail();}
function flag(v:unknown):boolean{return typeof v==='boolean'?v:fail();}
function count(v:unknown):number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:fail();}
function pending(v:unknown){if(v!=='PENDING')fail();}
function base(kind:ReviewKind){if(kind==='organization')return '/admin/organizations/review';if(kind==='campaign')return '/admin/campaigns/review';return fail();}
function get(scope:string,path:string,signal?:AbortSignal){if(typeof scope!=='string'||!scope.trim())return fail();return request(path,scope,'GET',undefined,signal);}
function key(kind:ReviewKind,r:Record<string,unknown>):ReviewKey{const common={organizationId:id(r.organizationId),verificationId:id(r.verificationId)};return kind==='organization'?{kind,...common}:{kind,...common,campaignId:id(r.campaignId)};}
function parsePage(v:unknown,kind:ReviewKind,cursor:string|null,limit:number):ReviewPage{
 const r=rec(v);if(!Array.isArray(r.items)||r.items.length>limit)return fail();
 const items=r.items.map((value):ReviewRow=>{const x=rec(value);if(kind==='organization')pending(x.status);return {...key(kind,x),title:text(kind==='organization'?x.name:x.title),submittedAt:date(x.submittedAt),expectedUpdatedAt:date(x.expectedUpdatedAt)};});
 let prev=cursor;for(const x of items){if(prev!==null&&BigInt(x.verificationId)>=BigInt(prev))return fail();prev=x.verificationId;}
 const nextValue=kind==='organization'?r.nextBeforeId:r.nextCursor;const nextCursor=nullableId(nextValue);
 if(flag(r.hasMore)!==(nextCursor!==null)||nextCursor!==null&&(!items.length||nextCursor!==prev||items.length!==limit))return fail();
 return {items,nextCursor};
}
const evidenceTypes=['ORGANIZATION_REGISTRATION','PUBLIC_CHARTER','PUBLIC_ACTIVITY_REPORT'];
export function parseOrganizationReviewActions(value:unknown):ReviewActions{
 if(value===undefined)return {inspect:false,approvalMode:null,reject:false};
 const data=rec(value), mode=data.approvalMode, inspect=flag(data.inspect), reject=flag(data.reject);
 if(mode!==null&&(mode!=='production'&&mode!=='development'&&mode!=='test'||!inspect))return fail();
 return {inspect,approvalMode:mode,reject};
}
function parseDetail(v:unknown,k:ReviewKey):ReviewDetail{
 const r=rec(v),verification=rec(r.verification);if(id(verification.id)!==k.verificationId)return fail();pending(verification.status);
 if(k.kind==='organization'){
  const o=rec(r.organization),e=rec(r.evidence),a=rec(r.approval);if(id(o.id)!==k.organizationId)return fail();pending(o.status);
  if(a.enabled!==false||e.inspectionAvailable!==false||!Array.isArray(e.items)||e.items.length>20)return fail();
  const items=e.items.map(value=>{const x=rec(value);if(x.inspectionStatus!=='NOT_INSPECTED')return fail();const documentType=nullableText(x.documentType);if(documentType!==null&&!evidenceTypes.includes(documentType))return fail();return {id:id(x.id),documentType,createdAt:date(x.createdAt)};});
  const invalidLinkCount=count(e.invalidLinkCount);if(new Set(items.map(x=>x.id)).size!==items.length||items.length+invalidLinkCount>20)return fail();
  const area=o.area===null?null:rec(o.area);
  return {key:k,title:text(o.name),description:nullableText(o.description),goal:null,areaName:area?text(area.name):null,areaId:area?id(area.id):null,submittedAt:date(verification.submittedAt),expectedUpdatedAt:date(o.expectedUpdatedAt),period:null,evidence:{items,invalidLinkCount,hasMore:flag(e.hasMore)},actions:parseOrganizationReviewActions(r.actions)};
 }
 const c=rec(r.campaign);if(id(c.id)!==k.campaignId||id(c.organizationId)!==k.organizationId||id(verification.campaignId)!==k.campaignId||r.approvalEnabled!==false)return fail();pending(c.status);
 const startsAt=date(c.startsAt),endsAt=date(c.endsAt);if(Date.parse(endsAt)<=Date.parse(startsAt))return fail();
 return {key:k,title:text(c.title),description:text(c.description),goal:nullableText(c.goal),areaName:null,areaId:nullableId(c.areaId),submittedAt:date(verification.createdAt),expectedUpdatedAt:date(c.updatedAt),period:{startsAt,endsAt},evidence:null,actions:{inspect:false,approvalMode:null,reject:false}};
}
export const adminOrganizationReviewApi={
 async queue(scope:string,kind:ReviewKind,cursor:string|null=null,limit=20,signal?:AbortSignal):Promise<ReviewPage>{
  if(!Number.isInteger(limit)||limit<1||limit>50)return fail();const q=new URLSearchParams({limit:String(limit)});if(cursor!==null)q.set('beforeId',id(cursor));
  return parsePage(await get(scope,`${base(kind)}/queue?${q}`,signal),kind,cursor,limit);
 },
 async detail(scope:string,k:ReviewKey,signal?:AbortSignal):Promise<ReviewDetail>{
  const root=base(k.kind),org=id(k.organizationId),verification=id(k.verificationId);const clean:ReviewKey=k.kind==='organization'?{kind:k.kind,organizationId:org,verificationId:verification}:{kind:k.kind,organizationId:org,campaignId:id(k.campaignId),verificationId:verification};
  const path=clean.kind==='organization'?`${root}/${org}/${verification}`:`${root}/${org}/${clean.campaignId}/${verification}`;
  return parseDetail(await get(scope,path,signal),clean);
 },
};
