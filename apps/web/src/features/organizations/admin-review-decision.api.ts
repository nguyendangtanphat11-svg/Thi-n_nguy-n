import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import type {ReviewKey} from './admin-organization-review.api';
export const rejectionReasons=['INSUFFICIENT_EVIDENCE','INCONSISTENT_INFORMATION','OUT_OF_SCOPE'] as const;
export type RejectionReason=typeof rejectionReasons[number];
export const rejectionLabels:Record<RejectionReason,string>={INSUFFICIENT_EVIDENCE:'Minh chứng chưa đầy đủ',INCONSISTENT_INFORMATION:'Thông tin không nhất quán',OUT_OF_SCOPE:'Không thuộc phạm vi xác minh'};
export function isRejectionReason(v:unknown):v is RejectionReason{return typeof v==='string'&&rejectionReasons.some(r=>r===v);}
const fail=():never=>{throw createInvalidResponseError();};
function canonicalDate(v:unknown):v is string{return typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;}
export async function rejectReview(scope:string,key:ReviewKey,expectedUpdatedAt:string,reason:RejectionReason,signal?:AbortSignal):Promise<{id:string;status:'REJECTED';reason:RejectionReason;reviewedAt:string}>{
 if(typeof scope!=='string'||!scope.trim()||!key||!isId(key.organizationId)||!isId(key.verificationId)||!canonicalDate(expectedUpdatedAt)||!isRejectionReason(reason))return fail();
 let path:string;
 if(key.kind==='organization')path=`/admin/organizations/review/${key.organizationId}/decision`;
 else if(key.kind==='campaign'&&isId(key.campaignId))path=`/admin/campaigns/review/${key.organizationId}/${key.campaignId}/decision`;
 else return fail();
 const raw=await request(path,scope,'POST',{verificationId:key.verificationId,expectedUpdatedAt,decision:'REJECTED',reason},signal);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail();
 const r=raw as Record<string,unknown>;
 if(r.id!==key.verificationId||r.status!=='REJECTED'||r.reason!==reason||!canonicalDate(r.reviewedAt)||!canonicalDate(r.createdAt)||Date.parse(r.reviewedAt)<Date.parse(r.createdAt)||r.expiresAt!==null)return fail();
 if(key.kind==='organization'?r.organizationId!==key.organizationId:r.campaignId!==key.campaignId)return fail();
 return {id:key.verificationId,status:'REJECTED',reason,reviewedAt:r.reviewedAt};
}
