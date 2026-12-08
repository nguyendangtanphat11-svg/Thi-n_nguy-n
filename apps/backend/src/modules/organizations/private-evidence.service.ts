import { organizationProductionApprovalEnabled } from "./organization-http.config.js";
import {insertNotification as insertOrganizationNotice}
 from '../notifications/notification.repository.js';
import { z } from 'zod';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { profileTransaction, lockOrganization, ownerMember, assertArea, assertOne } from './profile.repository.js';
import { latestVerification, touchOrganization } from './verification.repository.js';
import { canReadReviewQueue, canReadPendingReview } from './verification-review.policy.js';
import { canSubmitVerification } from './foundation.policy.js';
import { organizationDevelopmentApprovalEnabled, organizationTestApprovalEnabled, organizationEvidenceEnabled, organizationEvidenceDevelopmentEnabled, ORGANIZATION_APPROVAL_TEST_DATABASE } from './organization-http.config.js';
import { organizationIdSchema } from './foundation.validator.js';
import { EVIDENCE_TYPES, evidenceProvider, MAX_EVIDENCE_DOCUMENTS, validEvidenceType, validEvidenceKey, evidenceSnapshot } from './private-evidence.policy.js';
import { readPrivateEvidence, writePrivateEvidence } from './private-evidence.storage.js';
const version=z.iso.datetime({precision:3});
const attachSchema=z.strictObject({verificationId:organizationIdSchema,expectedUpdatedAt:version,
  documentType:z.enum(EVIDENCE_TYPES),content:z.string().min(1).max(16384),publicInstitutionalMaterial:z.literal(true)});
const approveSchema=z.strictObject({verificationId:organizationIdSchema,expectedUpdatedAt:version,
  evidenceDigest:z.string().regex(/^[0-9a-f]{64}$/),independentlyVerified:z.literal(true)});
// Check the actual database on the same transaction connection before evidence I/O.
async function assertEvidenceTestDatabase(tx:Prisma.TransactionClient){
  const rows=await tx.$queryRaw<{database_name:string|null}[]>`SELECT DATABASE() AS database_name`;
  if(rows.length!==1||rows[0]?.database_name!==ORGANIZATION_APPROVAL_TEST_DATABASE)throw new CommunityError('FORBIDDEN');
}

// ORG-008.3

async function assertEvidenceAccessDatabase(
 tx:Prisma.TransactionClient
){

 if (process.env.NODE_ENV === "production") {

    const rows = await tx.$queryRaw<
      { database_name: string | null }[]
    >`SELECT DATABASE() AS database_name`;

    if (
      rows.length !== 1 ||
      rows[0]?.database_name !== "community_connect"
    ) {
      throw new CommunityError("FORBIDDEN");
    }

    return;
  }

  if(!organizationEvidenceDevelopmentEnabled(process.env)){

  await assertEvidenceTestDatabase(tx);

  return;

 }

 const rows=await tx.$queryRaw<
  {database_name:string|null}[]
 >`SELECT DATABASE() AS database_name`;

 if(
  rows.length!==1||
  rows[0]?.database_name!=='community_connect'
 ){

  throw new CommunityError('FORBIDDEN');

 }

}

