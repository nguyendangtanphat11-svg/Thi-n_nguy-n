import {insertNotification as insertOrganizationNotice}
 from '../notifications/notification.repository.js';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { profileTransaction, lockOrganization, ownerMember, assertOne } from './profile.repository.js';
import { canSubmitOrganizationVerification, canReviewPendingOrganization, effectiveVerificationStatus } from './verification.policy.js';
import { submitVerificationSchema, reviewVerificationSchema } from './verification.validator.js';
import { latestVerification, insertVerification, auditVerification, touchOrganization, verificationSelection, type VerificationRow } from './verification.repository.js';

const reasons=new Set(['INSUFFICIENT_EVIDENCE','INCONSISTENT_INFORMATION','OUT_OF_SCOPE']);
function dto(row:VerificationRow,now:Date) {
  return {id:String(row.id),organizationId:String(row.organization_id),status:effectiveVerificationStatus({status:row.status,reviewedAt:row.reviewed_at,expiresAt:row.expires_at},now),
    createdAt:row.created_at.toISOString(),reviewedAt:row.reviewed_at?.toISOString()??null,expiresAt:row.expires_at?.toISOString()??null,
    reason:row.review_note && reasons.has(row.review_note)?row.review_note:null};
}
// Unmounted services. A serializable transaction and common organization lock
// serialize profile editing, submission and review. All identities are server derived.
export function submitOrganizationVerification(actor:CommunityActor,id:bigint,input:unknown) {
  const x=submitVerificationSchema.parse(input);
  return profileTransaction(actor,async(tx,p)=>{
    const org=await lockOrganization(tx,id);
    const member=await ownerMember(tx,id,p.userId);
    const prior=await latestVerification(tx,id);
    const areaActive=org.area_id!==null && Boolean(await tx.administrative_areas.findFirst({where:{id:org.area_id,is_active:true},select:{id:true}}));
    if(!canSubmitOrganizationVerification(p,{id:org.id,createdBy:org.created_by,status:org.status},member,Boolean(prior),areaActive,prior?.status??null)) throw new CommunityError('FORBIDDEN');
    if(org.updated_at.toISOString()!==x.expectedUpdatedAt) throw new CommunityError('CONFLICT');
    // ORG-008.4B
    // Prevent duplicate pending reviews.
    const existingPending=
      await tx.organization_verifications.findFirst({
        where:{
          organization_id:id,
          status:'PENDING'
        },
        select:{id:true}
      });

    if(existingPending){
      throw new CommunityError('CONFLICT');
    }

    // Keep every historical verification record.
    const key=await insertVerification(tx,id);

    await touchOrganization(
      tx,
      id,
      org.updated_at,
      'PENDING',
      org.status==='REJECTED'
        ?'REJECTED'
        :'PENDING'
    );
    await auditVerification(tx,p.userId,id,key,'SUBMIT');
    const row=await latestVerification(tx,id);
    if(!row || row.id!==key) throw new CommunityError('CONFLICT');
    return dto(row,new Date());
  });
}
export function reviewOrganizationVerification(actor:CommunityActor,id:bigint,input:unknown) {
  const x=reviewVerificationSchema.parse(input);
  return profileTransaction(actor,async(tx,p)=>{
    // Reject any involved reviewer, including previous organization members.
    if(!p.roles.includes('ADMIN')||!p.permissions.includes('verification.review')||!p.mfaVerified) throw new CommunityError('FORBIDDEN');
    const org=await lockOrganization(tx,id);
    const involved=await tx.organization_members.findFirst({where:{organization_id:id,user_id:p.userId},select:{user_id:true}});
    const row=await latestVerification(tx,id);
    if(!row) throw new CommunityError('NOT_FOUND');
    if(!canReviewPendingOrganization(p,{id:org.id,createdBy:org.created_by,status:org.status},row.status,involved?[involved.user_id]:[])) throw new CommunityError('FORBIDDEN');
    if(row.id!==BigInt(x.verificationId)||org.updated_at.toISOString()!==x.expectedUpdatedAt) throw new CommunityError('CONFLICT');
    // Explicitly fail closed. No approval by merely checking a box or media metadata.
    if(x.decision!=='REJECTED') throw new CommunityError('FORBIDDEN');
    const now=new Date();
    if(!x.reason) throw new CommunityError('CONFLICT');
    assertOne(await tx.$executeRaw`UPDATE organization_verifications SET status='REJECTED',reviewed_by=${p.userId},review_note=${x.reason},reviewed_at=${now}
      WHERE id=${row.id} AND organization_id=${id} AND status='PENDING'`);
    await touchOrganization(tx,id,org.updated_at,'REJECTED');
    await auditVerification(tx,p.userId,id,row.id,'REJECT');

    // ORG-008.5
    // Notify the active owner without exposing
    // reviewer identity or private evidence.

    const owner=
      await tx.organization_members.findFirst({

        where:{
          organization_id:id,
          user_id:org.created_by,
          member_role:'OWNER',
          status:'ACTIVE'
        },

        select:{user_id:true}

      });

    const reasonLabels:Record<string,string>={

      INSUFFICIENT_EVIDENCE:
        'Minh chứng chưa đầy đủ.',

      INCONSISTENT_INFORMATION:
        'Thông tin hồ sơ không nhất quán.',

      OUT_OF_SCOPE:
        'Hồ sơ không thuộc phạm vi xác minh.'

    };

    if(owner){

      await insertOrganizationNotice(tx,{

        userId:owner.user_id,

        type:'ORGANIZATION_VERIFICATION_REJECTED',

        title:'Hồ sơ tổ chức bị từ chối',

        body:
          (
            reasonLabels[x.reason]??
            'Hồ sơ chưa đủ điều kiện xác minh.'
          )+
          ' Vui lòng xem kết quả xét duyệt, '+
          'bổ sung và gửi lại hồ sơ.',

        payload:{

          organizationId:String(id),

          verificationId:String(row.id),

          status:'REJECTED',

          reason:x.reason

        }

      });

    }
    const updated=await latestVerification(tx,id);
    if(!updated || updated.id!==row.id) throw new CommunityError('CONFLICT');
    return dto(updated,now);
  });
}
export function ownOrganizationVerificationHistory(actor:CommunityActor,id:bigint) {
  return profileTransaction(actor,async(tx,p)=>{
    await ownerMember(tx,id,p.userId);
    const rows=await tx.organization_verifications.findMany({where:{organization_id:id},select:verificationSelection,orderBy:{id:'desc'},take:51});
    const now=new Date();
    return {items:rows.slice(0,50).map(row=>dto(row,now)),hasMore:rows.length>50};
  });
}
