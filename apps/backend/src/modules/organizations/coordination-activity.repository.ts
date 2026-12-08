import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import { CAMPAIGN_STATUSES } from './foundation.constants.js';
import { belongsToCoordinationCampaign, validCoordinationId } from './coordination.policy.js';

export interface CoordinationPage { limit:number; beforeId?:bigint|string|undefined }
export interface CampaignPage extends CoordinationPage { status?:string|undefined }
export interface TaskPage extends CoordinationPage { campaignId?:bigint|string|undefined }
const campaignSelect={id:true,organization_id:true,status:true} as const;
const taskSelect={id:true,title:true,status:true,starts_at:true,ends_at:true,organization_id:true,campaign_id:true,support_request_id:true,campaigns:{select:campaignSelect}} as const;
function checkedId(id:bigint|string):bigint{
 let value:bigint;
 try {value=BigInt(id);} catch {throw new CommunityError('NOT_FOUND');}
 if(!validCoordinationId(value))throw new CommunityError('NOT_FOUND');
 return value;
}
function bounds(orgId:bigint,q:CoordinationPage){
 checkedId(orgId);
 if(!Number.isInteger(q.limit)||q.limit<1||q.limit>50)throw new CommunityError('CONFLICT');
 return q.beforeId===undefined?{}:{id:{lt:checkedId(q.beforeId)}};
}
export async function coordinationCampaignPage(tx:Prisma.TransactionClient,orgId:bigint,q:CampaignPage){
 const cursor=bounds(orgId,q);
 if(q.status!==undefined&&!CAMPAIGN_STATUSES.some(s=>s===q.status))throw new CommunityError('CONFLICT');
 return tx.campaigns.findMany({where:{organization_id:orgId,status:q.status??{in:[...CAMPAIGN_STATUSES]},...cursor},select:campaignSelect,orderBy:{id:'desc'},take:q.limit+1});
}
export async function requireCoordinationCampaign(tx:Prisma.TransactionClient,orgId:bigint,id:bigint|string){
 const campaignId=checkedId(id);
 checkedId(orgId);
 const row=await tx.campaigns.findFirst({where:{id:campaignId,organization_id:orgId},select:campaignSelect});
 if(!row||row.id!==campaignId||!belongsToCoordinationCampaign(orgId,row))throw new CommunityError('NOT_FOUND');
 return row;
}
export async function coordinationVolunteerPage(tx:Prisma.TransactionClient,orgId:bigint,q:TaskPage){
 const cursor=bounds(orgId,q);
 const linked:Prisma.volunteer_tasksWhereInput={
  campaign_id:q.campaignId===undefined?{not:null}:checkedId(q.campaignId),
  campaigns:{is:{organization_id:orgId,status:{in:[...CAMPAIGN_STATUSES]}}},
  OR:[{organization_id:null},{organization_id:orgId}],
 };
 const where:Prisma.volunteer_tasksWhereInput={support_request_id:null,...cursor,
  OR:q.campaignId===undefined?[{campaign_id:null,organization_id:orgId},linked]:[linked]};
 return tx.volunteer_tasks.findMany({where,select:taskSelect,orderBy:{id:'desc'},take:q.limit+1});
}
