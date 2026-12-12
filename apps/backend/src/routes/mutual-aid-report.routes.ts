import {isWholePackage} from "../modules/mutual-aid/whole-package.js";
import {aidReviewSignals} from '../modules/mutual-aid/review-signals.js';
import {recordAidNotice} from '../modules/mutual-aid/notice.js';
import type {Prisma} from '../generated/prisma/client.js';
import {z} from 'zod';
import {getPrismaClient} from '../config/prisma.js';
import {CommunityError} from '../errors/community.error.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../middlewares/community-http.middleware.js';
import {createCommunityRouter} from '../modules/community/community-router.js';
import {requireCommunityActionIdentity,requireCommunityActionSession} from '../modules/community/community-action-session.repository.js';
import {action,actor,id as routeId} from '../modules/support/controller.js';
import {mutualAidIdSchema,mutualAidPageSchema} from '../modules/mutual-aid/validator.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../modules/community/community-pagination.js';
import {mapInteractionDatabaseError} from '../modules/interactions/interaction-error.policy.js';
import {PERMISSIONS} from '../constants/permissions.js';

const reportBody=z.strictObject({
 kind:z.enum(['SUPPORT','RESOURCE']),
 id:mutualAidIdSchema,
 reason:z.enum(['FRAUD','SPAM','UNSAFE_CONTENT','MISLEADING','OTHER']),
});

// FIX-PROD-02.9E.2
export function aidReportsEnabled() {

  if (process.env.NODE_ENV === "production") {

    return (
      process.env.MUTUAL_AID_REPORTS_ENABLED === "true" &&
      process.env.PROD_AID_REPORT_ENABLED === "true" &&
      process.env.PROD_COMMUNITY_READ_ENABLED === "true"
    );
  }

  return (
    process.env.MUTUAL_AID_REPORTS_ENABLED === "true" &&
    ["development", "test"].includes(
      process.env.NODE_ENV ?? "development"
    )
  );
}

type Identity=ReturnType<typeof requireCommunityActionIdentity>;
const reviewQuery=mutualAidPageSchema.extend({
 kind:z.enum(['SUPPORT','RESOURCE']).optional(),
 status:z.enum(['PENDING','UPHELD','DISMISSED']).default('PENDING'),
 targetId:mutualAidIdSchema.optional(),
});
const decisionBody=z.strictObject({decision:z.enum(['UPHELD','DISMISSED']),reason:z.string().trim().min(1).max(500)});
async function reviewerScope(tx:Prisma.TransactionClient,identity:Identity){
 const {principal,userId}=identity;
 const mfa=Date.parse(principal.mfaVerifiedAt??'');
 if(!principal.user.roles.includes('ADMIN')||!principal.permissions.includes(PERMISSIONS.COMMUNITY_MODERATE)||
  !Number.isFinite(mfa)||mfa>Date.now())throw new CommunityError('FORBIDDEN');
 const now=new Date();
 return (await tx.area_coordinators.findMany({where:{user_id:userId,status:'ACTIVE',starts_at:{lte:now},
  OR:[{expires_at:null},{expires_at:{gt:now}}],administrative_areas:{is_active:true}},select:{area_id:true}})).map(row=>row.area_id);
}
function scopedReports(areas:bigint[],kind?:'SUPPORT'|'RESOURCE',targetId?:string):Prisma.reportsWhereInput{
 const target=targetId?BigInt(targetId):{not:null};
 return {post_id:null,comment_id:null,campaign_id:null,OR:[
  ...(kind!=='RESOURCE'?[{support_request_id:target,resource_id:null,support_requests:{area_id:{in:areas}}}]:[]),
  ...(kind!=='SUPPORT'?[{resource_id:target,support_request_id:null,donation_resources:{area_id:{in:areas},organization_id:null,sponsor_id:null}}]:[]),
 ]};
}
const reportSelect={id:true,support_request_id:true,resource_id:true,reason:true,status:true,created_at:true} as const;
function reportDto(row:Prisma.reportsGetPayload<{select:typeof reportSelect}>){
 return {id:String(row.id),kind:row.support_request_id===null?'RESOURCE':'SUPPORT',
  targetId:String(row.support_request_id??row.resource_id),reason:row.reason,status:row.status,createdAt:row.created_at.toISOString()};
}

