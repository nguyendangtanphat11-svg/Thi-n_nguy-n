// ORG-06.2.5 - Campaign contribution integration

import {
  contributionSchema
} from './campaign-contribution.policy.js';

import {
  createCampaignContribution,
  readCampaignContribution
} from './campaign-contribution.repository.js';

import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {profileTransaction,assertOne,selection as organizationSelection} from '../organizations/profile.repository.js';
import {organizationSummaryDto} from '../organizations/foundation.dto.js';
import {organizationPageSchema} from '../organizations/foundation.validator.js';
import {canDraftCampaign} from '../organizations/foundation.policy.js';
import {latestVerification} from '../organizations/verification.repository.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {campaignDraftSchema} from './campaign.validator.js';
import {campaignEditSchema,managedCampaignQuerySchema} from './campaign-draft.validator.js';
import {campaignDraftDto} from './campaign.dto.js';
import {canEditUnsubmittedCampaign} from './campaign-draft.policy.js';
import {managedContext,assertDraftEligible,managedCampaign,auditCampaign,campaignSelection} from './campaign.repository.js';

export function listCampaignOrganizations(actor:CommunityActor,input:unknown){
 const query=organizationPageSchema.parse(input),window=buildCommunityPageWindow(query);
 return profileTransaction(actor,async(tx,p)=>{
  if(p.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
  const rows=await tx.organizations.findMany({
   where:{
    status:{not:'ARCHIVED'},
    organization_members:{some:{user_id:p.userId,status:'ACTIVE',member_role:{in:['OWNER','MANAGER']}}},
    ...(window.beforeId!==null&&{id:{lt:window.beforeId}})
   },
   select:organizationSelection,orderBy:{id:'desc'},take:window.take
  });
  const page=finishCommunityPage(rows,query,row=>row.id);
  return {...page,items:page.items.map(row=>({...organizationSummaryDto(row),description:row.description}))};
 });
}

export function campaignOrganizationDetail(actor:CommunityActor,orgId:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  const context=await managedContext(tx,p,orgId);
  const row=await tx.organizations.findUnique({where:{id:orgId},select:organizationSelection});
  if(!row||row.status==='ARCHIVED')throw new CommunityError('NOT_FOUND');
  const verification=await latestVerification(tx,orgId);
  const area=row.area_id===null?null:await tx.administrative_areas.findFirst({
   where:{id:row.area_id,is_active:true},select:{id:true}
  });
  const canDraft=area!==null&&verification!==null&&
   (process.env.NODE_ENV!=='production'||verification.review_note==='PRODUCTION_INDEPENDENT_REVIEW')&&
   canDraftCampaign(p,context.o,context.m,{
    status:verification.status,reviewedAt:verification.reviewed_at,expiresAt:verification.expires_at
   },new Date());
  return {...organizationSummaryDto(row),description:row.description,canDraft};
 });
}
// No HTTP registration or public publication in this task.
export function createCampaignDraft(actor:CommunityActor,orgId:bigint,input:unknown){
 const {
   contribution,
   ...x
 }=campaignDraftSchema.safeExtend({
   contribution:contributionSchema
 }).parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  const c=await managedContext(tx,p,orgId),v=await assertDraftEligible(tx,p,c,x);
  assertOne(await tx.$executeRaw`INSERT INTO campaigns (organization_id,category_id,area_id,title,description,goal,starts_at,ends_at,status) VALUES (${orgId},${v.categoryId},${v.area},${x.title},${x.description},${x.goal??null},${v.startsAt},${v.endsAt},'PENDING')`);
  const ids=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
  const key=ids[0]?.id;
  if(!key||!/^[1-9][0-9]*$/.test(key))throw new CommunityError('CONFLICT');
  const id=BigInt(key);
  const contributionResult=
    await createCampaignContribution(
      tx,
      orgId,
      id,
      contribution
    );

  await auditCampaign(
    tx,
    p.userId,
    orgId,
    id,
    'CREATE'
  );

  return {
    ...campaignDraftDto(
      await managedCampaign(tx,orgId,id)
    ),
    contribution:contributionResult
  };
 });
}
export function editCampaignDraft(actor:CommunityActor,orgId:bigint,id:bigint,input:unknown){
 const {draft:x,expectedUpdatedAt}=campaignEditSchema.parse(input);
 return profileTransaction(actor,async(tx,p)=>{
  const c=await managedContext(tx,p,orgId),row=await managedCampaign(tx,orgId,id);
  const hasVerification=!!await tx.campaign_verifications.findFirst({where:{campaign_id:id},select:{id:true}});
  if(!canEditUnsubmittedCampaign(row.status,hasVerification))throw new CommunityError('FORBIDDEN');
  if(row.updated_at.toISOString()!==expectedUpdatedAt)throw new CommunityError('CONFLICT');
  const v=await assertDraftEligible(tx,p,c,x);
  assertOne(await tx.$executeRaw`UPDATE campaigns SET category_id=${v.categoryId},area_id=${v.area},title=${x.title},description=${x.description},goal=${x.goal??null},starts_at=${v.startsAt},ends_at=${v.endsAt},updated_at=GREATEST(CURRENT_TIMESTAMP(3),updated_at+INTERVAL 1000 MICROSECOND) WHERE id=${id} AND organization_id=${orgId} AND status='PENDING' AND updated_at=${row.updated_at}`);
  await auditCampaign(tx,p.userId,orgId,id,'EDIT');
  return {
   ...campaignDraftDto(
     await managedCampaign(tx,orgId,id)
   ),
   contribution:await readCampaignContribution(
     tx,
     orgId,
     id
   )
  };
 });
}
export function managedCampaignDetail(actor:CommunityActor,orgId:bigint,id:bigint){
 return profileTransaction(actor,async(tx,p)=>{
  await managedContext(tx,p,orgId);
  return {
   ...campaignDraftDto(
     await managedCampaign(tx,orgId,id)
   ),
   contribution:await readCampaignContribution(
     tx,
     orgId,
     id
   )
  };
 });
}
export function listManagedCampaigns(actor:CommunityActor,orgId:bigint,input:unknown){
 const q=managedCampaignQuerySchema.parse(input),limit=Number(q.limit);
 return profileTransaction(actor,async(tx,p)=>{
  await managedContext(tx,p,orgId);
  const rows=await tx.campaigns.findMany({where:{organization_id:orgId,...(q.beforeId&&{id:{lt:BigInt(q.beforeId)}}),...(q.categoryId&&{category_id:BigInt(q.categoryId)}),...(q.q&&{title:{contains:q.q}})},select:campaignSelection,orderBy:{id:'desc'},take:limit+1});
  const page=rows.slice(0,limit),hasMore=rows.length>limit;
  const items=await Promise.all(

   page.map(async row=>({

     ...campaignDraftDto(row),

     contribution:
       await readCampaignContribution(
         tx,
         orgId,
         row.id
       )

   }))

  );

  return {
   items,
   hasMore,
   nextCursor:hasMore
     ?String(page[page.length-1]!.id)
     :null
  };
 });
}
