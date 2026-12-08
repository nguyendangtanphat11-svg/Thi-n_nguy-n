import { CAMPAIGN_STATUSES, ORGANIZATION_MEMBER_STATUSES } from './foundation.constants.js';
import { coordinationTaskScope, belongsToCoordinationCampaign, validCoordinationId, type CoordinationTaskFacts, type CoordinationCampaignFacts } from './coordination.policy.js';
export interface CoordinationCountRow { status:string; _count:{_all:number} }
function summarize<K extends string>(rows:readonly CoordinationCountRow[],allowed:readonly K[]) {
  const byStatus=Object.fromEntries(allowed.map(s=>[s,0])) as Record<K,number>;
  const seen=new Set<string>();let total=0,unknown=0;
  for(const r of rows){
    const n=r._count._all;
    if(seen.has(r.status)||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(total+n))throw new Error('Invalid coordination counts');
    seen.add(r.status);total+=n;
    const key=allowed.find(s=>s===r.status);if(key===undefined)unknown+=n;else byStatus[key]=n;
  }
  return {total,byStatus,unknown};
}
export function coordinationSummaryDto(orgId:bigint,members:readonly CoordinationCountRow[],campaigns:readonly CoordinationCountRow[]){
  if(!validCoordinationId(orgId))throw new Error('Invalid organization');
  return {organizationId:String(orgId),members:summarize(members,ORGANIZATION_MEMBER_STATUSES),campaigns:summarize(campaigns,CAMPAIGN_STATUSES)};
}
export function coordinationCampaignDto(orgId:bigint,c:CoordinationCampaignFacts){
  if(!belongsToCoordinationCampaign(orgId,c))throw new Error('Invalid campaign scope');
  return {organizationId:String(orgId),campaignId:String(c.id),status:c.status};
}
export function coordinationTaskDto(orgId:bigint,t:CoordinationTaskFacts,c:CoordinationCampaignFacts|null){
  const scope=coordinationTaskScope(orgId,t,c);
  if(!scope)throw new Error('Invalid volunteer task scope');
  return {organizationId:String(orgId),taskId:String(t.id),campaignId:t.campaign_id===null?null:String(t.campaign_id),scope};
}
