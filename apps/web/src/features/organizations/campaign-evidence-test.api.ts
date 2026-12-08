import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
export const evidenceTypes=['PUBLIC_CAMPAIGN_PLAN','PUBLIC_SAFETY_PLAN'] as const;
export type EvidenceType=typeof evidenceTypes[number];
export const evidenceLabels:Record<EvidenceType,string>={PUBLIC_CAMPAIGN_PLAN:'Kế hoạch hoạt động công khai',PUBLIC_SAFETY_PLAN:'Kế hoạch bảo đảm an toàn công khai'};
export type CampaignKey={organizationId:string;campaignId:string;verificationId:string};
export type Inspection=CampaignKey & {expectedUpdatedAt:string;digest:string;items:{id:string;documentType:EvidenceType;content:string;digest:string}[]};
const fail=():never=>{throw createInvalidResponseError();};
function rec(v:unknown):Record<string,unknown>{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();}
function date(v:unknown):v is string{return typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;}
function hash(v:unknown):v is string{return typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);}
export function isEvidenceType(v:unknown):v is EvidenceType{return evidenceTypes.some(t=>t===v);}
export function validEvidenceText(v:unknown):v is string{return typeof v==='string'&&v.trim().length>0&&v.length<=16384&&new TextEncoder().encode(v).length<=16384&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/u.test(v);}
function base(scope:string,org:string,campaign:string){if(typeof scope!=='string'||!scope.trim()||!isId(org)||!isId(campaign))return fail();return `/me/organizations/${org}/campaigns/${campaign}/verifications`;}
function checked(scope:string,k:CampaignKey,version:string){base(scope,k.organizationId,k.campaignId);if(!isId(k.verificationId)||!date(version))return fail();}
function matches(r:Record<string,unknown>,k:CampaignKey){return r.organizationId===k.organizationId&&r.campaignId===k.campaignId&&r.verificationId===k.verificationId;}
export async function latestPendingVerification(scope:string,org:string,campaign:string,signal?:AbortSignal):Promise<string|null>{
 const r=rec(await request(base(scope,org,campaign)+'?limit=1',scope,'GET',undefined,signal));
 if(!Array.isArray(r.items)||r.items.length>1||typeof r.hasMore!=='boolean')return fail();
 if(!r.items.length){if(r.hasMore||r.nextCursor!==null)return fail();return null;}
 const v=rec(r.items[0]);if(v.campaignId!==campaign||!isId(v.id)||!['PENDING','APPROVED','REJECTED','REVOKED','EXPIRED'].some(s=>s===v.status)||!date(v.createdAt)||r.nextCursor!==(r.hasMore?v.id:null))return fail();
 return v.status==='PENDING'?v.id:null;
}
export async function submitEvidence(scope:string,k:CampaignKey,version:string,documentType:EvidenceType,content:string,confirmed:boolean,signal?:AbortSignal){
 checked(scope,k,version);if(!isEvidenceType(documentType)||!validEvidenceText(content)||confirmed!==true)return fail();
 const r=rec(await request(base(scope,k.organizationId,k.campaignId)+'/test-evidence',scope,'POST',{verificationId:k.verificationId,expectedUpdatedAt:version,documentType,content,publicInstitutionalMaterial:true},signal));
 if(!matches(r,k)||!isId(r.documentId)||!date(r.expectedUpdatedAt)||Date.parse(r.expectedUpdatedAt)<=Date.parse(version))return fail();
 return {documentId:r.documentId,expectedUpdatedAt:r.expectedUpdatedAt};
}
function parseInspection(v:unknown,k:CampaignKey,version:string):Inspection{
 const r=rec(v);if(!matches(r,k)||r.expectedUpdatedAt!==version||!hash(r.digest)||!Array.isArray(r.items)||r.items.length<1||r.items.length>5)return fail();
 const items=r.items.map(v=>{const x=rec(v);if(!isId(x.id)||!isEvidenceType(x.documentType)||!validEvidenceText(x.content)||!hash(x.digest))return fail();return {id:x.id,documentType:x.documentType,content:x.content,digest:x.digest};});
 if(new Set(items.map(x=>x.id)).size!==items.length)return fail();return {...k,expectedUpdatedAt:version,digest:r.digest,items};
}
export async function inspectEvidence(scope:string,k:CampaignKey,version:string,signal?:AbortSignal):Promise<Inspection>{checked(scope,k,version);return parseInspection(await request(`/admin/campaigns/review/${k.organizationId}/${k.campaignId}/${k.verificationId}/test-evidence/inspect`,scope,'POST',{expectedUpdatedAt:version},signal),k,version);}
export function canApprove(k:CampaignKey,version:string,s:Inspection):boolean{try{const parsed=parseInspection(s,k,version);return evidenceTypes.every(t=>parsed.items.some(x=>x.documentType===t));}catch{return false;}}
export async function approveEvidence(scope:string,k:CampaignKey,version:string,s:Inspection,confirmed:boolean,signal?:AbortSignal){checked(scope,k,version);if(confirmed!==true||!canApprove(k,version,s))return fail();const r=rec(await request(`/admin/campaigns/review/${k.organizationId}/${k.campaignId}/test-approve`,scope,'POST',{verificationId:k.verificationId,expectedUpdatedAt:version,evidenceDigest:s.digest,independentlyVerified:true},signal));if(!matches(r,k)||r.status!=='APPROVED'||!date(r.expiresAt))return fail();return {status:'APPROVED' as const,expiresAt:r.expiresAt};}
