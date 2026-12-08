import {canSubmitVerification,canReviewVerification} from '../organizations/foundation.policy.js';
import type {PrincipalFacts,OrganizationFacts,MembershipFacts} from '../organizations/foundation.types.js';
import {canReadManagedCampaigns} from './campaign-draft.policy.js';
export const CAMPAIGN_APPROVAL_ENABLED=false as const;
export function canSubmitCampaignVerification(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,status:string,prior:boolean){
 return o.status==='APPROVED' && status==='PENDING' && !prior && canSubmitVerification(p) && canReadManagedCampaigns(p,o,m);
}
export function canReadCampaignReviewQueue(p:PrincipalFacts){
 return p.active===true && p.emailVerified===true && p.userId>0n && p.roles.includes('ADMIN') && p.permissions.includes('verification.review') && p.mfaVerified===true;
}
export function canReviewCampaignVerification(p:PrincipalFacts,o:OrganizationFacts,status:string,verificationStatus:string,involved:boolean){
 return canReadCampaignReviewQueue(p) && !involved && status==='PENDING' && verificationStatus==='PENDING' && canReviewVerification(p,[o.createdBy]);
}
export function campaignSnapshotMatches(id:bigint,expectedId:bigint,version:Date,expectedVersion:string){
 return id===expectedId && Number.isFinite(version.getTime()) && version.toISOString()===expectedVersion;
}
