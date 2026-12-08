import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import type {Page} from './organization-api.types';
export const RESOURCE_STATUSES=['PENDING','AVAILABLE','CANCELLED','REJECTED'] as const;
export const RESOURCE_UNITS=['kg','g','l','ml','cái','chiếc','bộ','hộp','quyển','cuốn','gói','chai','túi','thùng','phần'] as const;
export type ResourceStatus=typeof RESOURCE_STATUSES[number];
export const resourceStatusLabels:Record<ResourceStatus,string>={PENDING:'Chờ xét duyệt',AVAILABLE:'Khả dụng',CANCELLED:'Đã hủy',REJECTED:'Bị từ chối'};
type Quantities={total:string;reserved:string;delivered:string;unallocated:string};
export type OrganizationResource=Quantities&{id:string;organizationId:string;categoryId:string;areaId:string|null;status:ResourceStatus;availableUntil:string|null;updatedAt:string;attribution:'ORGANIZATION_ONLY'};
export type ResourceGroup=Quantities&{categoryId:string;unit:typeof RESOURCE_UNITS[number];status:ResourceStatus;count:number};
export interface ResourceStatistics {organizationId:string;attribution:'ORGANIZATION_ONLY';resourceCount:number;byStatus:Record<ResourceStatus,number>;unsupportedUnitCount:number;groups:ResourceGroup[]}
export interface ResourceFilter {beforeId?:string|null;limit?:number;status?:ResourceStatus;categoryId?:string;areaId?:string}
function fail():never{throw createInvalidResponseError();}
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function id(v:unknown):string{return isId(v)?v:fail();}
function status(v:unknown):ResourceStatus{return RESOURCE_STATUSES.find(s=>s===v)??fail();}
function date(v:unknown):string{return typeof v==='string'&&Number.isFinite(Date.parse(v))?v:fail();}
function count(v:unknown,max=2000):number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max?v:fail();}
function quantity(v:unknown,digits:number):string{return typeof v==='string'&&v.length<=digits+4&&/^(0|[1-9]\d*)\.\d{3}$/.test(v)?v:fail();}
function millis(v:string){return BigInt(v.replace('.',''));}
function quantities(r:Record<string,unknown>,digits:number):Quantities{
 const total=quantity(r.total,digits),reserved=quantity(r.reserved,digits),delivered=quantity(r.delivered,digits),unallocated=quantity(r.unallocated,digits);
 if(millis(total)!==millis(reserved)+millis(delivered)+millis(unallocated))return fail();return {total,reserved,delivered,unallocated};
}
function scope(r:Record<string,unknown>,orgId:string){if(id(r.organizationId)!==orgId||r.attribution!=='ORGANIZATION_ONLY')return fail();}
function row(v:unknown,orgId:string,resourceId?:string):OrganizationResource{
 const r=rec(v);scope(r,orgId);const i=id(r.id);if(resourceId!==undefined&&i!==resourceId)return fail();
 return {id:i,organizationId:orgId,categoryId:id(r.categoryId),areaId:r.areaId===null?null:id(r.areaId),status:status(r.status),...quantities(r,9),availableUntil:r.availableUntil===null?null:date(r.availableUntil),updatedAt:date(r.updatedAt),attribution:'ORGANIZATION_ONLY'};
}
function limit(f:ResourceFilter){const n=f.limit??20;return Number.isInteger(n)&&n>=1&&n<=50?n:fail();}
function query(f:ResourceFilter){const q=new URLSearchParams({limit:String(limit(f))});if(f.beforeId!=null)q.set('beforeId',id(f.beforeId));if(f.status!==undefined)q.set('status',status(f.status));if(f.categoryId!==undefined)q.set('categoryId',id(f.categoryId));if(f.areaId!==undefined)q.set('areaId',id(f.areaId));return q;}
function page(v:unknown,orgId:string,f:ResourceFilter):Page<OrganizationResource>{
 const r=rec(v),n=limit(f);if(!Array.isArray(r.items)||r.items.length>n||typeof r.hasMore!=='boolean')return fail();
 const items=r.items.map(x=>row(x,orgId));let prev=f.beforeId??null;
 for(const item of items){if((prev!==null&&BigInt(item.id)>=BigInt(id(prev)))||(f.status!==undefined&&item.status!==f.status)||(f.categoryId!==undefined&&item.categoryId!==f.categoryId)||(f.areaId!==undefined&&item.areaId!==f.areaId))return fail();prev=item.id;}
 const next=r.nextCursor===null?null:id(r.nextCursor);if(r.hasMore!==(next!==null)||(next!==null&&(items.length!==n||next!==prev)))return fail();return {items,nextCursor:next};
}
function statistics(v:unknown,orgId:string):ResourceStatistics{
 const r=rec(v);scope(r,orgId);const resourceCount=count(r.resourceCount),unsupportedUnitCount=count(r.unsupportedUnitCount,resourceCount),s=rec(r.byStatus);
 const byStatus={PENDING:count(s.PENDING,resourceCount),AVAILABLE:count(s.AVAILABLE,resourceCount),CANCELLED:count(s.CANCELLED,resourceCount),REJECTED:count(s.REJECTED,resourceCount)};
 if(Object.values(byStatus).reduce((a,b)=>a+b,0)!==resourceCount||!Array.isArray(r.groups)||r.groups.length>resourceCount)return fail();
 const seen=new Set<string>();const grouped={PENDING:0,AVAILABLE:0,CANCELLED:0,REJECTED:0};
 const groups=r.groups.map(v=>{const g=rec(v),categoryId=id(g.categoryId),unit=RESOURCE_UNITS.find(u=>u===g.unit)??fail(),st=status(g.status),n=count(g.count,resourceCount),q=quantities(g,13),key=JSON.stringify([categoryId,unit,st]);if(!n||seen.has(key)||millis(q.total)>999999999999n*BigInt(n))return fail();seen.add(key);grouped[st]+=n;if(grouped[st]>byStatus[st])return fail();return {categoryId,unit,status:st,count:n,...q};});
 if(groups.reduce((n,g)=>n+g.count,0)+unsupportedUnitCount!==resourceCount)return fail();
 return {organizationId:orgId,attribution:'ORGANIZATION_ONLY',resourceCount,byStatus,unsupportedUnitCount,groups};
}
function get(scope:string,path:string,signal?:AbortSignal){if(!scope.trim())return fail();return request(path,scope,'GET',undefined,signal);}
function base(orgId:string){return `/me/organizations/${id(orgId)}/resources`;}
export const organizationResourceApi={
 async list(scope:string,orgId:string,f:ResourceFilter={},signal?:AbortSignal){return page(await get(scope,`${base(orgId)}?${query(f)}`,signal),orgId,f);},
 async detail(scope:string,orgId:string,resourceId:string,signal?:AbortSignal){return row(await get(scope,`${base(orgId)}/${id(resourceId)}`,signal),orgId,resourceId);},
 async statistics(scope:string,orgId:string,signal?:AbortSignal){return statistics(await get(scope,`${base(orgId)}/statistics`,signal),orgId);},
};
// String-only display, never round via Number or combine incompatible units.
export function formatResourceQuantity(value:string):string{const [whole,decimal]=value.split('.');return `${whole!.replace(/\B(?=(\d{3})+(?!\d))/g,'.')},${decimal}`;}
