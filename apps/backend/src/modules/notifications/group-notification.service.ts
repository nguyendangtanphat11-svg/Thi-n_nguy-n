import { allowsGroupNotification, isOptionalGroupNotification, notificationPreferencesEnabled } from "./group-notification-preferences.policy.js";
import { readNotificationLevel } from "./group-notification-preferences.repository.js";
import { groupCustomPermissionsEnabled, readGroupPermissionRows } from "../groups/group-permissions.repository.js";
import { resolvePermissions } from "../groups/group-permissions.policy.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { insertNotification } from "./notification.repository.js";
import { groupNotificationMessages } from "./group-notification.events.js";
import type { GroupNotificationEvent } from "./group-notification.types.js";

type Tx = Prisma.TransactionClient;
const memberStates = {
  GROUP_JOIN_REQUESTED: "PENDING", GROUP_JOIN_APPROVED: "ACTIVE", GROUP_JOIN_REJECTED: "REJECTED",
  GROUP_MEMBER_REMOVED: "LEFT", GROUP_MEMBER_BANNED: "BANNED", GROUP_MEMBER_UNBANNED: "LEFT",
  GROUP_ROLE_CHANGED: "ACTIVE", GROUP_OWNERSHIP_TRANSFERRED: "ACTIVE",
} as const;
function invariant(condition: unknown): asserts condition {
  if (!condition) throw new Error("Group notification event does not match persisted state");
}
async function eligible(tx:Tx, uid:bigint) {
  return !!await tx.users.findFirst({where:{id:uid,status:"ACTIVE",deleted_at:null,email_verified_at:{not:null},
    user_roles_user_roles_user_idTousers:{none:{roles:{is:{code:"ADMIN",is_active:true}}}}},select:{id:true}});
}
async function blocked(tx:Tx,a:bigint,b:bigint) {
  return !!await tx.user_blocks.findFirst({where:{OR:[{blocker_id:a,blocked_id:b},{blocker_id:b,blocked_id:a}]},select:{id:true}});
}
async function active(tx:Tx,gid:bigint,uid:bigint) {
  return !!await tx.group_members.findFirst({where:{group_id:gid,user_id:uid,status:"ACTIVE"},select:{id:true}});
}
async function staff(tx:Tx,gid:bigint,owner:bigint,moderators:boolean) {
  const rows=await tx.group_members.findMany({where:{group_id:gid,status:"ACTIVE",OR:[{role:"OWNER",user_id:owner},{role:"ADMIN",user_id:{not:owner}},...(moderators||groupCustomPermissionsEnabled()?[{role:"MODERATOR" as const,user_id:{not:owner}}]:[]),...(groupCustomPermissionsEnabled()?[{role:"MEMBER" as const,user_id:{not:owner}}]:[])]},select:{user_id:true,role:true}});
  if(!groupCustomPermissionsEnabled())return rows.map(r=>r.user_id);
  const decisions=await readGroupPermissionRows(tx,gid);
  const permission=moderators?"POST_MODERATE":"MEMBER_REVIEW";
  return rows.filter(r=>resolvePermissions(true,r.user_id===owner&&r.role==="OWNER",r.role,decisions)[permission]).map(r=>r.user_id);
}
/** Call once, inside the same already-authorized business transaction, only after a real mutation.
 * Never expose this helper as an HTTP endpoint. Do not call for idempotent/no-op branches.
 * Notification persistence failure propagates, so the parent transaction rolls back.
 */
