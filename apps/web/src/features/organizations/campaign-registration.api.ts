import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import type {Page} from './organization-api.types';
export const REGISTRATION_STATUSES=['PENDING','APPROVED','REJECTED','CANCELLED','REMOVED'] as const;
export type RegistrationStatus=typeof REGISTRATION_STATUSES[number];
export const registrationStatusLabels:Record<RegistrationStatus,string>={PENDING:'Chờ xét duyệt',APPROVED:'Được phê duyệt',REJECTED:'Bị từ chối',CANCELLED:'Đã hủy',REMOVED:'Bị loại bỏ'};
export interface CampaignRegistration {registrationId:string;campaignId:string;status:RegistrationStatus;createdAt:string}
export interface RegistrationFilter {beforeId?:string|null;limit?:number;status?:RegistrationStatus}
function fail():never{throw createInvalidResponseError();}
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function id(v:unknown):string{return isId(v)?v:fail();}
function status(v:unknown):RegistrationStatus{return REGISTRATION_STATUSES.find(s=>s===v)??fail();}
function row(v:unknown,campaignId?:string,registrationId?:string):CampaignRegistration{
 const r=rec(v),c=id(r.campaignId),i=id(r.registrationId);
 if((campaignId!==undefined&&c!==campaignId)||(registrationId!==undefined&&i!==registrationId)||typeof r.createdAt!=='string'||!Number.isFinite(Date.parse(r.createdAt)))return fail();
 return {registrationId:i,campaignId:c,status:status(r.status),createdAt:r.createdAt};
}
function limit(f:RegistrationFilter){const n=f.limit??20;return Number.isInteger(n)&&n>=1&&n<=50?n:fail();}
function query(f:RegistrationFilter){const q=new URLSearchParams({limit:String(limit(f))});if(f.beforeId!=null)q.set('beforeId',id(f.beforeId));if(f.status!==undefined)q.set('status',status(f.status));return q;}
function page(v:unknown,f:RegistrationFilter,campaignId?:string):Page<CampaignRegistration>{
 const r=rec(v),n=limit(f);if(!Array.isArray(r.items)||r.items.length>n||typeof r.hasMore!=='boolean')return fail();
 const items=r.items.map(x=>row(x,campaignId));let previous=f.beforeId??null;const seenCampaigns=new Set<string>();
 for(const item of items){if((previous!==null&&BigInt(item.registrationId)>=BigInt(id(previous)))||(f.status!==undefined&&item.status!==f.status))return fail();if(campaignId===undefined&&seenCampaigns.has(item.campaignId))return fail();seenCampaigns.add(item.campaignId);previous=item.registrationId;}
 const next=r.nextCursor===null?null:id(r.nextCursor);
 if(r.hasMore!==(next!==null)||(next!==null&&(items.length!==n||next!==previous)))return fail();
 return {items,nextCursor:next};
}
function get(scope:string,path:string,signal?:AbortSignal){if(!scope.trim())return fail();return request(path,scope,'GET',undefined,signal);}
function managedPath(orgId:string,campaignId:string){return `/me/organizations/${id(orgId)}/campaigns/${id(campaignId)}/registrations`;}
export const campaignRegistrationApi={
 async mine(scope:string,f:RegistrationFilter={},signal?:AbortSignal){return page(await get(scope,`/me/campaign-registrations?${query(f)}`,signal),f);},
 async detail(scope:string,campaignId:string,signal?:AbortSignal){return row(await get(scope,`/me/campaign-registrations/${id(campaignId)}`,signal),campaignId);},
 async managed(scope:string,orgId:string,campaignId:string,f:RegistrationFilter={},signal?:AbortSignal){return page(await get(scope,`${managedPath(orgId,campaignId)}?${query(f)}`,signal),f,campaignId);},
 async managedDetail(scope:string,orgId:string,campaignId:string,registrationId:string,signal?:AbortSignal){return row(await get(scope,`${managedPath(orgId,campaignId)}/${id(registrationId)}`,signal),campaignId,registrationId);},
};
