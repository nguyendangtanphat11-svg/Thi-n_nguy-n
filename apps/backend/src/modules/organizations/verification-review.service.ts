import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { profileTransaction, lockOrganization } from './profile.repository.js';
import { latestVerification } from './verification.repository.js';
import { verificationQueueQuerySchema } from './verification-review.validator.js';
import { pendingReviewIds, reviewQueueSelection, listEvidenceLinks } from './verification-review.repository.js';
import { canReadReviewQueue, canReadPendingReview, evidenceLinkDto, approvalAvailability } from './verification-review.policy.js';
import { organizationReviewActions } from './organization-http.config.js';

// Internal, unmounted. The same live principal and serializable transaction
// as profile and verification services are used for every read.
export function pendingOrganizationReviewQueue(actor:CommunityActor, query:unknown) {
  const x=verificationQueueQuerySchema.parse(query);
  const limit=Number(x.limit??'20');
  return profileTransaction(actor,async(tx,p)=>{
    if(!canReadReviewQueue(p)) throw new CommunityError('FORBIDDEN');
    const keys=await pendingReviewIds(tx,p.userId,x.beforeId?BigInt(x.beforeId):null,limit);
    const hasMore=keys.length>limit;
    const ids=keys.slice(0,limit).map(k=>BigInt(k.id));
    const rows=await tx.organization_verifications.findMany({where:{id:{in:ids}},select:reviewQueueSelection,orderBy:{id:'desc'}});
    if(rows.length!==ids.length) throw new CommunityError('CONFLICT');
    return {items:rows.map(r=>({verificationId:String(r.id),organizationId:String(r.organization_id),
      name:r.organizations.name,areaId:r.organizations.area_id===null?null:String(r.organizations.area_id),
      status:r.status,submittedAt:r.created_at.toISOString(),expectedUpdatedAt:r.organizations.updated_at.toISOString()})),
      hasMore,nextBeforeId:hasMore&&ids.length?String(ids[ids.length-1]):null};
  });
}
export function pendingOrganizationReviewDetail(actor:CommunityActor, organizationId:bigint, verificationId:bigint) {
  return profileTransaction(actor,async(tx,p)=>{
    if(!canReadReviewQueue(p)) throw new CommunityError('FORBIDDEN');
    const org=await lockOrganization(tx,organizationId);
    const involved=Boolean(await tx.organization_members.findFirst({where:{organization_id:organizationId,user_id:p.userId},select:{id:true}}));
    const v=await latestVerification(tx,organizationId);
    const facts={id:org.id,createdBy:org.created_by,status:org.status};
    if(!v || v.id!==verificationId || !canReadPendingReview(p,facts,v.status,involved)) throw new CommunityError('NOT_FOUND');
    const area=org.area_id===null?null:await tx.administrative_areas.findFirst({where:{id:org.area_id},select:{id:true,name:true,is_active:true}});
    const links=await listEvidenceLinks(tx,v.id);
    const summaries=links.slice(0,20).map(link=>evidenceLinkDto(link,v.id));
    return {organization:{id:String(org.id),name:org.name,description:org.description,
      area:area?{id:String(area.id),name:area.name,active:area.is_active}:null,status:org.status,
      expectedUpdatedAt:org.updated_at.toISOString()},
      verification:{id:String(v.id),status:v.status,submittedAt:v.created_at.toISOString()},
      evidence:{items:summaries.filter(item=>item!==null),invalidLinkCount:summaries.filter(item=>item===null).length,
        hasMore:links.length>20,inspectionAvailable:false},
      approval:approvalAvailability(p,facts,[]),
      actions:organizationReviewActions()};
  });
}
