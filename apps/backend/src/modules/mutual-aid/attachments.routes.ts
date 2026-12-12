import {mountAidSocialInteractions} from './aid-social-interactions.routes.js';
import {resourceDirectPublishEnabled} from '../resources/policy.js';
import type {Request, RequestHandler} from 'express';
import type {Prisma} from '../../generated/prisma/client.js';
import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import {getCommunityActor, requireAuthentication} from '../../middlewares/authentication.middleware.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {communityRateLimits} from '../../middlewares/community-rate-limit.middleware.js';
import {createCommunityRouter} from '../community/community-router.js';
import type {CommunityActor} from '../community/community.types.js';
import {requireCommunityActionSession,requireCommunityActionIdentity} from '../community/community-action-session.repository.js';
import {requireMediaUploadEnabled} from '../media/media-write.config.js';
import {videoUploadEnabled} from '../media/media-file.limits.js';
import {parseMediaMultipart} from '../media/media-upload.multipart.js';
import {withMediaUploadSlot} from '../media/media-upload-budget.js';
import {persistCommunityUpload,retainCommunityUpload,discardUncommittedCommunityUpload,readVerifiedCommunityBytes} from '../media/media-storage.service.js';
import {getCommunityStoragePurpose} from '../media/media-storage-key.js';
import type {MediaRepositoryCandidate} from '../media/media-repository.types.js';
import {sameMediaAccessSnapshot} from '../media/media-access.policy.js';
import {sendCommunityVideo} from '../media/media-video-response.js';
import {mutualAidIdSchema,mutualAidPageSchema} from './validator.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {requireModerationTransactionAuthorization} from '../moderation/moderation.authorization.js';
import {audit} from '../support/repository.js';
import {record} from '../resources/repository.js';
import {isWholePackage} from './whole-package.js';
import {requireRuntimeAidV2} from './aid-workflow-v2.guard.js';

