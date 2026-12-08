import { recordGroupNotification } from "../notifications/group-notification.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { requireGroupModerator, withGroupModerationTransaction } from "./group-moderation.authorization.js";
import { createHash } from "node:crypto";
import { z } from "zod";
type Tx = Prisma.TransactionClient;
const states = ["PENDING", "APPROVED", "REJECTED", "HIDDEN"];
const select = {id:true,post_id:true,parent_id:true,author_id:true,content:true,status:true,created_at:true,deleted_at:true} as const;
type Row = Prisma.commentsGetPayload<{select:typeof select}>;
const decision = z.strictObject({action:z.enum(["HIDE","DELETE"]),reason:z.string().trim().min(1).max(2000),fingerprint:z.string().regex(/^[0-9a-f]{64}$/),confirm:z.literal(true)});
function fingerprint(r:Row){return createHash("sha256").update(JSON.stringify([String(r.id),String(r.post_id),r.parent_id?.toString()??null,String(r.author_id),r.content,r.status,r.created_at.toISOString(),r.deleted_at?.toISOString()??null])).digest("hex");}
async function scope(tx:Tx,gid:bigint,pid:bigint,uid:bigint){
  await requireGroupModerator(tx,gid,uid,"COMMENT_MODERATE");
  const p=await tx.posts.findFirst({where:{id:pid,group_id:gid,organization_id:null,deleted_at:null},select:{id:true,status:true}});
  if(!p||!states.includes(p.status))throw new CommunityError("NOT_FOUND");
}
async function run<T>(actor:CommunityActor,write:boolean,work:(tx:Tx,uid:bigint)=>Promise<T>){
  try{return await withGroupModerationTransaction(actor,write,work);}catch(e){throw mapPostDatabaseError(e);}
}
export const groupCommentModerationService={
  list(actor:CommunityActor,gid:bigint,pid:bigint,input:unknown){return run(actor,false,async(tx,uid)=>{
    await scope(tx,gid,pid,uid);
    const q=communityPageQuerySchema.parse(input),w=buildCommunityPageWindow(q);
    const rows=await tx.comments.findMany({where:{post_id:pid,deleted_at:null,status:{in:states},...(w.beforeId===null?{}:{id:{lt:w.beforeId}})},select,orderBy:{id:"desc"},take:w.take});
    if(rows.some(r=>!states.includes(r.status)))throw new CommunityError("CONFLICT");
    const page=finishCommunityPage(rows,q,r=>r.id);
    return {items:page.items.map(r=>({id:String(r.id),postId:String(r.post_id),parentId:r.parent_id?.toString()??null,authorId:String(r.author_id),content:r.content,status:r.status,createdAt:r.created_at.toISOString(),fingerprint:fingerprint(r),canHide:r.author_id!==uid&&r.status==="APPROVED",canDelete:r.author_id!==uid})),nextCursor:page.nextCursor};
  });},
  decide(actor:CommunityActor,gid:bigint,pid:bigint,cid:bigint,input:unknown){return run(actor,true,async(tx,uid)=>{
    await scope(tx,gid,pid,uid);const b=decision.parse(input);
    const r=await tx.comments.findFirst({where:{id:cid,post_id:pid,deleted_at:null},select});
    if(!r||!states.includes(r.status))throw new CommunityError("NOT_FOUND");
    if(r.author_id===uid)throw new CommunityError("FORBIDDEN");
    if(fingerprint(r)!==b.fingerprint||(b.action==="HIDE"&&r.status!=="APPROVED"))throw new CommunityError("CONFLICT");
    const now=new Date();
    const result=await tx.comments.updateMany({where:{id:cid,post_id:pid,author_id:r.author_id,parent_id:r.parent_id,deleted_at:null,status:r.status,content:r.content},data:b.action==="HIDE"?{status:"HIDDEN"}:{deleted_at:now}});
    if(result.count!==1)throw new CommunityError("CONFLICT");
    await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"COMMENT",target_id:cid,action:b.action+"_GROUP_COMMENT",reason:b.reason,details:{postId:String(pid),previousStatus:r.status,newStatus:b.action==="HIDE"?"HIDDEN":r.status,softDeleted:b.action==="DELETE"}},select:{id:true}});
    await recordGroupNotification(tx,{type:b.action==="HIDE"?"GROUP_COMMENT_HIDDEN":"GROUP_COMMENT_DELETED",groupId:gid,actorId:uid,postId:pid,commentId:cid});
    return {id:String(cid),status:b.action==="HIDE"?"HIDDEN":r.status,deleted:b.action==="DELETE"};
  });}
};
