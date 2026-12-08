import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import { profileTransaction, lockOrganization, assertOne } from '../organizations/profile.repository.js';
import { latestVerification } from '../organizations/verification.repository.js';
import { canSubmitVerification, isCurrentVerification } from '../organizations/foundation.policy.js';
import { EVIDENCE_PROVIDER, MAX_EVIDENCE_DOCUMENTS, validEvidenceKey, evidenceBytes } from '../organizations/private-evidence.policy.js';
import { readPrivateEvidence, writePrivateEvidence } from '../organizations/private-evidence.storage.js';
import { campaignIdSchema } from './campaign.validator.js';
import { managedContext, managedCampaign, assertDraftEligible, type CampaignRow } from './campaign.repository.js';
import { latestCampaignVerification, reviewerInvolved, touchCampaignVerification } from './campaign-verification.repository.js';
import { canReadCampaignReviewQueue, canReviewCampaignVerification } from './campaign-verification.policy.js';
import { isCampaignCategoryEligible, validCampaignWindow } from './campaign.policy.js';
import { CAMPAIGN_EVIDENCE_TYPES, CAMPAIGN_EVIDENCE_TEST_DATABASE, campaignEvidenceTestEnabled, validCampaignEvidenceType, campaignEvidenceDigest, approvalExpiry } from './campaign-evidence-test.policy.js';
const version=z.iso.datetime({precision:3});
const submitSchema=z.strictObject({verificationId:campaignIdSchema,expectedUpdatedAt:version,documentType:z.enum(CAMPAIGN_EVIDENCE_TYPES),content:z.string().min(1).max(16384),publicInstitutionalMaterial:z.literal(true)});
const inspectSchema=z.strictObject({expectedUpdatedAt:version});
const approveSchema=z.strictObject({verificationId:campaignIdSchema,expectedUpdatedAt:version,evidenceDigest:z.string().regex(/^[a-f0-9]{64}$/),independentlyVerified:z.literal(true)});
async function assertTest(tx:Prisma.TransactionClient){
 if(!campaignEvidenceTestEnabled(process.env))throw new CommunityError('FORBIDDEN');
 const rows=await tx.$queryRaw<{database_name:string|null}[]>`SELECT DATABASE() AS database_name`;
 if(rows.length!==1||rows[0]?.database_name!==CAMPAIGN_EVIDENCE_TEST_DATABASE)throw new CommunityError('FORBIDDEN');
}
async function lastId(tx:Prisma.TransactionClient){
 const rows=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
 const id=rows[0]?.id;if(!id||!/^[1-9][0-9]*$/.test(id))throw new CommunityError('CONFLICT');return BigInt(id);
}
async function audit(tx:Prisma.TransactionClient,actor:bigint,org:bigint,campaign:bigint,v:bigint,action:string,digest?:string){
 const details=JSON.stringify({organizationId:String(org),verificationId:String(v),...(digest?{evidenceDigest:digest}:{})});
 assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actor},'CAMPAIGN',${campaign},${action},${details})`);
}
function pending(row:CampaignRow,v:{id:bigint;status:string}|null,id:bigint,expected:string){
 if(row.status!=='PENDING'||!v||v.status!=='PENDING'||v.id!==id||row.updated_at.toISOString()!==expected)throw new CommunityError('CONFLICT');
}
async function snapshot(tx:Prisma.TransactionClient,org:bigint,campaign:bigint,v:bigint,updatedAt:Date){
 const rows=await tx.verification_documents.findMany({where:{campaign_verification_id:v},orderBy:{id:'asc'},take:MAX_EVIDENCE_DOCUMENTS+1,select:{id:true,document_type:true,verification_id:true,organization_verification_id:true,campaign_verification_id:true,media_files:{select:{storage_provider:true,storage_key:true,mime_type:true,visibility:true,status:true,deleted_at:true,file_size:true}}}});
 if(!rows.length||rows.length>MAX_EVIDENCE_DOCUMENTS)throw new CommunityError('CONFLICT');
 const items=[];
 for(const row of rows){const m=row.media_files;
  if(row.campaign_verification_id!==v||row.verification_id!==null||row.organization_verification_id!==null||!validCampaignEvidenceType(row.document_type)||m.storage_provider!==EVIDENCE_PROVIDER||m.visibility!=='PRIVATE'||m.status!=='PENDING'||m.deleted_at!==null||m.mime_type!=='text/plain'||!validEvidenceKey(m.storage_key))throw new CommunityError('CONFLICT');
  const file=await readPrivateEvidence(m.storage_key,m.file_size).catch(()=>{throw new CommunityError('CONFLICT');});
  items.push({id:String(row.id),documentType:row.document_type,content:file.content,digest:file.digest});
 }
 return {items,digest:campaignEvidenceDigest(String(org),String(campaign),String(v),updatedAt.toISOString(),items)};
}
export function submitCampaignEvidenceTest(actor:CommunityActor,orgId:bigint,id:bigint,input:unknown){
 const x=submitSchema.parse(input);try{evidenceBytes(x.content);}catch{throw new CommunityError('INVALID_REQUEST_BODY');}
 return profileTransaction(actor,async(tx,p)=>{
  await assertTest(tx);if(!canSubmitVerification(p))throw new CommunityError('FORBIDDEN');
  const c=await managedContext(tx,p,orgId),row=await managedCampaign(tx,orgId,id),v=await latestCampaignVerification(tx,id);
  pending(row,v,BigInt(x.verificationId),x.expectedUpdatedAt);
  if(!v||row.area_id===null||c.m?.memberRole!=='OWNER')throw new CommunityError('FORBIDDEN');
  await assertDraftEligible(tx,p,c,{categoryId:String(row.category_id),areaId:String(row.area_id),startsAt:row.starts_at.toISOString(),endsAt:row.ends_at.toISOString()});
  if(await tx.verification_documents.count({where:{campaign_verification_id:v.id}})>=MAX_EVIDENCE_DOCUMENTS)throw new CommunityError('CONFLICT');
  const file=await writePrivateEvidence(x.content);
  assertOne(await tx.$executeRaw`INSERT INTO media_files (uploaded_by,original_name,storage_key,storage_provider,mime_type,file_size,visibility,status) VALUES (${p.userId},'campaign-evidence.txt',${file.key},${EVIDENCE_PROVIDER},'text/plain',${file.size},'PRIVATE','PENDING')`);
  const mediaId=await lastId(tx);
  assertOne(await tx.$executeRaw`INSERT INTO verification_documents (campaign_verification_id,media_id,document_type) VALUES (${v.id},${mediaId},${x.documentType})`);
  const documentId=await lastId(tx);
  await touchCampaignVerification(tx,orgId,id,row.updated_at,'PENDING');await audit(tx,p.userId,orgId,id,v.id,'CAMPAIGN_EVIDENCE_ATTACH');
  return {organizationId:String(orgId),campaignId:String(id),verificationId:String(v.id),documentId:String(documentId),expectedUpdatedAt:(await managedCampaign(tx,orgId,id)).updated_at.toISOString()};
 });
}
export function inspectCampaignEvidenceTest(actor:CommunityActor,orgId:bigint,id:bigint,vId:bigint,input:unknown){
 const x=inspectSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  await assertTest(tx);if(!canReadCampaignReviewQueue(p))throw new CommunityError('FORBIDDEN');
  const org=await lockOrganization(tx,orgId),row=await managedCampaign(tx,orgId,id),v=await latestCampaignVerification(tx,id);
  if(!v||!canReviewCampaignVerification(p,{id:org.id,createdBy:org.created_by,status:org.status},row.status,v.status,await reviewerInvolved(tx,orgId,id,p.userId)))throw new CommunityError('NOT_FOUND');
  pending(row,v,vId,x.expectedUpdatedAt);
  const s=await snapshot(tx,orgId,id,v.id,row.updated_at);await audit(tx,p.userId,orgId,id,v.id,'CAMPAIGN_EVIDENCE_INSPECT',s.digest);
  return {organizationId:String(orgId),campaignId:String(id),verificationId:String(v.id),expectedUpdatedAt:x.expectedUpdatedAt,...s};
 });
}
export function approveCampaignEvidenceTest(actor:CommunityActor,orgId:bigint,id:bigint,input:unknown){
 const x=approveSchema.parse(input);if(x.independentlyVerified!==true)throw new CommunityError('FORBIDDEN');
 return profileTransaction(actor,async(tx,p)=>{
  await assertTest(tx);if(!canReadCampaignReviewQueue(p))throw new CommunityError('FORBIDDEN');
  const org=await lockOrganization(tx,orgId),row=await managedCampaign(tx,orgId,id),v=await latestCampaignVerification(tx,id);
  if(!v||!canReviewCampaignVerification(p,{id:org.id,createdBy:org.created_by,status:org.status},row.status,v.status,await reviewerInvolved(tx,orgId,id,p.userId)))throw new CommunityError('NOT_FOUND');
  pending(row,v,BigInt(x.verificationId),x.expectedUpdatedAt);
  const now=new Date(),ov=await latestVerification(tx,orgId);
  if(org.status!=='APPROVED'||!ov||!isCurrentVerification({status:ov.status,reviewedAt:ov.reviewed_at,expiresAt:ov.expires_at},now)||row.area_id===null||row.area_id!==org.area_id||!validCampaignWindow(row.starts_at,row.ends_at,now))throw new CommunityError('CONFLICT');
  const area=await tx.administrative_areas.findFirst({where:{id:row.area_id,is_active:true},select:{id:true}});
  const category=await tx.campaign_categories.findUnique({where:{id:row.category_id},select:{name:true,is_active:true}});
  const expiry=approvalExpiry(now,row.starts_at,row.ends_at,ov.expires_at);
  if(!area||!isCampaignCategoryEligible(category)||!expiry)throw new CommunityError('CONFLICT');
  const s=await snapshot(tx,orgId,id,v.id,row.updated_at);
  if(!CAMPAIGN_EVIDENCE_TYPES.every(t=>s.items.some(i=>i.documentType===t))||s.digest!==x.evidenceDigest)throw new CommunityError('CONFLICT');
  const prior=await tx.audit_logs.findFirst({where:{actor_id:p.userId,entity_type:'CAMPAIGN',entity_id:id,action:'CAMPAIGN_EVIDENCE_INSPECT',details:{path:'$.evidenceDigest',equals:s.digest}},select:{id:true}});
  if(!prior)throw new CommunityError('FORBIDDEN');
  assertOne(await tx.$executeRaw`UPDATE campaign_verifications SET status='APPROVED',reviewed_by=${p.userId},reviewed_at=${now},expires_at=${expiry} WHERE id=${v.id} AND campaign_id=${id} AND status='PENDING'`);
  assertOne(await tx.$executeRaw`UPDATE campaigns SET status='APPROVED',updated_at=GREATEST(CURRENT_TIMESTAMP(3),updated_at+INTERVAL 1000 MICROSECOND) WHERE id=${id} AND organization_id=${orgId} AND status='PENDING' AND updated_at=${row.updated_at}`);
  await audit(tx,p.userId,orgId,id,v.id,'CAMPAIGN_VERIFICATION_APPROVE',s.digest);
  return {organizationId:String(orgId),campaignId:String(id),verificationId:String(v.id),status:'APPROVED',expiresAt:expiry.toISOString()};
 });
}
