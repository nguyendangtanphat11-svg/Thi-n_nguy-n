import type {Prisma} from '../../generated/prisma/client.js';
import {CommunityError} from '../../errors/community.error.js';
import {assertOne} from '../organizations/profile.repository.js';
import {CAMPAIGN_PROGRESS_WRITE_ENABLED} from './campaign-progress.policy.js';
import {encodeProgressEntry, type ProgressEntry} from './campaign-progress.dto.js';

export const campaignReportSelection={id:true,campaign_id:true,content:true,created_at:true} as const;
export function campaignReportPage(tx:Prisma.TransactionClient,campaignId:bigint,q:{beforeId?:string;limit:number}){
 if(campaignId<=0n||!Number.isInteger(q.limit)||q.limit<1||q.limit>50)throw new CommunityError('CONFLICT');
 if(q.beforeId!==undefined&&(!/^[1-9][0-9]{0,19}$/.test(q.beforeId)||BigInt(q.beforeId)>18446744073709551615n))throw new CommunityError('CONFLICT');
 return tx.campaign_reports.findMany({where:{campaign_id:campaignId,...(q.beforeId!==undefined&&{id:{lt:BigInt(q.beforeId)}})},select:campaignReportSelection,orderBy:{id:'desc'},take:q.limit+1});
}
export function campaignReportRow(tx:Prisma.TransactionClient,campaignId:bigint,reportId:bigint){
 return tx.campaign_reports.findFirst({where:{campaign_id:campaignId,id:reportId},select:campaignReportSelection});
}
// Future internal use only: caller must hold organization lock and re-check eligibility.
export async function appendCampaignReport(tx:Prisma.TransactionClient,campaignId:bigint,actorId:bigint,entry:Extract<ProgressEntry,{kind:'REPORT'}>){
 if(!CAMPAIGN_PROGRESS_WRITE_ENABLED)throw new CommunityError('FORBIDDEN');
 if(campaignId<=0n||actorId<=0n||entry.kind!=='REPORT')throw new CommunityError('CONFLICT');
 const content=encodeProgressEntry(entry);
 assertOne(await tx.$executeRaw`INSERT INTO campaign_reports (campaign_id,author_id,content) VALUES (${campaignId},${actorId},${content})`);
 const ids=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
 const id=ids[0]?.id;
 if(!id||!/^[1-9][0-9]{0,19}$/.test(id)||BigInt(id)>18446744073709551615n)throw new CommunityError('CONFLICT');
 const row=await campaignReportRow(tx,campaignId,BigInt(id));
 if(!row||row.content!==content)throw new CommunityError('CONFLICT');
 return row;
}
export async function auditCampaignReport(tx:Prisma.TransactionClient,actorId:bigint,organizationId:bigint,campaignId:bigint,reportId:bigint){
 if(!CAMPAIGN_PROGRESS_WRITE_ENABLED)throw new CommunityError('FORBIDDEN');
 const details=JSON.stringify({organizationId:String(organizationId),reportId:String(reportId)});
 assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actorId},'CAMPAIGN',${campaignId},'CAMPAIGN_REPORT_CREATE',${details})`);
}