async function lastId(tx:Prisma.TransactionClient){
  const rows=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
  if(!rows[0]?.id||!/^[1-9][0-9]*$/.test(rows[0].id))throw new CommunityError('CONFLICT');return BigInt(rows[0].id);
}
async function audit(tx:Prisma.TransactionClient,actor:bigint,org:bigint,action:string,v:bigint,digest?:string){
  const details=JSON.stringify({verificationId:String(v),...(digest?{evidenceDigest:digest}:{})});
  assertOne(await tx.$executeRaw`INSERT INTO audit_logs (actor_id,entity_type,entity_id,action,details) VALUES (${actor},'ORGANIZATION',${org},${action},${details})`);
}
async function inspect(tx:Prisma.TransactionClient,orgId:bigint,vId:bigint,updatedAt:Date){
  const rows=await tx.verification_documents.findMany({where:{organization_verification_id:vId},orderBy:{id:'asc'},take:MAX_EVIDENCE_DOCUMENTS+1,select:{id:true,document_type:true,verification_id:true,campaign_verification_id:true,media_files:{select:{storage_provider:true,storage_key:true,mime_type:true,visibility:true,status:true,deleted_at:true,file_size:true}}}});
  if(!rows.length||rows.length>MAX_EVIDENCE_DOCUMENTS)throw new CommunityError('CONFLICT');
  const items=[];
  for(const row of rows){
    const m=row.media_files;
    if(row.verification_id!==null||row.campaign_verification_id!==null||!validEvidenceType(row.document_type)||m.storage_provider!==evidenceProvider()||m.visibility!=='PRIVATE'||m.status!=='PENDING'||m.deleted_at!==null||m.mime_type!=='text/plain'||!validEvidenceKey(m.storage_key))throw new CommunityError('CONFLICT');
    const file=await readPrivateEvidence(m.storage_key,m.file_size).catch(()=>{throw new CommunityError('CONFLICT');});
    items.push({id:String(row.id),documentType:row.document_type,...file});
  }
  return {items,digest:evidenceSnapshot(String(orgId),String(vId),updatedAt.toISOString(),items)};
}
// Internal only. Use synthetic or already-public nonpersonal institutional text in isolated dev.
// An ambiguous database failure may leave a private orphan file; no automatic deletion.
export function attachPrivateEvidence(actor:CommunityActor,orgId:bigint,input:unknown){
  const x=attachSchema.parse(input);
  return profileTransaction(actor,async(tx,p)=>{
    if(!organizationEvidenceEnabled(process.env,'submission')||!canSubmitVerification(p))throw new CommunityError('FORBIDDEN');
    await assertEvidenceAccessDatabase(tx);
    const org=await lockOrganization(tx,orgId);await ownerMember(tx,orgId,p.userId);
    const v=await latestVerification(tx,orgId);
    if(org.status!=='PENDING'||!v||v.status!=='PENDING'||v.id!==BigInt(x.verificationId)||org.updated_at.toISOString()!==x.expectedUpdatedAt)throw new CommunityError('CONFLICT');
    if(org.area_id===null)throw new CommunityError('CONFLICT');await assertArea(tx,org.area_id);
    if(await tx.verification_documents.count({where:{organization_verification_id:v.id}})>=MAX_EVIDENCE_DOCUMENTS)throw new CommunityError('CONFLICT');
    const file=await writePrivateEvidence(x.content);
    assertOne(await tx.$executeRaw`INSERT INTO media_files (uploaded_by,original_name,storage_key,storage_provider,mime_type,file_size,visibility,status) VALUES (${p.userId},'institutional-evidence.txt',${file.key},${evidenceProvider()},'text/plain',${file.size},'PRIVATE','PENDING')`);
    const mediaId=await lastId(tx);
    assertOne(await tx.$executeRaw`INSERT INTO verification_documents (organization_verification_id,media_id,document_type) VALUES (${v.id},${mediaId},${x.documentType})`);
    const documentId=await lastId(tx);
    await touchOrganization(tx,orgId,org.updated_at,'PENDING');
    await audit(tx,p.userId,orgId,'ORGANIZATION_EVIDENCE_ATTACH',v.id);
    const updated=await lockOrganization(tx,orgId);
    return {documentId:String(documentId),expectedUpdatedAt:updated.updated_at.toISOString()};
  });
}
export function inspectPrivateEvidence(actor:CommunityActor,orgId:bigint,vId:bigint,expectedUpdatedAt:string){
  return profileTransaction(actor,async(tx,p)=>{
    if(!organizationEvidenceEnabled(process.env,'inspection')||!canReadReviewQueue(p))throw new CommunityError('FORBIDDEN');
    await assertEvidenceAccessDatabase(tx);
    const org=await lockOrganization(tx,orgId);const v=await latestVerification(tx,orgId);
    const involved=Boolean(await tx.organization_members.findFirst({where:{organization_id:orgId,user_id:p.userId},select:{id:true}}));
    if(!v||v.id!==vId||!canReadPendingReview(p,{id:org.id,createdBy:org.created_by,status:org.status},v.status,involved))throw new CommunityError('NOT_FOUND');
    if(org.updated_at.toISOString()!==expectedUpdatedAt)throw new CommunityError('CONFLICT');
    const snapshot=await inspect(tx,orgId,vId,org.updated_at);
    await audit(tx,p.userId,orgId,'ORGANIZATION_EVIDENCE_INSPECT',vId,snapshot.digest);
    return {expectedUpdatedAt:org.updated_at.toISOString(),...snapshot};
  });
}
// Isolated synthetic-data acceptance only. The general approval gate remains false.
export function approveAfterInspection(actor:CommunityActor,orgId:bigint,input:unknown,mode:'test'|'development'|'production'='test'){
  const x=approveSchema.parse(input);
  if(x.independentlyVerified!==true)throw new CommunityError('FORBIDDEN');
  return profileTransaction(actor,async(tx,p)=>{
    // ORG-008.4A

    const enabled =
      mode === "production"
        ? organizationProductionApprovalEnabled(process.env)
        : mode === "development"
          ? organizationDevelopmentApprovalEnabled(process.env)
          : organizationTestApprovalEnabled(process.env);

    if(!enabled||!canReadReviewQueue(p)){
      throw new CommunityError('FORBIDDEN');
    }
    if(mode==='development'||mode==='production'){

      await assertEvidenceAccessDatabase(tx);

    }else{

      await assertEvidenceTestDatabase(tx);

    }
    const org=await lockOrganization(tx,orgId),v=await latestVerification(tx,orgId);
    const involved=Boolean(await tx.organization_members.findFirst({where:{organization_id:orgId,user_id:p.userId},select:{id:true}}));
    if(!v||v.id!==BigInt(x.verificationId)||!canReadPendingReview(p,{id:org.id,createdBy:org.created_by,status:org.status},v.status,involved)||org.updated_at.toISOString()!==x.expectedUpdatedAt)throw new CommunityError('CONFLICT');
    if(org.area_id===null)throw new CommunityError('CONFLICT');await assertArea(tx,org.area_id);
    const snapshot=await inspect(tx,orgId,v.id,org.updated_at);
    // Two distinct synthetic institutional document types are required for this test workflow.
    if(!snapshot.items.some(i=>i.documentType==='PUBLIC_CHARTER')||!snapshot.items.some(i=>i.documentType==='PUBLIC_ACTIVITY_REPORT')||snapshot.digest!==x.evidenceDigest)throw new CommunityError('CONFLICT');
    if (
      mode === "production" &&
      !snapshot.items.some(
        item => item.documentType === "ORGANIZATION_REGISTRATION"
      )
    ) {
      throw new CommunityError("CONFLICT");
    }

    const prior=await tx.audit_logs.findFirst({where:{actor_id:p.userId,entity_type:'ORGANIZATION',entity_id:orgId,action:'ORGANIZATION_EVIDENCE_INSPECT',details:{path:'$.evidenceDigest',equals:snapshot.digest}},select:{id:true}});
    if(!prior)throw new CommunityError('FORBIDDEN');
    const now=new Date(),expires=new Date(now.getTime()+90*86400000);
    assertOne(await tx.$executeRaw`UPDATE organization_verifications SET status='APPROVED',reviewed_by=${p.userId},reviewed_at=${now},expires_at=${expires},review_note=CASE WHEN ${mode==='production'?1:0}=1 THEN 'PRODUCTION_INDEPENDENT_REVIEW' WHEN ${mode==='development'?1:0}=1 THEN 'LOCAL_DEVELOPMENT_TEST' ELSE review_note END WHERE id=${v.id} AND organization_id=${orgId} AND status='PENDING'`);
    assertOne(await tx.$executeRaw`UPDATE organizations SET status='APPROVED',updated_at=GREATEST(CURRENT_TIMESTAMP(3),updated_at+INTERVAL 1000 MICROSECOND) WHERE id=${orgId} AND status='PENDING' AND updated_at=${org.updated_at}`);
    await audit(tx,p.userId,orgId,'ORGANIZATION_VERIFICATION_APPROVE',v.id,snapshot.digest);

    // ORG-008.5
    // Notify the active owner only.

    if(mode==='development'){

      const owner=
        await tx.organization_members.findFirst({

          where:{
            organization_id:orgId,
            user_id:org.created_by,
            member_role:'OWNER',
            status:'ACTIVE'
          },

          select:{user_id:true}

        });

      if(owner){

        await insertOrganizationNotice(tx,{

          userId:owner.user_id,

          type:'ORGANIZATION_VERIFICATION_APPROVED',

          title:'Tổ chức đã được phê duyệt',

          body:
            'Hồ sơ tổ chức của bạn đã được ADMIN '+
            'phê duyệt trên môi trường Development. '+
            'Hãy mở Tổ chức của tôi để xem kết quả.',

          payload:{

            organizationId:String(orgId),

            verificationId:String(v.id),

            status:'APPROVED',

            simulation:true

          }

        });

      }

    }
    return {verificationId:String(v.id),status:'APPROVED',expiresAt:expires.toISOString()};
  });
}
