import type {PrincipalFacts, OrganizationFacts, MembershipFacts, VerificationFacts} from '../organizations/foundation.types.js';
import {isCurrentVerification} from '../organizations/foundation.policy.js';
import {canReadManagedCampaigns} from './campaign-draft.policy.js';
import {canReadCampaignReviewQueue, CAMPAIGN_APPROVAL_ENABLED} from './campaign-verification.policy.js';
export const LIFECYCLE_ACTIONS=['START','COMPLETE','CANCEL','SUSPEND'] as const;
export type LifecycleAction=typeof LIFECYCLE_ACTIONS[number];
export type LifecycleTarget='ACTIVE'|'COMPLETED'|'CANCELLED'|'SUSPENDED';
export interface LifecycleFacts {
 status:string; startsAt:Date; endsAt:Date; now:Date;
 latestVerificationStatus:string|null; hasOpenDependencies:boolean;
 organizationVerification:VerificationFacts|null; campaignVerification:VerificationFacts|null;
 areaAndCategoryEligible:boolean;
}
export function lifecycleTarget(action:LifecycleAction,p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,f:LifecycleFacts):LifecycleTarget|null {
 if(action==='SUSPEND') return canReadCampaignReviewQueue(p)&&['APPROVED','ACTIVE'].includes(f.status)?'SUSPENDED':null;
 if(!canReadManagedCampaigns(p,o,m))return null;
 if(action==='CANCEL') {
  if(f.hasOpenDependencies||f.latestVerificationStatus==='PENDING')return null;
  return (f.status==='PENDING'&&f.latestVerificationStatus===null)||['APPROVED','ACTIVE','SUSPENDED'].includes(f.status)?'CANCELLED':null;
 }
 const start=f.startsAt.getTime(),end=f.endsAt.getTime(),now=f.now.getTime();
 if(![start,end,now].every(Number.isFinite)||end<=start)return null;
 if(action==='COMPLETE')return f.status==='ACTIVE'&&now>=end&&!f.hasOpenDependencies&&f.latestVerificationStatus!=='PENDING'?'COMPLETED':null;
 if(action==='START') {
  return CAMPAIGN_APPROVAL_ENABLED && f.status==='APPROVED'&&o.status==='APPROVED'&&start<=now&&now<end&&f.areaAndCategoryEligible&&isCurrentVerification(f.organizationVerification,f.now)&&isCurrentVerification(f.campaignVerification,f.now)?'ACTIVE':null;
 }
 return null;
}
