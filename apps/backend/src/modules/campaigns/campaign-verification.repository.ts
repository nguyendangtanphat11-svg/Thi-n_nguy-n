import type {Prisma} from '../../generated/prisma/client.js';
import {CommunityError} from '../../errors/community.error.js';
import {assertOne} from '../organizations/profile.repository.js';
export const campaignVerificationSelection={id:true,campaign_id:true,status:true,created_at:true,reviewed_at:true,expires_at:true,review_note:true} as const;
export type CampaignVerificationRow=Prisma.campaign_verificationsGetPayload<{select:typeof campaignVerificationSelection}>;
export function latestCampaignVerification(tx:Prisma.TransactionClient,id:bigint){
 return tx.campaign_verifications.findFirst({where:{campaign_id:id},orderBy:{id:'desc'},select:campaignVerificationSelection});
}
export async function insertCampaignVerification(tx:Prisma.TransactionClient,id:bigint){
 assertOne(await tx.$executeRaw`INSERT INTO campaign_verifications (campaign_id,status) VALUES (${id},'PENDING')`);
 const rows=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
 const key=rows[0]?.id;
 if(!key||!/^[1-9][0-9]*$/.test(key))throw new CommunityError('CONFLICT');
 return BigInt(key);
}
export async function touchCampaignVerification(tx:Prisma.TransactionClient,org:bigint,id:bigint,version:Date,status:'PENDING'|'REJECTED'){
 assertOne(await tx.$executeRaw`UPDATE campaigns SET status=${status},updated_at=GREATEST(CURRENT_TIMESTAMP(3),updated_at+INTERVAL 1000 MICROSECOND) WHERE id=${id} AND organization_id=${org} AND status='PENDING' AND updated_at=${version}`);
}
export async function recordCampaignVerification(tx:Prisma.TransactionClient,actor:bigint,id:bigint,v:bigint,action:'SUBMIT'|'REJECT'){
 const details=JSON.stringify({verificationId:String(v)});
 assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actor},'CAMPAIGN',${id},${'CAMPAIGN_VERIFICATION_'+action},${details})`);
}
export async function reviewerInvolved(tx:Prisma.TransactionClient,org:bigint,id:bigint,user:bigint){
 return Boolean(await tx.organization_members.findFirst({where:{organization_id:org,user_id:user},select:{id:true}})) || Boolean(await tx.audit_logs.findFirst({where:{entity_type:'CAMPAIGN',entity_id:id,actor_id:user,action:{in:['CAMPAIGN_CREATE','CAMPAIGN_EDIT','CAMPAIGN_VERIFICATION_SUBMIT']}},select:{id:true}}));
}
export function pendingCampaignReviewIds(tx:Prisma.TransactionClient,user:bigint,before:bigint|null,limit:number){
 return tx.$queryRaw<{id:bigint}[]>`SELECT v.id FROM campaign_verifications v JOIN campaigns c ON c.id=v.campaign_id JOIN organizations o ON o.id=c.organization_id
 WHERE v.status='PENDING' AND c.status='PENDING' AND (${before} IS NULL OR v.id<${before}) AND o.created_by<>${user}
 AND NOT EXISTS (SELECT 1 FROM campaign_verifications newer WHERE newer.campaign_id=c.id AND newer.id>v.id)
 AND NOT EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id=o.id AND m.user_id=${user})
 AND NOT EXISTS (SELECT 1 FROM audit_logs a WHERE a.entity_type='CAMPAIGN' AND a.entity_id=c.id AND a.actor_id=${user} AND a.action IN ('CAMPAIGN_CREATE','CAMPAIGN_EDIT','CAMPAIGN_VERIFICATION_SUBMIT'))
 ORDER BY v.id DESC LIMIT ${limit+1}`;
}
