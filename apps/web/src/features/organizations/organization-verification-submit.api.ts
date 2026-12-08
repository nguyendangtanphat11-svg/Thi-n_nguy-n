import {request,isId} from '../community/workspace-api';
import {createInvalidResponseError} from '../../services/api-error';
import type {OrganizationProfile} from './organization-api.types';
import {parseVerificationHistory,type VerificationHistory} from './organization-verification-read.api';
export function canSubmitOrganizationProfile(profile:OrganizationProfile,history:VerificationHistory|null,canSubmit:boolean):boolean {
 // ORG-008.4B

 if(
  !canSubmit||
  !isId(profile.id)||
  !isId(profile.areaId)||
  !history||
  history.hasMore
 )return false;

 return (
  profile.status==='PENDING'&&
  history.items.length===0
 )||(
  profile.status==='REJECTED'&&
  history.items[0]?.status==='REJECTED'&&
  history.items[0]?.organizationId===profile.id
 );
}
export async function submitOrganizationVerification(scope:string,id:string,expectedUpdatedAt:string,signal?:AbortSignal){
 if(!scope.trim()||!isId(id)||typeof expectedUpdatedAt!=='string'||!Number.isFinite(Date.parse(expectedUpdatedAt))||new Date(expectedUpdatedAt).toISOString()!==expectedUpdatedAt)throw createInvalidResponseError();
 const raw=await request(`/me/organizations/${id}/verifications`,scope,'POST',{expectedUpdatedAt},signal);
 const row=parseVerificationHistory({items:[raw],hasMore:false},id).items[0];
 if(!row||row.status!=='PENDING'||row.reviewedAt!==null||row.expiresAt!==null||row.reason!==null)throw createInvalidResponseError();
 return row;
}
