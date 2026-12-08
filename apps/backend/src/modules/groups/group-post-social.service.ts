import { loadGroupMemberIdentities } from "./group-member-identity.service.js";
import { recordGroupNotification } from "../notifications/group-notification.service.js";
import { requireCommentsUnlocked } from "./group-post-controls.repository.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { parseCreateComment, parseUpdateComment } from "../comments/comment.validator.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { requireInteractionWriteEnabled } from "../interactions/interaction-write.config.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { requireGroupPermission } from "./group.authorization.js";
import { requireGroupPostAccess, withGroupPostTransaction } from "./group-post.authorization.js";

type Tx = Prisma.TransactionClient;
const missing = (): never => { throw new CommunityError("NOT_FOUND"); };
const conflict = (): never => { throw new CommunityError("CONFLICT"); };
const select = {id:true,post_id:true,parent_id:true,author_id:true,content:true,status:true,created_at:true} as const;
type Row = Prisma.commentsGetPayload<{select:typeof select}>;
function visibleAuthor(uid:bigint): Prisma.usersWhereInput {
  return {status:"ACTIVE",deleted_at:null,email_verified_at:{not:null},user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:uid}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:uid}}};
}
function dto(row:Row,uid:bigint,active:boolean){
  return {id:String(row.id),postId:String(row.post_id),parentId:row.parent_id?.toString()??null,authorId:String(row.author_id),content:row.content,createdAt:row.created_at.toISOString(),canEdit:active&&row.author_id===uid,canDelete:active&&row.author_id===uid};
}
async function run<T>(actor:CommunityActor,work:(tx:Tx,uid:bigint)=>Promise<T>):Promise<T>{
  try{return await withGroupPostTransaction(actor,work);}catch(e){throw mapPostDatabaseError(e);}
}
async function root(tx:Tx,pid:bigint,cid:bigint,uid:bigint){
  const row=await tx.comments.findFirst({where:{id:cid,post_id:pid,parent_id:null,status:"APPROVED",deleted_at:null,users:{is:visibleAuthor(uid)}},select});
  if(!row||row.status!=="APPROVED")return missing();return row;
}
async function comment(tx:Tx,pid:bigint,cid:bigint,uid:bigint){
  const row=await tx.comments.findFirst({where:{id:cid,post_id:pid,status:"APPROVED",deleted_at:null,users:{is:visibleAuthor(uid)}},select});
  if(!row||row.status!=="APPROVED")return missing();
  if(row.parent_id!==null)await root(tx,pid,row.parent_id,uid);
  return row;
}
export { comment as requireVisibleGroupComment };
async function readApproved(tx:Tx,gid:bigint,pid:bigint,uid:bigint){
  const a=await requireGroupPostAccess(tx,gid,uid,"READ",pid);
  if(a.post?.status!=="APPROVED")return missing();return a;
}
export const groupPostSocialService={
  list(actor:CommunityActor,gid:bigint,pid:bigint,parent:bigint|null,input:unknown){return run(actor,async(tx,uid)=>{
    const a=await readApproved(tx,gid,pid,uid);const query=communityPageQuerySchema.parse(input),w=buildCommunityPageWindow(query);
    if(parent!==null)await root(tx,pid,parent,uid);
    const rows=await tx.comments.findMany({where:{post_id:pid,parent_id:parent,deleted_at:null,status:"APPROVED",users:{is:visibleAuthor(uid)},...(w.beforeId===null?{}:{id:{lt:w.beforeId}})},select,orderBy:{id:"desc"},take:w.take});
    if(rows.some(r=>r.status!=="APPROVED"))return conflict();
    const page=finishCommunityPage(rows,query,r=>r.id);
    const identities=await loadGroupMemberIdentities(tx,actor,uid,page.items.map(r=>r.author_id));
    return {items:page.items.map(r=>({...dto(r,uid,a.active),authorIdentity:identities.get(r.author_id)??null})),nextCursor:page.nextCursor};
  });},
  create(actor:CommunityActor,gid:bigint,pid:bigint,input:unknown){return run(actor,async(tx,uid)=>{
    requirePostWriteEnabled();requireGroupPermission(await requireGroupPostAccess(tx,gid,uid,"INTERACT",pid),"COMMENT_CREATE");await requireCommentsUnlocked(tx,gid,pid);const data=parseCreateComment(input);
    if(data.parentId!==null)await root(tx,pid,data.parentId,uid);
    const row=await tx.comments.create({data:{post_id:pid,author_id:uid,parent_id:data.parentId,content:data.content,status:"APPROVED"},select});
    await recordGroupNotification(tx,{
      type:row.parent_id===null?"GROUP_POST_COMMENTED":"GROUP_COMMENT_REPLIED",
      groupId:gid,actorId:uid,postId:pid,commentId:row.id,
    });
    requirePostWriteEnabled();return dto(row,uid,true);
  });},
  edit(actor:CommunityActor,gid:bigint,pid:bigint,cid:bigint,input:unknown){return run(actor,async(tx,uid)=>{
    requirePostWriteEnabled();requireGroupPermission(await requireGroupPostAccess(tx,gid,uid,"INTERACT",pid),"COMMENT_CREATE");await requireCommentsUnlocked(tx,gid,pid);const row=await comment(tx,pid,cid,uid);if(row.author_id!==uid)throw new CommunityError("FORBIDDEN");
    const patch=parseUpdateComment(input);if(patch.content===row.content)return dto(row,uid,true);
    const changed=await tx.comments.updateMany({where:{id:cid,post_id:pid,author_id:uid,status:"APPROVED",deleted_at:null,content:row.content},data:{content:patch.content}});if(changed.count!==1)return conflict();
    requirePostWriteEnabled();return dto(await comment(tx,pid,cid,uid),uid,true);
  });},
  remove(actor:CommunityActor,gid:bigint,pid:bigint,cid:bigint){return run(actor,async(tx,uid)=>{
    requirePostWriteEnabled();await requireGroupPostAccess(tx,gid,uid,"INTERACT",pid);const row=await comment(tx,pid,cid,uid);if(row.author_id!==uid)throw new CommunityError("FORBIDDEN");
    const changed=await tx.comments.updateMany({where:{id:cid,post_id:pid,author_id:uid,status:"APPROVED",deleted_at:null},data:{deleted_at:new Date()}});if(changed.count!==1)return conflict();requirePostWriteEnabled();
  });},
  edge(actor:CommunityActor,gid:bigint,pid:bigint,kind:"like"|"save",add:boolean){return run(actor,async(tx,uid)=>{
    requireInteractionWriteEnabled();await requireGroupPostAccess(tx,gid,uid,"INTERACT",pid);
    const data={post_id:pid,user_id:uid},where={post_id_user_id:data};
    if(kind==="like"){
      if(add){
        if(!await tx.post_likes.findUnique({where,select:{post_id:true}})){
          await tx.post_likes.create({data,select:{post_id:true}});
          await recordGroupNotification(tx,{type:"GROUP_POST_LIKED",groupId:gid,actorId:uid,postId:pid});
        }
      }else await tx.post_likes.deleteMany({where:data});
    }
    else{if(add){if(!await tx.post_saves.findUnique({where,select:{post_id:true}}))await tx.post_saves.create({data,select:{post_id:true}});}else await tx.post_saves.deleteMany({where:data});}
    requireInteractionWriteEnabled();
  });},
  summary(actor:CommunityActor,gid:bigint,pid:bigint){return run(actor,async(tx,uid)=>{
    const a=await readApproved(tx,gid,pid,uid);
    // Count only visible root comments and likes; replies are paged separately.
    const [commentCount,likeCount,liked,saved]=await Promise.all([
      tx.comments.count({where:{post_id:pid,parent_id:null,deleted_at:null,status:"APPROVED",users:{is:visibleAuthor(uid)}}}),
      tx.post_likes.count({where:{post_id:pid,users:{is:visibleAuthor(uid)}}}),
      tx.post_likes.findUnique({where:{post_id_user_id:{post_id:pid,user_id:uid}},select:{post_id:true}}),
      tx.post_saves.findUnique({where:{post_id_user_id:{post_id:pid,user_id:uid}},select:{post_id:true}})
    ]);return {rootCommentCount:commentCount,likeCount,likedByMe:!!liked,savedByMe:!!saved,canInteract:a.active};
  });}
};
