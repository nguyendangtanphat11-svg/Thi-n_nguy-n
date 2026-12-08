import type {PrincipalFacts,OrganizationFacts,MembershipFacts,VerificationFacts} from '../organizations/foundation.types.js';
import {isCurrentVerification} from '../organizations/foundation.policy.js';
import {canReadManagedCampaigns} from './campaign-draft.policy.js';
export const CAMPAIGN_PROGRESS_WRITE_ENABLED = false as const;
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
 if(!canReadCampaignProgress(p,o,m,c)||o.status!=='APPROVED'||!isCurrentVerification(ov,now)||!isCurrentVerification(cv,now))return false;
 const start=c.startsAt.getTime(),end=c.endsAt.getTime(),t=now.getTime();
 if(![start,end,t].every(Number.isFinite)||end<=start)return false;
 if(kind==='UPDATE')return c.status==='ACTIVE'&&t>=start&&t<end;
 if(kind==='REPORT')return c.status==='COMPLETED'&&t>=end;
 return false;
}
