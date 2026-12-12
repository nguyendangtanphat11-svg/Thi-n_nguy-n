import type {PrincipalFacts,OrganizationFacts,MembershipFacts,VerificationFacts} from '../organizations/foundation.types.js';
import {isCurrentVerification} from '../organizations/foundation.policy.js';
import {canReadManagedCampaigns} from './campaign-draft.policy.js';
import type {RegistrationContext} from './campaign-registration.policy.js';
export const CAMPAIGN_PROGRESS_WRITE_ENABLED = false as const;

// PROD-03.2C.3C
export function campaignProgressWriteEnabled():boolean{

 if(process.env.NODE_ENV==='production'){

  return (
   process.env.PROD_ORGANIZATION_TRANSACTION_ENABLED==='true' &&
   process.env.PROD_ORGANIZATION_API_ENABLED==='true' &&
   process.env.CAMPAIGN_MANAGEMENT_ENABLED==='true' &&
   process.env.PROD_CAMPAIGN_API_ENABLED==='true' &&
   process.env.CAMPAIGN_PROGRESS_ENABLED==='true' &&
   process.env.PROD_CAMPAIGN_PROGRESS_READ_ENABLED==='true' &&
   process.env.PROD_CAMPAIGN_PROGRESS_WRITE_ENABLED==='true'
  );

 }

 return CAMPAIGN_PROGRESS_WRITE_ENABLED;
}
export const CAMPAIGN_PROGRESS_PUBLIC_ENABLED = false as const;
export const PROGRESS_KINDS = ['UPDATE','REPORT'] as const;
export type ProgressKind = typeof PROGRESS_KINDS[number];
export interface ProgressCampaignFacts {
 id:bigint; organizationId:bigint; status:string; startsAt:Date; endsAt:Date;
}
export function canReadCampaignProgress(p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,c:ProgressCampaignFacts):boolean {
 return c.id>0n && c.organizationId===o.id && canReadManagedCampaigns(p,o,m);
}
// Eligibility only. Future write service must also enforce the hard gate, lock the organization,
// re-read both verifications, campaign and membership, and audit within one transaction.
export function eligibleForProgressEntry(kind:ProgressKind,p:PrincipalFacts,o:OrganizationFacts,m:MembershipFacts|null,c:ProgressCampaignFacts,ov:VerificationFacts|null,cv:VerificationFacts|null,now:Date):boolean {
 if(
  !canReadCampaignProgress(p,o,m,c)||
  p.roles.includes('ADMIN')||
  o.status!=='APPROVED'||
  !isCurrentVerification(ov,now)
 )return false;

 const start=c.startsAt.getTime();
 const end=c.endsAt.getTime();
 const t=now.getTime();

 if(![start,end,t].every(Number.isFinite)||end<=start)return false;

 if(kind==='UPDATE'){
  return c.status==='ACTIVE'&&
   t>=start&&t<end&&
   isCurrentVerification(cv,now);
 }

 if(kind==='REPORT'){
  // Campaign verification normally expires at endsAt.
  // Check its historical validity without extending it.
  return c.status==='COMPLETED'&&
   t>=end&&
   isCurrentVerification(cv,new Date(end-1));
 }
 return false;
}

export function canWriteCampaignProgress(kind:ProgressKind,p:PrincipalFacts,m:MembershipFacts|null,ctx:RegistrationContext):boolean {
 return campaignProgressWriteEnabled()&&ctx.areaAndCategoryEligible&&eligibleForProgressEntry(
  kind,p,ctx.organization,m,ctx.campaign,ctx.organizationVerification,ctx.campaignVerification,ctx.now,
 );
}
