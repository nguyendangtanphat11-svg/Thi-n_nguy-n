import { insertNotification } from "../notifications/notification.repository.js";
import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import { reportStatuses, reportDecisionAllowed, reportRevision, reportDecisionNote, ownReportNote } from "./admin-report-policy.js";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityPageQuerySchema,communityIdSchema } from "../community/community.validator.js";
import { buildCommunityPageWindow,finishCommunityPage } from "../community/community-pagination.js";
import { requireModerationTransactionAuthorization } from "./moderation.authorization.js";
import { mapInteractionDatabaseError } from "../interactions/interaction-error.policy.js";
function gate(write=false){if(process.env.MODERATION_REVIEW_ENABLED!=="true" || (write&&process.env.MODERATION_WRITE_ENABLED!=="true")||!["development","test"].includes(process.env.NODE_ENV??""))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
function reportScope(moderatorId:bigint):Prisma.reportsWhereInput {return {support_request_id:null,resource_id:null,campaign_id:null,OR:[
 {post_id:{not:null},comment_id:null,posts:{is:{organization_id:null, group_id: null,author_id:{not:moderatorId}}}},
 {post_id:null,comment_id:{not:null},comments:{is:{author_id:{not:moderatorId},posts:{is:{organization_id:null, group_id: null,author_id:{not:moderatorId}}}}}},
 ]};}
export async function listModerationCommunityQueue(actor:CommunityActor,input:unknown,kind:"COMMENT"|"REPORT"){
 if(kind==='REPORT')return listAdminReports(actor,input);
 gate();const query=communityPageQuerySchema.extend({q:z.string().trim().min(1).max(100).optional()}).parse(input),w=buildCommunityPageWindow(query),cursor=w.beforeId===null?{}:{id:{lt:w.beforeId}};
 try{return await getPrismaClient().$transaction(async tx=>{
  const moderatorId=await requireModerationTransactionAuthorization(tx,actor);
  const term=query.q?.replace(/[\\%_]/g, character => "\\" + character);
  const parsedId=communityIdSchema.safeParse(query.q);
  const idFilter=parsedId.success?[{id:BigInt(parsedId.data)}]:[];
   const rows=await tx.comments.findMany({where:{...cursor,...(term?{OR:[{content:{contains:term}},...idFilter]}:{}),status:"PENDING",deleted_at:null,author_id:{not:moderatorId},users:{is:{status:"ACTIVE",deleted_at:null}},posts:{is:{organization_id:null, group_id: null,deleted_at:null,status:"APPROVED",post_categories:{is:{is_active:true}}}}},select:{id:true,post_id:true,parent_id:true,status:true,created_at:true},orderBy:{id:"desc"},take:w.take});
   if(rows.some(r=>r.status!=="PENDING"))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
   const page=finishCommunityPage(rows,query,r=>r.id);await requireModerationTransactionAuthorization(tx,actor);gate();
   return {items:page.items.map(r=>({id:r.id.toString(),postId:r.post_id.toString(),parentId:r.parent_id?.toString()??null,createdAt:r.created_at.toISOString()})),nextCursor:page.nextCursor};
 },{isolationLevel:"Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}
const reportListSchema=communityPageQuerySchema.extend({status:z.enum(['ALL',...reportStatuses]).optional(),target:z.enum(['POST','COMMENT']).optional(),q:z.string().trim().min(1).max(100).optional()});
// PROD-02.12C
function requireProductionReportRead(): void {

  if (process.env.NODE_ENV !== "production") {
    gate();
    return;
  }

  if (
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
    process.env.MODERATION_REVIEW_ENABLED !== "true"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

export async function listAdminReports(actor:CommunityActor,input:unknown){
 requireProductionReportRead();const q=reportListSchema.parse(input),w=buildCommunityPageWindow(q);
 try{return await getPrismaClient().$transaction(async tx=>{
  const admin=await requireModerationTransactionAuthorization(tx,actor);
  const term=q.q?.replace(/[\\%_]/g,c=>'\\'+c),exact=communityIdSchema.safeParse(q.q);
  const search:Prisma.reportsWhereInput[]=term?[{reason:{contains:term}}]:[];
  if(exact.success){const id=BigInt(exact.data);search.push({id},{post_id:id},{comment_id:id});}
  const rows=await tx.reports.findMany({where:{AND:[reportScope(admin),{reporter_id:{not:admin}},
    {status:q.status==='ALL'?{in:[...reportStatuses]}:q.status??'PENDING'},
    ...(q.target?[q.target==='POST'?{post_id:{not:null}}:{comment_id:{not:null}}]:[]),
    ...(search.length?[{OR:search}]:[]),...(w.beforeId===null?[]:[{id:{lt:w.beforeId}}])]},
    select:{id:true,post_id:true,comment_id:true,reason:true,status:true,created_at:true,
      users:{select:{user_profiles:{select:{display_name:true}}}},comments:{select:{post_id:true}}},orderBy:{id:'desc'},take:w.take});
  const page=finishCommunityPage(rows,q,r=>r.id);
  await requireModerationTransactionAuthorization(tx,actor);requireProductionReportRead();
  return {items:page.items.map(r=>({id:String(r.id),postId:r.post_id===null?null:String(r.post_id),commentId:r.comment_id===null?null:String(r.comment_id),
    sourcePostId:String(r.post_id??r.comments?.post_id),reporter:r.users.user_profiles?.display_name??null,reason:r.reason,status:r.status,createdAt:r.created_at.toISOString()})),nextCursor:page.nextCursor};
 },{isolationLevel:
    process.env.NODE_ENV === "production"
      ? "ReadCommitted"
      : "Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}
const targetPostSelect={id:true,title:true,content:true,status:true,deleted_at:true,updated_at:true} as const;
async function findReport(tx:Prisma.TransactionClient,admin:bigint,id:bigint){
 return tx.reports.findFirst({where:{AND:[reportScope(admin),{id,reporter_id:{not:admin}}]},select:{id:true,reporter_id:true,post_id:true,comment_id:true,reason:true,status:true,created_at:true,
   posts:{select:targetPostSelect},comments:{select:{id:true,post_id:true,content:true,status:true,deleted_at:true,posts:{select:targetPostSelect}}}}});
}
export async function readAdminReport(actor:CommunityActor,idInput:unknown){
 requireProductionReportRead();const id=BigInt(communityIdSchema.parse(idInput));
 try{return await getPrismaClient().$transaction(async tx=>{
  const admin=await requireModerationTransactionAuthorization(tx,actor);
  const row=await findReport(tx,admin,id);if(!row)throw new CommunityError('NOT_FOUND');
  const post=row.posts??row.comments?.posts;const target=row.comments??row.posts;
  if(!post||!target||!reportStatuses.some(s=>s===row.status))throw new CommunityError('CONFLICT');
  const history=await tx.audit_logs.findMany({where:{actor_id:admin,entity_type:'REPORT',entity_id:id,action:{in:['COMMUNITY_REPORT_RESOLVED','COMMUNITY_REPORT_DISMISSED']}},
    select:{id:true,action:true,created_at:true,details:true},orderBy:{id:'desc'},take:20});
  await requireModerationTransactionAuthorization(tx,actor);requireProductionReportRead();
  const available=post.deleted_at===null&&target.deleted_at===null;
  return {id:String(row.id),status:row.status,revision:reportRevision(row),kind:row.comment_id===null?'POST':'COMMENT',
    postId:String(post.id),targetId:String(target.id),postTitle:post.deleted_at===null?post.title:null,
    targetStatus:target.deleted_at===null?target.status:'DELETED',content:available?target.content:null,
    reason:row.reason,history:history.map(h=>({id:String(h.id),decision:h.action==='COMMUNITY_REPORT_RESOLVED'?'RESOLVED':'DISMISSED',note:ownReportNote(h.details),createdAt:h.created_at.toISOString()}))};
 },{isolationLevel:
    process.env.NODE_ENV === "production"
      ? "ReadCommitted"
      : "Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}
// A report decision does not implicitly change the reported content.
// All callers must submit the revision returned by the reviewed detail.
const decisionSchema=z.strictObject({decision:z.enum(['RESOLVED','DISMISSED']),reason:z.string().trim().max(2000).optional().refine(v=>v===undefined||!v.includes('\0')),revision:z.string().regex(/^[0-9a-f]{64}$/)});
export async function decideCommunityReport(actor:CommunityActor,idInput:unknown,input:unknown){
 gate(true);const id=BigInt(communityIdSchema.parse(idInput)),body=decisionSchema.parse(input);
 try{return await getPrismaClient().$transaction(async tx=>{
  const admin=await requireModerationTransactionAuthorization(tx,actor);
  const row=await findReport(tx,admin,id);
  if(!row)throw new CommunityError('NOT_FOUND');
  if(!reportDecisionAllowed(row.status,body.decision)||(reportRevision(row)!==body.revision))throw new CommunityError('CONFLICT');
  const updated=await tx.reports.updateMany({where:{AND:[reportScope(admin),{id,status:'PENDING',reporter_id:{not:admin}}]},data:{status:body.decision}});
  if(updated.count!==1)throw new CommunityError('CONFLICT');
  await tx.audit_logs.create({data:{actor_id:admin,entity_type:'REPORT',entity_id:id,action:'COMMUNITY_REPORT_'+body.decision,details:{previousStatus:'PENDING',status:body.decision,reason:reportDecisionNote(body.decision,body.reason)}},select:{id:true}});
  await requireModerationTransactionAuthorization(tx,actor);gate(true);
   await insertNotification(tx,{userId:row.reporter_id,type:"REPORT_RESOLVED",title:"Báo cáo đã được xử lý",body:body.decision==='RESOLVED'?"Báo cáo của bạn đã được chấp nhận.":"Báo cáo của bạn không được chấp nhận.",payload:{}});
  return {id:String(id),status:body.decision};
 },{isolationLevel:'Serializable'});}catch(e){throw mapInteractionDatabaseError(e);}
}