export async function recordGroupNotification(tx:Tx,event:GroupNotificationEvent):Promise<void> {
  const {type,groupId:gid,actorId:actor}=event;
  const group=await tx.community_groups.findFirst({where:{id:gid,status:"ACTIVE",deleted_at:null},select:{id:true,owner_id:true}});
  invariant(group);
  if(!await eligible(tx,actor)) return;
  let recipients:bigint[]=[];
  let requireActive=false;
  let respectBlocks=false;
  const payload:Prisma.InputJsonObject={groupId:String(gid)};
  if("memberId" in event){
    const m=await tx.group_members.findFirst({where:{id:event.memberId,group_id:gid},select:{user_id:true,role:true,status:true}});
    invariant(m && m.status===memberStates[event.type]);
    if(event.type==="GROUP_JOIN_REQUESTED"){
      invariant(m.user_id===actor && m.role==="MEMBER");
      recipients=await staff(tx,gid,group.owner_id,false);
      requireActive=true;respectBlocks=true;
    }else{
      if(event.type==="GROUP_OWNERSHIP_TRANSFERRED")invariant(m.role==="OWNER" && group.owner_id===m.user_id);
      recipients=[m.user_id];
      requireActive=event.type==="GROUP_JOIN_APPROVED"||event.type==="GROUP_ROLE_CHANGED"||event.type==="GROUP_OWNERSHIP_TRANSFERRED";
    }
  }else if("invitationId" in event){
    const i=await tx.group_invitations.findFirst({where:{id:event.invitationId,group_id:gid},select:{inviter_id:true,invitee_id:true,status:true,expires_at:true}});
    invariant(i);
    if(event.type==="GROUP_INVITATION_RECEIVED"){
      invariant(i.status==="PENDING" && i.inviter_id===actor && i.expires_at>new Date());
      recipients=[i.invitee_id];
    }else{
      invariant(i.invitee_id===actor && i.status===(event.type==="GROUP_INVITATION_ACCEPTED"?"ACCEPTED":"REJECTED"));
      recipients=[i.inviter_id];requireActive=true;
    }
    respectBlocks=true;
  }else{
    const p=await tx.posts.findFirst({where:{id:event.postId,group_id:gid,organization_id:null,deleted_at:null},select:{id:true,author_id:true,status:true}});
    invariant(p);
    // Keep post target separate until frontend routing understands group notifications.
    // Existing FE07 interprets payload.postId as a global community post link.
    Object.assign(payload,{groupPostId:String(p.id)});
    if("commentId" in event){
      const c=await tx.comments.findFirst({where:{id:event.commentId,post_id:p.id},select:{id:true,author_id:true,parent_id:true,status:true,deleted_at:true}});
      invariant(c);
      if(event.type==="GROUP_POST_COMMENTED"||event.type==="GROUP_COMMENT_REPLIED"){
        invariant(p.status==="APPROVED" && c.status==="APPROVED" && c.deleted_at===null && c.author_id===actor);
        requireActive=true;respectBlocks=true;
        if(event.type==="GROUP_POST_COMMENTED"){
          invariant(c.parent_id===null);recipients=[p.author_id];
        }else{
          invariant(c.parent_id!==null);
          const root=await tx.comments.findFirst({where:{id:c.parent_id,post_id:p.id,parent_id:null,status:"APPROVED",deleted_at:null},select:{author_id:true}});
          invariant(root);recipients=[root.author_id];
        }
      }else{
        invariant(event.type==="GROUP_COMMENT_HIDDEN"?c.status==="HIDDEN"&&c.deleted_at===null:c.deleted_at!==null);
        recipients=[c.author_id];
      }
    }else{
      switch(event.type){
        case "GROUP_POST_PENDING":
          invariant(p.status==="PENDING"&&p.author_id===actor);
          recipients=await staff(tx,gid,group.owner_id,true);requireActive=true;break;
        case "GROUP_POST_LIKED":
          invariant(p.status==="APPROVED");
          invariant(await tx.post_likes.findFirst({where:{post_id:p.id,user_id:actor},select:{post_id:true}}));
          recipients=[p.author_id];requireActive=true;respectBlocks=true;break;
        case "GROUP_POST_APPROVED":
          invariant(p.status==="APPROVED");recipients=[p.author_id];requireActive=true;break;
        case "GROUP_POST_REJECTED":
          invariant(p.status==="REJECTED");recipients=[p.author_id];break;
        case "GROUP_POST_HIDDEN":
          invariant(p.status==="HIDDEN");recipients=[p.author_id];break;
      }
    }
  }
  const [title,body]=groupNotificationMessages[type];
  for(const uid of new Set(recipients)){
    if(uid===actor||!await eligible(tx,uid))continue;
    if(requireActive&&!await active(tx,gid,uid))continue;
    if(respectBlocks&&await blocked(tx,actor,uid))continue;
    if(notificationPreferencesEnabled() && requireActive && isOptionalGroupNotification(type) && !allowsGroupNotification(await readNotificationLevel(tx,gid,uid),type))continue;
    await insertNotification(tx,{userId:uid,type,title,body,payload});
  }
}
