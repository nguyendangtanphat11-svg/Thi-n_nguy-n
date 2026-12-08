import { campaignHttpEnabled } from './campaign-http.config.js';
import { organizationTestApprovalEnabled, ORGANIZATION_APPROVAL_TEST_DATABASE } from '../organizations/organization-http.config.js';
import { sha256, MAX_EVIDENCE_DOCUMENTS } from '../organizations/private-evidence.policy.js';
export const CAMPAIGN_EVIDENCE_TYPES=['PUBLIC_CAMPAIGN_PLAN','PUBLIC_SAFETY_PLAN'] as const;
export const CAMPAIGN_EVIDENCE_TEST_DATABASE=ORGANIZATION_APPROVAL_TEST_DATABASE;
export function campaignEvidenceTestEnabled(env:Record<string,string|undefined>):boolean {
 return campaignHttpEnabled(env)&&organizationTestApprovalEnabled(env)&&env.CAMPAIGN_EVIDENCE_TEST_ENABLED==='true';
}
export function validCampaignEvidenceType(x:string):boolean{return CAMPAIGN_EVIDENCE_TYPES.some(t=>t===x);}
export function campaignEvidenceDigest(org:string,campaign:string,verification:string,version:string,items:readonly {id:string;documentType:string;digest:string}[]):string {
 if(!items.length||items.length>MAX_EVIDENCE_DOCUMENTS||new Set(items.map(i=>i.id)).size!==items.length||items.some(i=>!validCampaignEvidenceType(i.documentType)||!(/^[1-9][0-9]*$/).test(i.id)||!(/^[a-f0-9]{64}$/).test(i.digest)))throw new Error('INVALID_CAMPAIGN_EVIDENCE');
 return sha256(JSON.stringify(['CAMPAIGN_EVIDENCE_V1',org,campaign,verification,version,[...items].sort((a,b)=>a.id.localeCompare(b.id)).map(i=>[i.id,i.documentType,i.digest])]));
}
export function approvalExpiry(now:Date,startsAt:Date,endsAt:Date,orgExpiry:Date|null):Date|null {
 const t=now.getTime(),start=startsAt.getTime(),end=endsAt.getTime();
 const expiry=Math.min(t+90*86400000,orgExpiry===null?Infinity:orgExpiry.getTime());
 return [t,start,end,expiry].every(Number.isFinite)&&start>=t&&end>start&&expiry>=end&&expiry>t?new Date(expiry):null;
}