export const mutualAidReportRouter=createCommunityRouter(router=>{
 if(!aidReportsEnabled())return;
 // CHAT04_C0407_OWN_REPORTS: reporter-only history, independent of current source visibility.
 router.get('/me/mutual-aid/reports',...communityReadMiddleware('read','required'),(_req,res,next)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.vary('Authorization');
  next();
 },action(async req=>{
  const query=mutualAidPageSchema.parse(req.query),window=buildCommunityPageWindow(query);
  if(!aidReportsEnabled())throw new CommunityError('NOT_FOUND');
  return getPrismaClient().$transaction(async tx=>{
   const identity=requireCommunityActionIdentity(await requireCommunityActionSession(tx,actor(req)));
   if(identity.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
   const rows=await tx.reports.findMany({where:{
    reporter_id:identity.userId,post_id:null,comment_id:null,campaign_id:null,
    OR:[
     {support_request_id:{not:null},resource_id:null},
     {resource_id:{not:null},support_request_id:null}
    ],
    ...(window.beforeId!==null&&{id:{lt:window.beforeId}})
   },select:reportSelect,orderBy:{id:'desc'},take:window.take});
   const fresh=requireCommunityActionIdentity(await requireCommunityActionSession(tx,actor(req)));
   if(fresh.userId!==identity.userId||fresh.principal.user.roles.includes('ADMIN')||!aidReportsEnabled())throw new CommunityError('FORBIDDEN');
   const page=finishCommunityPage(rows,query,row=>row.id);
   return {...page,items:page.items.map(reportDto)};
  });
 },{query:true}));
 router.post('/mutual-aid/reports',...communityWriteMiddleware('interaction','json'),action(async req=>{
  const input=reportBody.parse(req.body),id=BigInt(input.id);
  try {
   return await getPrismaClient().$transaction(async tx=>{
    const {userId,principal}=requireCommunityActionIdentity(await requireCommunityActionSession(tx,actor(req)));
    if(principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    if (process.env.NODE_ENV === "production") {

      if (!aidReportsEnabled()) {

        throw new CommunityError(
          "COMMUNITY_SERVICE_UNAVAILABLE"
        );
      }

      const locked = await tx.$queryRaw<{id:bigint}[]>`
        SELECT id
        FROM users
        WHERE id=${userId}
          AND status='ACTIVE'
          AND deleted_at IS NULL
          AND email_verified_at IS NOT NULL
        FOR UPDATE
      `;

      if (locked.length !== 1) {

        throw new CommunityError(
          "FORBIDDEN"
        );
      }

      if (
        input.kind === "RESOURCE" &&
        process.env.PROD_RESOURCE_READ_ENABLED !== "true"
      ) {

        throw new CommunityError(
          "NOT_FOUND"
        );
      }
    }

    let owner:bigint|undefined;
    if(input.kind==='SUPPORT'&&process.env.SUPPORT_MANAGEMENT_ENABLED==='true'){
     const row=await tx.support_requests.findFirst({where:{id,status:'APPROVED',support_categories:{is_active:true},
      users_support_requests_requester_idTousers:{status:'ACTIVE',deleted_at:null}},select:{requester_id:true}});
     owner=row?.requester_id;
    }
    if(input.kind==='RESOURCE'&&process.env.RESOURCE_MANAGEMENT_ENABLED==='true'){
     const now=new Date();
     const row=await tx.donation_resources.findFirst({where:{id,organization_id:null,sponsor_id:null,status:'AVAILABLE',
      OR:[{available_until:null},{available_until:{gt:now}}],users:{status:'ACTIVE',deleted_at:null},
      resource_categories:{is_active:true},administrative_areas:{is_active:true}},
      select:{donor_id:true,quantity_total:true,quantity_reserved:true,quantity_delivered:true}});
     if(
      row&&
      row.donor_id!==null&&
      (
        await isWholePackage(tx,'RESOURCE',id)||
        row.quantity_total.gt(
          row.quantity_reserved.plus(row.quantity_delivered)
        )
      )
     )owner=row.donor_id;
    }
    if(owner===undefined)throw new CommunityError('NOT_FOUND');
    if(owner===userId)throw new CommunityError('FORBIDDEN');
    const where={reporter_id:userId,post_id:null,comment_id:null,campaign_id:null,
     support_request_id:input.kind==='SUPPORT'?id:null,resource_id:input.kind==='RESOURCE'?id:null};
    const existing=await tx.reports.findMany({where,take:2,select:{id:true}});
    if(existing.length>1)throw new CommunityError('CONFLICT');
    if(!existing.length)await tx.reports.create({data:{reporter_id:userId,reason:input.reason,...(input.kind==='SUPPORT'?{support_request_id:id}:{resource_id:id})},select:{id:true}});
    if (process.env.NODE_ENV === "production") {

      const fresh =
        requireCommunityActionIdentity(
          await requireCommunityActionSession(
            tx,
            actor(req)
          )
        );

      if (
        fresh.userId !== userId ||
        !aidReportsEnabled()
      ) {

        throw new CommunityError(
          "FORBIDDEN"
        );
      }
    }

    return {received:true};
   },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable"});
  }catch(error){throw mapInteractionDatabaseError(error);}
 }));

if (process.env.NODE_ENV === 'production') return;
const adminPath='/admin/mutual-aid/reports';
 router.get(adminPath,...communityReadMiddleware('read','required'),action(async req=>{
  const query=reviewQuery.parse(req.query),window=buildCommunityPageWindow(query);
  return getPrismaClient().$transaction(async tx=>{
   const identity=requireCommunityActionIdentity(await requireCommunityActionSession(tx,actor(req)));
   const areas=await reviewerScope(tx,identity);
   const rows=await tx.reports.findMany({where:{...scopedReports(areas,query.kind,query.targetId),status:query.status,
    ...(window.beforeId!==null&&{id:{lt:window.beforeId}})},
    select:reportSelect,orderBy:{id:'desc'},take:window.take});
   const page=finishCommunityPage(rows,query,row=>row.id);
   return {...page,items:page.items.map(reportDto)};
  },{isolationLevel:'Serializable'});
 },{query:true}));
 router.get(adminPath+'/:reportId',...communityReadMiddleware('read','required'),action(async req=>{
  const id=routeId(req,'reportId');
  return getPrismaClient().$transaction(async tx=>{
   const identity=requireCommunityActionIdentity(await requireCommunityActionSession(tx,actor(req)));
   const areas=await reviewerScope(tx,identity);
   const row=await tx.reports.findFirst({where:{id,...scopedReports(areas)},select:reportSelect});
   if(!row)throw new CommunityError('NOT_FOUND');
   const history=await tx.moderation_logs.findMany({where:{report_id:id,action:{in:['AID_REPORT_UPHELD','AID_REPORT_DISMISSED']}},
    select:{action:true,reason:true,created_at:true},orderBy:{id:'desc'},take:20});
   const sameTarget=scopedReports(areas,row.support_request_id===null?'RESOURCE':'SUPPORT',String(row.support_request_id??row.resource_id));
   const reportCount=await tx.reports.count({where:{...sameTarget,status:'PENDING'}});
   return {...reportDto(row),signals:aidReviewSignals(row.reason,reportCount),history:history.map(entry=>({action:entry.action,reason:entry.reason,createdAt:entry.created_at.toISOString()}))};
  },{isolationLevel:'Serializable'});
 }));
 router.post(adminPath+'/:reportId/decision',...communityWriteMiddleware('moderation','json'),action(async req=>{
  const id=routeId(req,'reportId'),input=decisionBody.parse(req.body);
  try {
   return await getPrismaClient().$transaction(async tx=>{
    const identity=requireCommunityActionIdentity(await requireCommunityActionSession(tx,actor(req)));
    const areas=await reviewerScope(tx,identity);
    const where={id,...scopedReports(areas)};
    const row=await tx.reports.findFirst({where,select:{...reportSelect,reporter_id:true}});
    if(!row)throw new CommunityError('NOT_FOUND');
    if(row.status!=='PENDING')throw new CommunityError('CONFLICT');
    const changed=await tx.reports.updateMany({where:{...where,status:'PENDING'},data:{status:input.decision}});
    if(changed.count!==1)throw new CommunityError('CONFLICT');
    const actionName=`AID_REPORT_${input.decision}` as const;
    await tx.moderation_logs.create({data:{moderator_id:identity.userId,report_id:id,
     ...(row.support_request_id===null?{resource_id:row.resource_id}:{support_request_id:row.support_request_id}),
     action:actionName,reason:input.reason},select:{id:true}});
    await tx.audit_logs.create({data:{actor_id:identity.userId,entity_type:'REPORT',entity_id:id,action:actionName},select:{id:true}});
    await recordAidNotice(tx,identity.userId,row.reporter_id,actionName);
    return reportDto({...row,status:input.decision});
   },{isolationLevel:'Serializable'});
  }catch(error){throw mapInteractionDatabaseError(error);}
 }));
});
