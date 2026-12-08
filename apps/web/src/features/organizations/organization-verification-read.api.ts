import { request,isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
import {verificationLabels,reasonLabels} from './organization-profile-view';
export interface VerificationEntry {id:string;organizationId:string;status:keyof typeof verificationLabels;createdAt:string;reviewedAt:string|null;expiresAt:string|null;reason:keyof typeof reasonLabels|null}
export interface VerificationHistory {items:VerificationEntry[];hasMore:boolean}
const fail=():never=>{throw createInvalidResponseError();};
function record(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function date(v:unknown):string{return typeof v==='string'&&Number.isFinite(Date.parse(v))?v:fail();}
function nullableDate(v:unknown){return v===null?null:date(v);}
export function parseVerificationHistory(raw:unknown,orgId:string):VerificationHistory{
 const r=record(raw);if(!isId(orgId)||!Array.isArray(r.items)||r.items.length>50||typeof r.hasMore!=='boolean'||(r.hasMore&&r.items.length!==50))return fail();
 let previous:bigint|null=null;
 const items=r.items.map((v:unknown):VerificationEntry=>{const x=record(v);if(!isId(x.id)||x.organizationId!==orgId||typeof x.status!=='string'||!Object.prototype.hasOwnProperty.call(verificationLabels,x.status))return fail();
 const current=BigInt(x.id);if(previous!==null&&current>=previous)return fail();previous=current;
 if(x.reason!==null&&(typeof x.reason!=='string'||!Object.prototype.hasOwnProperty.call(reasonLabels,x.reason)))return fail();
 return {id:x.id,organizationId:orgId,status:x.status as VerificationEntry['status'],createdAt:date(x.createdAt),reviewedAt:nullableDate(x.reviewedAt),expiresAt:nullableDate(x.expiresAt),reason:x.reason as VerificationEntry['reason']};});
 return {items,hasMore:r.hasMore};
}
export async function getOrganizationVerificationHistory(scope:string,orgId:string,signal?:AbortSignal){
 if(!scope.trim()||!isId(orgId))return fail();return parseVerificationHistory(await request(`/me/organizations/${orgId}/verifications`,scope,'GET',undefined,signal),orgId);
}