type Kind='support'|'resource';
const mimes=['image/jpeg','image/png','video/mp4'];
// FIX-PROD-02.9E.2
function enabled() {

  if (process.env.NODE_ENV === "production") {
    return (
      process.env.MUTUAL_AID_MEDIA_ENABLED === "true" &&
      process.env.PROD_AID_MEDIA_READ_ENABLED === "true" &&
      process.env.PROD_R2_READ_ENABLED === "true" &&
      process.env.PROD_COMMUNITY_READ_ENABLED === "true"
    );
  }

  return (
    ["development", "test"].includes(
      process.env.NODE_ENV ?? ""
    ) &&
    process.env.MUTUAL_AID_MEDIA_ENABLED === "true"
  );
}
function kindEnabled(kind: Kind) {

  if (!enabled()) {
    return false;
  }

  if (kind === "support") {
    return process.env.SUPPORT_MANAGEMENT_ENABLED === "true";
  }

  return (
    process.env.RESOURCE_MANAGEMENT_ENABLED === "true" &&
    (
      process.env.NODE_ENV !== "production" ||
      process.env.PROD_RESOURCE_READ_ENABLED === "true"
    )
  );
}
function uploadEnabled() {

  if (
      process.env.NODE_ENV === "production" &&
      process.env.PROD_AID_MEDIA_WRITE_ENABLED !== "true"
    ) return false;

  try {

    requireMediaUploadEnabled();

    return enabled();

  } catch {

    return false;
  }
}
function directMediaEnabled(){return uploadEnabled()&&process.env.MUTUAL_AID_DIRECT_MEDIA_ENABLED==='true';}
function route(req:Request){
 const kind=req.params.kind;
 if(kind!=='support'&&kind!=='resource')throw new CommunityError('NOT_FOUND');
 if(!kindEnabled(kind))throw new CommunityError('NOT_FOUND');
 if(Object.keys(req.query).length)throw new CommunityError('INVALID_REQUEST_BODY');
 return {kind,id:BigInt(mutualAidIdSchema.parse(req.params.recordId))} as const;
}
// CHAT04_C0405B: dedicated published-media write scope.
async function authorized<T>(actor:CommunityActor,kind:Kind,id:bigint,write:boolean,run:(tx:Prisma.TransactionClient,ownerId:bigint)=>Promise<T>,publishedEdit=false){
 if(!kindEnabled(kind))throw new CommunityError('NOT_FOUND');
 if(write && !uploadEnabled())
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
 return getPrismaClient().$transaction(async tx=>{
  const fresh=await requireCommunityActionSession(tx,actor), user=requireCommunityActionIdentity(fresh);
  // FIX-PROD-06.03A
  if (write && process.env.NODE_ENV === "production") {
    const locked = kind === "support"
      ? await tx.$queryRaw`
          SELECT id FROM support_requests
          WHERE id=${id} AND requester_id=${user.userId}
          FOR UPDATE
        `
      : await tx.$queryRaw`
          SELECT id FROM donation_resources
          WHERE id=${id} AND donor_id=${user.userId}
            AND organization_id IS NULL
            AND sponsor_id IS NULL
          FOR UPDATE
        `;

    if (!Array.isArray(locked) || locked.length !== 1) {
      throw new CommunityError("NOT_FOUND");
    }
  }

   if(write&&publishedEdit){
    await requireRuntimeAidV2(tx);
    const locked=kind==='support'
      ?await tx.$queryRaw`SELECT id FROM support_requests WHERE id=${id} AND requester_id=${user.userId} FOR UPDATE`
      :await tx.$queryRaw`SELECT id FROM donation_resources WHERE id=${id} AND donor_id=${user.userId} AND organization_id IS NULL AND sponsor_id IS NULL FOR UPDATE`;
    if(!Array.isArray(locked)||locked.length!==1)throw new CommunityError('NOT_FOUND');
   }
   const parent=kind==='support'?await tx.support_requests.findFirst({where:{id,requester_id:user.userId},select:{status:true,workflow_version:true}}):await tx.donation_resources.findFirst({where:{id,donor_id:user.userId,organization_id:null,sponsor_id:null},select:{status:true,workflow_version:true}});
   if(!parent)throw new CommunityError('NOT_FOUND');
   if(write&&publishedEdit){
    if(user.principal.user.roles.includes('ADMIN'))throw new CommunityError('FORBIDDEN');
    if(parent.workflow_version!==2||parent.status!==(kind==='support'?'APPROVED':'AVAILABLE'))throw new CommunityError('CONFLICT');
   }else if(write&&parent.status!=='PENDING')throw new CommunityError('CONFLICT');
  const result=await run(tx,user.userId);
  await requireCommunityActionSession(tx,fresh);
  if(!kindEnabled(kind))throw new CommunityError('NOT_FOUND');
  if(write && !uploadEnabled())
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  return result;
 },{
  isolationLevel:
    process.env.NODE_ENV === "production"
      ? (write ? "ReadCommitted" : "RepeatableRead")
      : "Serializable"
 });
}
const selection={id:true,uploaded_by:true,deleted_at:true,visibility:true,status:true,mime_type:true,file_size:true,original_name:true,created_at:true,storage_key:true,storage_provider:true} as const;
async function links(tx:Prisma.TransactionClient,kind:Kind,id:bigint){
 if(kind==='support'){
  const rows=await tx.support_request_media.findMany({where:{support_request_id:id},select:{sort_order:true,media_files:{select:selection}},orderBy:{sort_order:'asc'},take:21});
  return rows.map(x=>({order:x.sort_order,media:x.media_files}));
 }
 const rows=await tx.resource_images.findMany({where:{resource_id:id},select:{media_files:{select:selection}},orderBy:{id:'asc'},take:21});
 return rows.map((x,i)=>({order:i,media:x.media_files}));
}
function validateSlots(rows:Awaited<ReturnType<typeof links>>,video:boolean){
 if(rows.length>=10||(video&&rows.some(x=>x.media.mime_type==='video/mp4')))throw new CommunityError('CONFLICT');
 const next=rows.reduce((max,x)=>Math.max(max,x.order),-1)+1;
 if(next>19)throw new CommunityError('CONFLICT');
 return next;
}
function visible(row:Awaited<ReturnType<typeof links>>[number]['media'],owner:bigint){
 return row.uploaded_by===owner&&row.deleted_at===null&&['PRIVATE','PUBLIC'].includes(row.visibility)&&['PENDING','APPROVED','REJECTED'].includes(row.status)&&mimes.includes(row.mime_type)&&row.storage_provider==='LOCAL'&&getCommunityStoragePurpose(row.storage_key)==='POST';
}
function dto(row:Awaited<ReturnType<typeof links>>[number]['media']){
 const originalName=row.original_name.replace(/[\\/\u0000-\u001f\u007f]/g,'').trim().slice(0,120)||'Tệp đính kèm';
 return {id:String(row.id),mimeType:row.mime_type,status:row.status,visibility:row.visibility,fileSize:String(row.file_size),originalName};
}
const uploadBoundary:RequestHandler=(_req,res,next)=>{res.setHeader('Cache-Control','no-store');res.vary('Authorization');res.setHeader('Connection','close');next();};
const upload=(publish=false,publishedEdit=false):RequestHandler=>async(req,res,next)=>{

 if (!uploadEnabled()) {
      next(new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE"));
      return;
    }
 const abort=new AbortController();
 const close=()=>{if(!res.writableFinished)abort.abort();};const cancel=()=>abort.abort();
 req.once('aborted',cancel);res.once('close',close);
 try{
  const {kind,id}=route(req);if(req.body!==undefined)throw new CommunityError('INVALID_REQUEST_BODY');
  if(publish&&!directMediaEnabled())throw new CommunityError('NOT_FOUND');
  const actor=getCommunityActor(req);
  const result=await withMediaUploadSlot(async()=>{
   const ownerId=await authorized(actor,kind,id,true,async(tx,owner)=>{validateSlots(await links(tx,kind,id),false);return owner;},publishedEdit);
   const file=await parseMediaMultipart(req,'POST',abort.signal);
   const video=file.metadata.declaredMimeType==='video/mp4';
   if(!['image/jpeg','image/png','video/mp4'].includes(file.metadata.declaredMimeType)||video&&!videoUploadEnabled())throw new CommunityError('UNSUPPORTED_MEDIA_TYPE');
   await authorized(actor,kind,id,true,async(tx,owner)=>{if(owner!==ownerId)throw new CommunityError('FORBIDDEN');validateSlots(await links(tx,kind,id),video);},publishedEdit);
   // Keep canonical validation and private storage; public delivery requires explicit publication and an eligible parent.
   const receipt=await persistCommunityUpload(ownerId,'POST',file.metadata,file.bytes,abort.signal);
   let attempted=false;
   try{
    const value=await authorized(actor,kind,id,true,async(tx,owner)=>{
     if(owner!==ownerId||receipt.ownerId!==owner||abort.signal.aborted)throw new CommunityError('FORBIDDEN');
     const order=validateSlots(await links(tx,kind,id),video);
      if(publish&&!directMediaEnabled())throw new CommunityError('NOT_FOUND');
      if(publishedEdit&&publish&&!await eligibleParent(tx,kind,id,owner,'PUBLIC'))throw new CommunityError('CONFLICT');
      if(video&&!videoUploadEnabled())throw new CommunityError('UNSUPPORTED_MEDIA_TYPE');
     attempted=true;
     const u=receipt.upload;
     const media=await tx.media_files.create({data:{uploaded_by:owner,original_name:u.originalName,storage_key:u.key,storage_provider:u.provider,mime_type:u.mimeType,file_size:u.fileSize,visibility:publish?'PUBLIC':'PRIVATE',status:publish||(publishedEdit&&directMediaEnabled())?'APPROVED':'PENDING'},select:selection});
     if(kind==='support'){
      await tx.support_request_media.create({data:{support_request_id:id,media_id:media.id,sort_order:order}});
      await audit(tx,owner,id,'MEDIA_UPLOAD');
     }else{
      await tx.resource_images.create({data:{resource_id:id,media_id:media.id},select:{id:true}});
      await record(tx,owner,id,'MEDIA_UPLOAD');
     }
     if(publish){
      await tx.audit_logs.create({
       data:{
        actor_id:owner,
        entity_type:'MEDIA_FILE',
        entity_id:media.id,
        action:'AID_MEDIA_DIRECT_PUBLISH',
        details:{kind,recordId:String(id)}
       },
       select:{id:true}
      });
     }
     if(abort.signal.aborted)throw new CommunityError('INVALID_REQUEST_BODY');
      return dto(media);
     },publishedEdit);
     await retainCommunityUpload(receipt);return value;
   }catch(error){
    try{if(attempted)await retainCommunityUpload(receipt);else await discardUncommittedCommunityUpload(receipt,'CONFIRMED_NOT_COMMITTED');}
    catch{console.error('[MUTUAL_AID_MEDIA] Storage reconciliation required.');}
    if(attempted)console.error('[MUTUAL_AID_MEDIA] Database outcome requires reconciliation.');
    throw error;
   }
  });
  if(!res.destroyed&&!abort.signal.aborted)res.status(201).json(result);
 }catch(e){if(!res.destroyed&&!res.headersSent)next(e);}finally{req.off('aborted',cancel);res.off('close',close);}
};
async function candidate(actor:CommunityActor,kind:Kind,id:bigint,mediaId:bigint):Promise<MediaRepositoryCandidate>{
 return authorized(actor,kind,id,false,async(tx,owner)=>{
  const m=await exactOwnerMedia(tx,kind,id,mediaId,owner);
  if(m.status!=='APPROVED')throw new CommunityError('NOT_FOUND');
  return {metadata:{id:m.id,mime_type:m.mime_type,file_size:m.file_size,original_name:m.original_name,created_at:m.created_at,visibility:m.visibility,status:m.status},facts:{id:m.id,uploader:{id:owner,status:'ACTIVE',deletedAt:null},deletedAt:null,visibility:m.visibility,status:m.status},storage:{key:m.storage_key,provider:'LOCAL'},purpose:'POST'};
 });
}
async function bytes(actor:CommunityActor,kind:Kind,id:bigint,mid:bigint,video:boolean){
 const before=await candidate(actor,kind,id,mid);
 if(video?before.metadata.mime_type!=='video/mp4':!['image/jpeg','image/png'].includes(before.metadata.mime_type))throw new CommunityError('NOT_FOUND');
 const content=await readVerifiedCommunityBytes(before);
 if(!sameMediaAccessSnapshot(before,await candidate(actor,kind,id,mid)))throw new CommunityError('MEDIA_UNAVAILABLE');
 return {content,mime:before.metadata.mime_type};
}
type MediaRow=Prisma.media_filesGetPayload<{select:typeof selection}>;
const noOtherLinks:Prisma.media_filesWhereInput={
 campaign_media:{is:null},
 campaign_reports:{none:{}},campaign_updates:{none:{}},
 handover_media:{none:{}},incident_media:{none:{}},incident_updates:{none:{}},
 locations:{none:{}},message_attachments:{none:{}},
 organizations_organizations_logo_idTomedia_files:{none:{}},
 organizations_organizations_cover_idTomedia_files:{none:{}},post_media:{none:{}},
 support_requests:{none:{}},support_updates:{none:{}},
 user_profiles_user_profiles_avatar_idTomedia_files:{none:{}},
 user_profiles_user_profiles_cover_idTomedia_files:{none:{}},
 verification_documents:{none:{}},volunteer_task_updates:{none:{}},
};
async function hasGroupBrandingLink(tx:Prisma.TransactionClient,mid:bigint){
 const [table]=await tx.$queryRaw<{present:bigint}[]>`SELECT COUNT(*) AS present FROM information_schema.tables
  WHERE table_schema=DATABASE() AND table_name='community_groups'`;
 if(!table?.present)return false;
 return !!await tx.community_groups.findFirst({where:{OR:[{avatar_id:mid},{cover_id:mid}]},select:{id:true}});
}
function exactLink(kind:Kind,id:bigint):Prisma.media_filesWhereInput{
 return kind==='support'?{...noOtherLinks,resource_images:{none:{}},AND:[
  {support_request_media:{some:{support_request_id:id}}},
  {support_request_media:{every:{support_request_id:id}}},
 ]}:{...noOtherLinks,support_request_media:{none:{}},AND:[
  {resource_images:{some:{resource_id:id}}},
  {resource_images:{every:{resource_id:id}}},
 ]};
}
async function exactOwnerMedia(tx:Prisma.TransactionClient,kind:Kind,id:bigint,mid:bigint,owner:bigint){
 const m=await tx.media_files.findFirst({where:{id:mid,uploaded_by:owner,...exactLink(kind,id)},select:selection});
 if(!m||!visible(m,owner)||await hasGroupBrandingLink(tx,mid))throw new CommunityError('NOT_FOUND');
 return m;
}
function mediaCandidate(m:MediaRow):MediaRepositoryCandidate{
 if(m.deleted_at!==null||m.storage_provider!=='LOCAL'||getCommunityStoragePurpose(m.storage_key)!=='POST'||!mimes.includes(m.mime_type))throw new CommunityError('NOT_FOUND');
 return {metadata:{id:m.id,mime_type:m.mime_type,file_size:m.file_size,original_name:m.original_name,created_at:m.created_at,visibility:m.visibility,status:m.status},
  facts:{id:m.id,uploader:{id:m.uploaded_by,status:'ACTIVE',deletedAt:null},deletedAt:null,visibility:m.visibility,status:m.status},
  storage:{key:m.storage_key,provider:'LOCAL'},purpose:'POST'};
}
async function eligibleParent(tx:Prisma.TransactionClient,kind:Kind,id:bigint,owner:bigint,mode:'PUBLIC'|'REVIEW',areas?:bigint[]){
 const now=new Date();
 if(kind==='support')return !!await tx.support_requests.findFirst({where:{id,requester_id:owner,
  status:mode==='PUBLIC'?'APPROVED':{in:['PENDING','APPROVED']},
  ...(mode==='REVIEW'?{area_id:{in:areas},administrative_areas:{is_active:true}}:{}),
  support_categories:{is_active:true},
  users_support_requests_requester_idTousers:{status:'ACTIVE',deleted_at:null}},select:{id:true}});
 const row=await tx.donation_resources.findFirst({where:{id,donor_id:owner,organization_id:null,sponsor_id:null,
  status:mode==='PUBLIC'?'AVAILABLE':{in:['PENDING','AVAILABLE']},
  ...(areas?{area_id:{in:areas}}:{area_id:{not:null}}),
  users:{status:'ACTIVE',deleted_at:null},resource_categories:{is_active:true},administrative_areas:{is_active:true},
  ...(mode==='PUBLIC'?{OR:[{available_until:null},{available_until:{gt:now}}]}:{})},
  select:{id:true,quantity_total:true,quantity_reserved:true,quantity_delivered:true}});
 return !!row&&(mode==='REVIEW'||await isWholePackage(tx,'RESOURCE',id)||row.quantity_total.gt(row.quantity_reserved.plus(row.quantity_delivered)));
}
async function publicMedia(tx:Prisma.TransactionClient,kind:Kind,id:bigint,mid:bigint){
 const m=await tx.media_files.findFirst({where:{id:mid,visibility:'PUBLIC',status:'APPROVED',deleted_at:null,...exactLink(kind,id)},select:selection});
 if(!m||await hasGroupBrandingLink(tx,mid)||!(await eligibleParent(tx,kind,id,m.uploaded_by,'PUBLIC')))throw new CommunityError('NOT_FOUND');
 return mediaCandidate(m);
}
async function publicCandidate(kind:Kind,id:bigint,mid:bigint){
 if(!kindEnabled(kind))throw new CommunityError('NOT_FOUND');
 return getPrismaClient().$transaction(tx=>publicMedia(tx,kind,id,mid));
}
async function publicBytes(kind:Kind,id:bigint,mid:bigint,video:boolean){
 const before=await publicCandidate(kind,id,mid);
 if(video?before.metadata.mime_type!=='video/mp4':!['image/jpeg','image/png'].includes(before.metadata.mime_type))throw new CommunityError('NOT_FOUND');
 const content=await readVerifiedCommunityBytes(before);
 if(!sameMediaAccessSnapshot(before,await publicCandidate(kind,id,mid)))throw new CommunityError('MEDIA_UNAVAILABLE');
 return {content,mime:before.metadata.mime_type};
}
async function reviewerAreas(tx:Prisma.TransactionClient,actor:CommunityActor){
 const reviewerId=await requireModerationTransactionAuthorization(tx,actor),now=new Date();
 const areas=(await tx.area_coordinators.findMany({where:{user_id:reviewerId,status:'ACTIVE',starts_at:{lte:now},
  OR:[{expires_at:null},{expires_at:{gt:now}}],administrative_areas:{is_active:true}},select:{area_id:true}})).map(x=>x.area_id);
 if(!areas.length)throw new CommunityError('FORBIDDEN');
 return {reviewerId,areas};
}
async function reviewRecord(tx:Prisma.TransactionClient,mid:bigint,reviewerId:bigint,areas:bigint[]){
 const m=await tx.media_files.findFirst({where:{id:mid,visibility:'PUBLIC',status:'PENDING',deleted_at:null,
  uploaded_by:{not:reviewerId},...noOtherLinks},
  select:{...selection,support_request_media:{select:{support_request_id:true},take:2},resource_images:{select:{resource_id:true},take:2}}});
 if(!m||m.support_request_media.length+m.resource_images.length!==1)return null;
 if(await hasGroupBrandingLink(tx,mid))return null;
 const kind:Kind=m.support_request_media.length?'support':'resource';
 if(!kindEnabled(kind))return null;
 const id=m.support_request_media[0]?.support_request_id??m.resource_images[0]!.resource_id;
 if(!(await eligibleParent(tx,kind,id,m.uploaded_by,'REVIEW',areas)))return null;
 try{return {kind,id,media:m,candidate:mediaCandidate(m)};}catch(error){if(error instanceof CommunityError)return null;throw error;}
}
async function adminCandidate(actor:CommunityActor,mid:bigint){
 if(!enabled())throw new CommunityError('NOT_FOUND');
 return getPrismaClient().$transaction(async tx=>{
  const {reviewerId,areas}=await reviewerAreas(tx,actor),row=await reviewRecord(tx,mid,reviewerId,areas);
  if(!row)throw new CommunityError('NOT_FOUND');return row;
 },{isolationLevel:'Serializable'});
}
async function adminBytes(actor:CommunityActor,mid:bigint,video:boolean){
 const before=await adminCandidate(actor,mid);
 if(video?before.candidate.metadata.mime_type!=='video/mp4':!['image/jpeg','image/png'].includes(before.candidate.metadata.mime_type))throw new CommunityError('NOT_FOUND');
 const content=await readVerifiedCommunityBytes(before.candidate);
 const after=await adminCandidate(actor,mid);
 if(before.kind!==after.kind||before.id!==after.id||!sameMediaAccessSnapshot(before.candidate,after.candidate))throw new CommunityError('MEDIA_UNAVAILABLE');
 return {content,mime:before.candidate.metadata.mime_type};
}
const intentBody=z.strictObject({});
const decisionBody=z.strictObject({decision:z.enum(['APPROVED','REJECTED']),reason:z.string().trim().min(1).max(500)});
function mediaId(req:Request){return BigInt(mutualAidIdSchema.parse(req.params.mediaId));}
export const mutualAidAttachmentsRouter=createCommunityRouter(router=>{
 mountAidSocialInteractions(router);
 const noStore: RequestHandler = (_req,res,next) => {

   res.setHeader(
     "Cache-Control",
     "private, no-store"
   );

   res.vary("Authorization");

   next();
 };

 const read = [
   ...communityReadMiddleware(
     "read",
     "required"
   ),
   noStore
 ];
 router.get('/mutual-aid/attachments/availability',...read,(req,res,next)=>{try{if(Object.keys(req.query).length)throw new CommunityError('INVALID_REQUEST_BODY');res.json({enabled:uploadEnabled(),video:uploadEnabled()&&videoUploadEnabled(),readable:enabled(),resourceDirectPublish:resourceDirectPublishEnabled(),directPublish:directMediaEnabled()});}catch(e){next(e);}});
 const path='/mutual-aid/:kind/:recordId/attachments';
 router.post(path,uploadBoundary,communityRateLimits.mediaUpload.ip,requireAuthentication,communityRateLimits.mediaUpload.account,upload());
  router.post(path+'/public',uploadBoundary,communityRateLimits.mediaUpload.ip,requireAuthentication,communityRateLimits.mediaUpload.account,upload(true));
  router.post(path+'/manage',uploadBoundary,communityRateLimits.mediaUpload.ip,requireAuthentication,communityRateLimits.mediaUpload.account,upload(false,true));
  router.post(path+'/manage/public',uploadBoundary,communityRateLimits.mediaUpload.ip,requireAuthentication,communityRateLimits.mediaUpload.account,upload(true,true));
  router.patch(path+'/:mediaId/manage',...communityWriteMiddleware('postWrite','json'),noStore,async(req,res,next)=>{try{
   const input=z.strictObject({action:z.enum(['PUBLIC','PRIVATE','REMOVE']),expectedVisibility:z.enum(['PUBLIC','PRIVATE']),expectedStatus:z.enum(['PENDING','APPROVED','REJECTED'])}).parse(req.body);
   const {kind,id}=route(req),mid=mediaId(req),actor=getCommunityActor(req);
   // Do not promote a rejected file. Explicit publication requires verified storage bytes.
   const checked=input.action==='PUBLIC'?await authorized(actor,kind,id,true,async(tx,owner)=>{
    if(!directMediaEnabled()||!await eligibleParent(tx,kind,id,owner,'PUBLIC'))throw new CommunityError('CONFLICT');
    const m=await exactOwnerMedia(tx,kind,id,mid,owner);
    if(m.status==='REJECTED'||m.visibility!==input.expectedVisibility||m.status!==input.expectedStatus)throw new CommunityError('CONFLICT');
    if(m.mime_type==='video/mp4'&&!videoUploadEnabled())throw new CommunityError('UNSUPPORTED_MEDIA_TYPE');
    return mediaCandidate(m);
   },true):null;
   if(checked)await readVerifiedCommunityBytes(checked);
   const result=await authorized(actor,kind,id,true,async(tx,owner)=>{
    const m=await exactOwnerMedia(tx,kind,id,mid,owner);
    if(m.visibility!==input.expectedVisibility||m.status!==input.expectedStatus)throw new CommunityError('CONFLICT');
    if(input.action==='PUBLIC'&&(!checked||m.status==='REJECTED'||!directMediaEnabled()||!await eligibleParent(tx,kind,id,owner,'PUBLIC')||!sameMediaAccessSnapshot(checked,mediaCandidate(m))||(m.mime_type==='video/mp4'&&!videoUploadEnabled())))throw new CommunityError('CONFLICT');
    const visibility=input.action==='PUBLIC'?'PUBLIC':'PRIVATE';
    const status=input.action==='PUBLIC'?'APPROVED':m.status;
    if(visibility!==m.visibility||status!==m.status){
     const changed=await tx.media_files.updateMany({where:{id:mid,uploaded_by:owner,visibility:m.visibility,status:m.status,deleted_at:null,...exactLink(kind,id)},data:{visibility,status}});
     if(changed.count!==1)throw new CommunityError('CONFLICT');
    }
    if(input.action==='REMOVE'){
     const removed=kind==='support'?await tx.support_request_media.deleteMany({where:{support_request_id:id,media_id:mid}}):await tx.resource_images.deleteMany({where:{resource_id:id,media_id:mid}});
     if(removed.count!==1)throw new CommunityError('CONFLICT');
    }
    await tx.audit_logs.create({data:{actor_id:owner,entity_type:'MEDIA_FILE',entity_id:mid,action:input.action==='REMOVE'?'AID_MEDIA_DETACH':'AID_MEDIA_VISIBILITY',details:{kind,recordId:String(id),from:m.visibility,to:visibility,removed:input.action==='REMOVE'}},select:{id:true}});
    return {id:String(mid),visibility,status,removed:input.action==='REMOVE'};
   },true);res.json(result);
  }catch(e){next(e);}});
 router.get(path,...read,async(req,res,next)=>{try{const {kind,id}=route(req);res.json(await authorized(getCommunityActor(req),kind,id,false,async(tx,owner)=>(await links(tx,kind,id)).filter(x=>visible(x.media,owner)).map(x=>dto(x.media))));}catch(e){next(e);}});
 router.get(path+'/:mediaId/image',...read,async(req,res,next)=>{try{const {kind,id}=route(req);const mid=BigInt(mutualAidIdSchema.parse(req.params.mediaId));const r=await bytes(getCommunityActor(req),kind,id,mid,false);res.json({mimeType:r.mime,imageBase64:r.content.toString('base64')});}catch(e){next(e);}});
 router.get(path+'/:mediaId/video',...read,async(req,res,next)=>{try{const {kind,id}=route(req);const mid=BigInt(mutualAidIdSchema.parse(req.params.mediaId));await sendCommunityVideo(req,res,async()=>(await bytes(getCommunityActor(req),kind,id,mid,true)).content);}catch(e){next(e);}});
 if (process.env.NODE_ENV !== "production") {

 const intentPath=path+'/:mediaId/publication-intent';
 router.post(intentPath,...communityWriteMiddleware('postWrite','json'),async(req,res,next)=>{try{
  intentBody.parse(req.body);const {kind,id}=route(req),mid=mediaId(req);
  const result=await authorized(getCommunityActor(req),kind,id,false,async(tx,owner)=>{
   const m=await exactOwnerMedia(tx,kind,id,mid,owner);
   if(m.status==='REJECTED')throw new CommunityError('CONFLICT');
   if(m.visibility==='PUBLIC')return dto(m);
   const changed=await tx.media_files.updateMany({where:{id:mid,uploaded_by:owner,visibility:'PRIVATE',status:{in:['PENDING','APPROVED']},deleted_at:null},data:{visibility:'PUBLIC',status:'PENDING'}});
   if(changed.count!==1)throw new CommunityError('CONFLICT');
   await tx.audit_logs.create({data:{actor_id:owner,entity_type:'MEDIA_FILE',entity_id:mid,action:'AID_MEDIA_PUBLICATION_REQUESTED',details:{kind,recordId:String(id)}},select:{id:true}});
   return dto({...m,visibility:'PUBLIC',status:'PENDING'});
  });res.json(result);
 }catch(e){next(e);}});
 router.delete(intentPath,...communityWriteMiddleware('postWrite','none'),async(req,res,next)=>{try{
  const {kind,id}=route(req),mid=mediaId(req);
  const result=await authorized(getCommunityActor(req),kind,id,false,async(tx,owner)=>{
   const m=await exactOwnerMedia(tx,kind,id,mid,owner);
   if(m.visibility==='PRIVATE')return dto(m);
   const changed=await tx.media_files.updateMany({where:{id:mid,uploaded_by:owner,visibility:'PUBLIC',status:{in:['PENDING','APPROVED']},deleted_at:null},data:{visibility:'PRIVATE'}});
   if(changed.count!==1)throw new CommunityError('CONFLICT');
   await tx.audit_logs.create({data:{actor_id:owner,entity_type:'MEDIA_FILE',entity_id:mid,action:'AID_MEDIA_PUBLICATION_WITHDRAWN',details:{kind,recordId:String(id)}},select:{id:true}});
   return dto({...m,visibility:'PRIVATE'});
  });res.json(result);
 }catch(e){next(e);}});
 }

 const publicPath='/mutual-aid/:kind/:recordId/public-media';
 const publicRead = [
   ...communityReadMiddleware(
     "read",
     "optional"
   ),
   noStore
 ];
 router.get(publicPath,...publicRead,async(req,res,next)=>{try{
  const {kind,id}=route(req);
  const items=await getPrismaClient().$transaction(async tx=>{
   const rows=await tx.media_files.findMany({where:{...exactLink(kind,id),visibility:'PUBLIC',status:'APPROVED',deleted_at:null},select:selection,orderBy:{id:'asc'},take:11});
   const result=[];
   for(const m of rows){if(await hasGroupBrandingLink(tx,m.id)||!(await eligibleParent(tx,kind,id,m.uploaded_by,'PUBLIC')))continue;
    try{mediaCandidate(m);result.push({id:String(m.id),mimeType:m.mime_type,fileSize:String(m.file_size)});}catch(error){if(!(error instanceof CommunityError))throw error;}
   }
   return result.slice(0,10);
  });res.json({items,nextCursor:null});
 }catch(e){next(e);}});
 router.get(publicPath+'/:mediaId/image',...publicRead,async(req,res,next)=>{try{
  const {kind,id}=route(req),result=await publicBytes(kind,id,mediaId(req),false);
  res.json({mimeType:result.mime,imageBase64:result.content.toString('base64')});
 }catch(e){next(e);}});
 router.get(publicPath+'/:mediaId/video',...publicRead,async(req,res,next)=>{try{
  const {kind,id}=route(req),mid=mediaId(req);
  await sendCommunityVideo(req,res,async()=>(await publicBytes(kind,id,mid,true)).content);
 }catch(e){next(e);}});
 if (process.env.NODE_ENV === "production") {
   return;
 }

 const adminPath='/admin/mutual-aid/media';
 router.get(adminPath,...read,async(req,res,next)=>{try{
  if(!enabled())throw new CommunityError('NOT_FOUND');
  const query=mutualAidPageSchema.parse(req.query),window=buildCommunityPageWindow(query),actor=getCommunityActor(req);
  const page=await getPrismaClient().$transaction(async tx=>{
   const {reviewerId,areas}=await reviewerAreas(tx,actor);
   const supportWhere:Prisma.support_requestsWhereInput={area_id:{in:areas},status:{in:['PENDING','APPROVED']},
    support_categories:{is_active:true},administrative_areas:{is_active:true},users_support_requests_requester_idTousers:{status:'ACTIVE',deleted_at:null}};
   const resourceWhere:Prisma.donation_resourcesWhereInput={area_id:{in:areas},organization_id:null,sponsor_id:null,
    status:{in:['PENDING','AVAILABLE']},resource_categories:{is_active:true},administrative_areas:{is_active:true},users:{status:'ACTIVE',deleted_at:null}};
   const rows=await tx.media_files.findMany({where:{...noOtherLinks,deleted_at:null,visibility:'PUBLIC',status:'PENDING',
    uploaded_by:{not:reviewerId},storage_provider:'LOCAL',mime_type:{in:mimes},
    ...(window.beforeId!==null?{id:{lt:window.beforeId}}:{}),OR:[
     {support_request_media:{some:{support_requests:supportWhere}},resource_images:{none:{}}},
     {resource_images:{some:{donation_resources:resourceWhere}},support_request_media:{none:{}}},
    ]},select:{id:true},orderBy:{id:'desc'},take:window.take});
   const raw=finishCommunityPage(rows,query,row=>row.id),items=[];
   for(const row of raw.items){const found=await reviewRecord(tx,row.id,reviewerId,areas);
    if(found)items.push({id:String(row.id),kind:found.kind,recordId:String(found.id),mimeType:found.media.mime_type,
     fileSize:String(found.media.file_size),createdAt:found.media.created_at.toISOString()});
   }
   return {items,nextCursor:raw.nextCursor};
  },{isolationLevel:'Serializable'});res.json(page);
 }catch(e){next(e);}});
 router.get(adminPath+'/:mediaId/image',...read,async(req,res,next)=>{try{
  if(Object.keys(req.query).length)throw new CommunityError('INVALID_REQUEST_BODY');
  const result=await adminBytes(getCommunityActor(req),mediaId(req),false);
  res.json({mimeType:result.mime,imageBase64:result.content.toString('base64')});
 }catch(e){next(e);}});
 router.get(adminPath+'/:mediaId/video',...read,async(req,res,next)=>{try{
  if(Object.keys(req.query).length)throw new CommunityError('INVALID_REQUEST_BODY');
  const actor=getCommunityActor(req),mid=mediaId(req);
  await sendCommunityVideo(req,res,async()=>(await adminBytes(actor,mid,true)).content);
 }catch(e){next(e);}});
 router.post(adminPath+'/:mediaId/decision',...communityWriteMiddleware('moderation','json'),async(req,res,next)=>{try{
  if(Object.keys(req.query).length)throw new CommunityError('INVALID_REQUEST_BODY');
  const mid=mediaId(req),input=decisionBody.parse(req.body),actor=getCommunityActor(req);
  const before=await adminCandidate(actor,mid);
  if(input.decision==='APPROVED')await readVerifiedCommunityBytes(before.candidate);
  const result=await getPrismaClient().$transaction(async tx=>{
   const {reviewerId,areas}=await reviewerAreas(tx,actor),current=await reviewRecord(tx,mid,reviewerId,areas);
   if(!current||current.kind!==before.kind||current.id!==before.id||!sameMediaAccessSnapshot(before.candidate,current.candidate))throw new CommunityError('CONFLICT');
   const changed=await tx.media_files.updateMany({where:{id:mid,visibility:'PUBLIC',status:'PENDING',deleted_at:null},
    data:{status:input.decision,...(input.decision==='REJECTED'?{visibility:'PRIVATE' as const}:{})}});
   if(changed.count!==1)throw new CommunityError('CONFLICT');
   await tx.audit_logs.create({data:{actor_id:reviewerId,entity_type:'MEDIA_FILE',entity_id:mid,action:`AID_MEDIA_${input.decision}`,
    details:{kind:current.kind,recordId:String(current.id),reason:input.reason}},select:{id:true}});
   return {id:String(mid),kind:current.kind,recordId:String(current.id),status:input.decision,
    visibility:input.decision==='REJECTED'?'PRIVATE':'PUBLIC'};
  },{isolationLevel:'Serializable'});res.json(result);
 }catch(e){next(e);}});
});
