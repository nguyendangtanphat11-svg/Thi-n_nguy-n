import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import type {ReviewKey} from './admin-organization-review.api';
const types=['PUBLIC_CHARTER','PUBLIC_ACTIVITY_REPORT','ORGANIZATION_REGISTRATION'] as const;
type EvidenceType=typeof types[number];
export type InspectedEvidence={id:string;documentType:EvidenceType;content:string;digest:string};
export type EvidenceInspection={organizationId:string;verificationId:string;expectedUpdatedAt:string;digest:string;items:InspectedEvidence[]};
const fail=():never=>{throw createInvalidResponseError();};
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function date(v:unknown):v is string{return typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;}
function hash(v:unknown):v is string{return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function kind(v:unknown):v is EvidenceType{return types.some(t=>t===v);}
function content(v:unknown):v is string{return typeof v==='string'&&v.trim().length>0&&v.length<=16384&&new TextEncoder().encode(v).length<=16384&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/u.test(v);}
export async function inspectEvidence(scope:string,key:ReviewKey,version:string,signal?:AbortSignal):Promise<EvidenceInspection>{
 if(typeof scope!=='string'||!scope.trim()||key.kind!=='organization'||!isId(key.organizationId)||!isId(key.verificationId)||!date(version))return fail();
 const r=rec(await request(`/admin/organizations/review/${key.organizationId}/${key.verificationId}/evidence/inspect`,scope,'POST',{expectedUpdatedAt:version},signal));
 if(r.organizationId!==key.organizationId||r.verificationId!==key.verificationId||r.expectedUpdatedAt!==version||!hash(r.digest)||!Array.isArray(r.items)||r.items.length<1||r.items.length>5)return fail();
 const items=r.items.map((v):InspectedEvidence=>{const x=rec(v);if(!isId(x.id)||!kind(x.documentType)||!content(x.content)||!hash(x.digest))return fail();return {id:x.id,documentType:x.documentType,content:x.content,digest:x.digest};});
 if(new Set(items.map(x=>x.id)).size!==items.length)return fail();
 return {organizationId:key.organizationId,verificationId:key.verificationId,expectedUpdatedAt:version,digest:r.digest,items};
}

export function canTestApproveSnapshot(key:ReviewKey,version:string,snapshot:EvidenceInspection):boolean{
 return key.kind==='organization'&&snapshot.organizationId===key.organizationId&&snapshot.verificationId===key.verificationId&&snapshot.expectedUpdatedAt===version&&hash(snapshot.digest)&&snapshot.items.some(i=>i.documentType==='PUBLIC_CHARTER')&&snapshot.items.some(i=>i.documentType==='PUBLIC_ACTIVITY_REPORT');
}
export async function approveTestEvidence(scope:string,key:ReviewKey,version:string,snapshot:EvidenceInspection,confirmed:boolean,signal?:AbortSignal,mode:'test'|'development'='test'){
 if(!scope.trim()||key.kind!=='organization'||!isId(key.organizationId)||!isId(key.verificationId)||!date(version)||confirmed!==true||!canTestApproveSnapshot(key,version,snapshot))return fail();
 const r=rec(await request(`/admin/organizations/review/${key.organizationId}/${mode==='development'?'approve-development':'test-approve'}`,scope,'POST',{verificationId:key.verificationId,expectedUpdatedAt:version,evidenceDigest:snapshot.digest,independentlyVerified:true},signal));
 if(r.organizationId!==key.organizationId||r.verificationId!==key.verificationId||r.status!=='APPROVED'||!date(r.expiresAt))return fail();
 return {organizationId:key.organizationId,verificationId:key.verificationId,status:'APPROVED' as const,expiresAt:r.expiresAt};
}
