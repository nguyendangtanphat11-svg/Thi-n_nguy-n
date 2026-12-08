import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema, communityPageQuerySchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { requireCommunityActionSession, requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import { requireModerationTransactionAuthorization } from "../moderation/moderation.authorization.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { mapCommentDatabaseError } from "./comment-error.policy.js";
const managementSchema = z.strictObject({ action:z.enum(["HIDE","DELETE"]),reason:z.string().trim().min(1).max(2000) });
const validStates = ["PENDING","APPROVED","REJECTED","HIDDEN"];
function moderationGate(write=false){
 if(process.env.MODERATION_REVIEW_ENABLED!=="true"||(write&&process.env.MODERATION_WRITE_ENABLED!=="true")||!["development","test"].includes(process.env.NODE_ENV??""))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}
export async function manageComment(actor:CommunityActor,postInput:unknown,commentInput:unknown,input:unknown){
 const postId=BigInt(communityIdSchema.parse(postInput)),commentId=BigInt(communityIdSchema.parse(commentInput)),body=managementSchema.parse(input);
 const isAdmin=actor.kind==="AUTHENTICATED"&&actor.principal.user.roles.includes("ADMIN");
 if(isAdmin)moderationGate(true);else requirePostWriteEnabled();
 try{return await getPrismaClient().$transaction(async tx=>{
  const fresh=isAdmin?null:await requireCommunityActionSession(tx,actor);
  const viewer=fresh?requireCommunityActionIdentity(fresh).userId:await requireModerationTransactionAuthorization(tx,actor);
  const post=await tx.posts.findFirst({where:{id:postId,organization_id:null, group_id: null,deleted_at:null},select:{author_id:true,status:true}});
  if(!post||(!isAdmin&&post.author_id!==viewer))throw new CommunityError("NOT_FOUND");
  const row=await tx.comments.findFirst({where:{id:commentId,post_id:postId,deleted_at:null,status:{in:validStates}},select:{id:true,status:true,content:true,author_id:true}});
  if(!row)throw new CommunityError("NOT_FOUND");
  if(isAdmin&&row.author_id===viewer)throw new CommunityError("FORBIDDEN");
  if(body.action==="HIDE"&&row.status!=="APPROVED")throw new CommunityError("CONFLICT");
  const updated=await tx.comments.updateMany({where:{id:commentId,post_id:postId,deleted_at:null,status:row.status,content:row.content},data:body.action==="HIDE"?{status:"HIDDEN"}:{deleted_at:new Date()}});
  if(updated.count!==1)throw new CommunityError("CONFLICT");
  if(isAdmin)await tx.moderation_logs.create({data:{moderator_id:viewer,comment_id:commentId,action:body.action,reason:body.reason},select:{id:true}});
  await tx.audit_logs.create({data:{actor_id:viewer,entity_type:"COMMENT",entity_id:commentId,action:(isAdmin?"COMMUNITY_ADMIN_COMMENT_":"COMMUNITY_POST_OWNER_COMMENT_")+body.action,details:{postId:postId.toString(),previousStatus:row.status,reason:body.reason}},select:{id:true}});
  if(fresh){requirePostWriteEnabled();await requireCommunityActionSession(tx,fresh);}else{moderationGate(true);await requireModerationTransactionAuthorization(tx,actor);}
 },{isolationLevel:"Serializable"});}catch(e){throw mapCommentDatabaseError(e);}
}
export async function listAdminPostComments(actor:CommunityActor,postInput:unknown,input:unknown){
 moderationGate();const postId=BigInt(communityIdSchema.parse(postInput)),query=communityPageQuerySchema.parse(input),window=buildCommunityPageWindow(query);
 try{return await getPrismaClient().$transaction(async tx=>{
  const admin=await requireModerationTransactionAuthorization(tx,actor);
  const post=await tx.posts.findFirst({where:{id:postId,organization_id:null, group_id: null,deleted_at:null},select:{id:true}});
  if(!post)throw new CommunityError("NOT_FOUND");
  const rows=await tx.comments.findMany({where:{post_id:postId,deleted_at:null,status:{in:validStates},...(window.beforeId===null?{}:{id:{lt:window.beforeId}})},select:{id:true,parent_id:true,author_id:true,content:true,status:true,created_at:true,users:{select:{user_profiles:{select:{display_name:true}}}}},orderBy:{id:"desc"},take:window.take});
  const page=finishCommunityPage(rows,query,r=>r.id);
  await requireModerationTransactionAuthorization(tx,actor);moderationGate();
  return {items:page.items.map(r=>({id:r.id.toString(),parentId:r.parent_id?.toString()??null,content:r.content,status:r.status,createdAt:r.created_at.toISOString(),author:r.users.user_profiles?.display_name??null,canManage:r.author_id!==admin})),nextCursor:page.nextCursor};
 },{isolationLevel:"Serializable"});}catch(e){throw mapCommentDatabaseError(e);}
}
