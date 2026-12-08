import { request,isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
import type { OrganizationProfile } from './organization-api.types';
import type { VerificationHistory } from './organization-verification-read.api';
export const evidenceTypes=['PUBLIC_CHARTER','PUBLIC_ACTIVITY_REPORT'] as const;
export type EvidenceType=typeof evidenceTypes[number];
const validDate=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export function pendingEvidenceId(profile:OrganizationProfile,history:VerificationHistory|null,allowed:boolean):string|null{
 const v=history?.items[0];
 return allowed&&profile.status==='PENDING'&&isId(profile.id)&&isId(profile.areaId)&&validDate(profile.updatedAt)&&history?.hasMore===false&&v?.status==='PENDING'&&v.organizationId===profile.id&&isId(v.id)?v.id:null;
}
export function validEvidenceContent(content:string){return !!content.trim()&&new TextEncoder().encode(content).length<=16384&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ufffd]/u.test(content);}
export async function submitEvidence(scope:string,organizationId:string,verificationId:string,expectedUpdatedAt:string,documentType:EvidenceType,content:string,confirmed:boolean,signal?:AbortSignal){
 const fail=():never=>{throw createInvalidResponseError();};
 if(!scope.trim()||!isId(organizationId)||!isId(verificationId)||!validDate(expectedUpdatedAt)||!evidenceTypes.includes(documentType)||!validEvidenceContent(content)||confirmed!==true)return fail();
 const raw=await request(`/me/organizations/${organizationId}/verifications/evidence`,scope,'POST',{verificationId,expectedUpdatedAt,documentType,content,publicInstitutionalMaterial:true},signal);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail();
 const r=raw as Record<string,unknown>;
 if(r.organizationId!==organizationId||r.verificationId!==verificationId||!isId(r.documentId)||typeof r.documentId!=='string'||!validDate(r.expectedUpdatedAt)||Date.parse(r.expectedUpdatedAt)<=Date.parse(expectedUpdatedAt))return fail();
 return {documentId:r.documentId,expectedUpdatedAt:r.expectedUpdatedAt};
}
