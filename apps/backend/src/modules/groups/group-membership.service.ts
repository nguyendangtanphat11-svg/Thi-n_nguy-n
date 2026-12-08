import { notificationPreferencesEnabled, type NotificationLevel } from "../notifications/group-notification-preferences.policy.js";
import { readNotificationLevel,writeNotificationLevel } from "../notifications/group-notification-preferences.repository.js";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { groupAccess, groupSession, requireGroupActor } from "./group.authorization.js";
import { PERMISSIONS } from "../../constants/permissions.js";
import { requireCommunityActionSession } from "../community/community-action-session.repository.js";
import { communityIdSchema } from "../community/community.validator.js";
import type { GroupMemberSearch } from "./group-member-search.validator.js";
import { loadGroupMemberIdentities } from "./group-member-identity.service.js";
import { recordGroupNotification } from "../notifications/group-notification.service.js";
import type { GroupMemberEvent } from "../notifications/group-notification.types.js";

type Tx = Prisma.TransactionClient;
type Action = "APPROVE" | "REJECT" | "REMOVE" | "BAN" | "UNBAN";
const decisionEvent: Record<Action, GroupMemberEvent> = {
  APPROVE: "GROUP_JOIN_APPROVED",
  REJECT: "GROUP_JOIN_REJECTED",
  REMOVE: "GROUP_MEMBER_REMOVED",
  BAN: "GROUP_MEMBER_BANNED",
  UNBAN: "GROUP_MEMBER_UNBANNED",
};
const deny = (): never => { throw new CommunityError("FORBIDDEN"); };
const conflict = (): never => { throw new CommunityError("CONFLICT"); };
const missing = (): never => { throw new CommunityError("NOT_FOUND"); };
function run<T>(actor: CommunityActor, work: (tx: Tx, uid: bigint) => Promise<T>) {
  if (process.env.GROUP_MANAGEMENT_ENABLED !== "true" || !(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_MEMBERSHIP_ENABLED === "true"
      )
    )) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  requireGroupActor(actor);
  return getPrismaClient().$transaction(async tx => {
    const uid = await groupSession(tx, actor);
    const result = await work(tx, uid);
    await groupSession(tx, actor);
    return result;
  }, { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" });
}
const memberSelect = { id:true, user_id:true, role:true, status:true, joined_at:true, requested_at:true } as const;
type MemberRow = Prisma.group_membersGetPayload<{ select: typeof memberSelect }>;
function memberDto(m: MemberRow) {
  return { id:String(m.id), userId:String(m.user_id), role:m.role, status:m.status, joinedAt:m.joined_at?.toISOString() ?? null, requestedAt:m.requested_at.toISOString() };
}
async function log(tx: Tx, gid: bigint, uid: bigint, type: "MEMBER" | "INVITATION", target: bigint, action: string) {
  await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:type,target_id:target,action},select:{id:true}});
}
async function eligible(tx:Tx, uid:bigint) {
  return !!await tx.users.findFirst({where:{id:uid,status:"ACTIVE",deleted_at:null,email_verified_at:{not:null},user_roles_user_roles_user_idTousers:{none:{roles:{is:{code:"ADMIN",is_active:true}}}}},select:{id:true}});
}
async function blocked(tx:Tx,a:bigint,b:bigint) {
  return !!await tx.user_blocks.findFirst({where:{OR:[{blocker_id:a,blocked_id:b},{blocker_id:b,blocked_id:a}]},select:{id:true}});
}
async function join(tx:Tx,gid:bigint,uid:bigint,status:"ACTIVE"|"PENDING") {
  const old=await tx.group_members.findUnique({where:{group_id_user_id:{group_id:gid,user_id:uid}},select:memberSelect});
  if(old?.status==="BANNED") deny();
  if(old?.status==="ACTIVE" || (old?.status==="PENDING" && status==="PENDING")) return memberDto(old);
  const now=new Date();
  const data={role:"MEMBER" as const,status,requested_at:now,joined_at:status==="ACTIVE"?now:null,reviewed_by:null,reviewed_at:null,updated_at:now};
  const m=await tx.group_members.upsert({where:{group_id_user_id:{group_id:gid,user_id:uid}},create:{group_id:gid,user_id:uid,...data},update:data,select:memberSelect});
  await log(tx,gid,uid,"MEMBER",m.id,status==="ACTIVE"?"JOIN_GROUP":"REQUEST_JOIN");
  if(status==="PENDING") {
    await recordGroupNotification(tx,{type:"GROUP_JOIN_REQUESTED",groupId:gid,actorId:uid,memberId:m.id});
  }
  return memberDto(m);
}
const invitationSelect={id:true,group_id:true,inviter_id:true,invitee_id:true,status:true,expires_at:true} as const;
type Invitation=Prisma.group_invitationsGetPayload<{select:typeof invitationSelect}>;
function inviteDto(i:Invitation){return {id:String(i.id),groupId:String(i.group_id),inviterId:String(i.inviter_id),inviteeId:String(i.invitee_id),status:i.status,expiresAt:i.expires_at.toISOString()};}
export const membershipService={
  join(actor:CommunityActor,gid:bigint){return run(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,gid,uid);
    // Private groups never admit nonmembers directly without a valid invitation or review.
    return join(tx,gid,uid,a.group.visibility==="PUBLIC"&&a.group.join_policy==="DIRECT"?"ACTIVE":"PENDING");
  });},
  leave(actor:CommunityActor,gid:bigint,cancel:boolean){return run(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,gid,uid);const m=a.member;
    if(!m || m.status!==(cancel?"PENDING":"ACTIVE")) return conflict();
    if(a.group.owner_id===uid || m.role==="OWNER") deny();
    await tx.group_members.update({where:{id:m.id},data:{role:"MEMBER",status:"LEFT",updated_at:new Date()},select:{id:true}});
    await tx.group_invitations.updateMany({where:{group_id:gid,invitee_id:uid,status:"PENDING"},data:{status:"CANCELLED",responded_at:new Date(),updated_at:new Date()}});
    await log(tx,gid,uid,"MEMBER",m.id,cancel?"CANCEL_JOIN":"LEAVE_GROUP");
  });},
  list(actor:CommunityActor,gid:bigint,limit:number,cursor:string|null,pending:boolean, banned=false, search:GroupMemberSearch={}){return run(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,gid,uid);if(!a.active || (pending&&!a.permissions.MEMBER_REVIEW) || (banned&&!a.permissions.MEMBER_BAN)) deny();
    if((pending||banned)&&(search.q!==undefined||search.role!==undefined)) throw new CommunityError("INVALID_REQUEST_BODY");
    const term=search.q;
    const numeric=term!==undefined&&/^[0-9]+$/.test(term);
    const nameSearch=term!==undefined&&!numeric;
    let userId:bigint|undefined;
    let identityFilter:Prisma.usersWhereInput={};
    if(numeric){
      const parsed=communityIdSchema.safeParse(term);
      if(!parsed.success)return {items:[],nextCursor:null};
      userId=BigInt(parsed.data);
    }else if(nameSearch){
      const fresh=await requireCommunityActionSession(tx,actor);
      if(requireGroupActor(fresh)!==uid)deny();
      // Do not allow name matching to reveal a private or inaccessible profile.
      if(!fresh.principal.permissions.includes(PERMISSIONS.PROFILE_READ))return {items:[],nextCursor:null};
      const literal=term.replace(/[\\%_]/g,c=>"\\"+c);
      identityFilter={
        user_roles_user_roles_user_idTousers:{none:{roles:{is:{code:"ADMIN",is_active:true}}}},
        user_profiles:{is:{display_name:{contains:literal},OR:[{profile_visibility:"PUBLIC"},{user_id:uid,profile_visibility:"PRIVATE"}]}},
      };
    }
    const rows=await tx.group_members.findMany({where:{group_id:gid,status:banned?"BANNED":pending?"PENDING":"ACTIVE",
      ...(search.role===undefined?{}:{role:search.role}),...(userId===undefined?{}:{user_id:userId}),...(cursor?{id:{lt:BigInt(cursor)}}:{}),
      users_group_members_user_idTousers:{is:{status:"ACTIVE",deleted_at:null,email_verified_at:{not:null},
        user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:uid}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:uid}},...identityFilter}}},select:memberSelect,orderBy:{id:"desc"},take:limit+1});
    const page=rows.slice(0,limit);
    const identities=await loadGroupMemberIdentities(tx,actor,uid,page.map(m=>m.user_id));
    if(nameSearch&&page.some(m=>!identities.has(m.user_id)))throw new CommunityError("CONFLICT");
    const items=page.map(m=>({...memberDto(m),identity:identities.get(m.user_id)??null}));
    return {items,nextCursor:rows.length>limit?items[items.length-1]!.id:null};
  });},
  decide(actor:CommunityActor,gid:bigint,mid:bigint,action:Action){return run(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,gid,uid);if(!(action==="APPROVE"||action==="REJECT"?a.permissions.MEMBER_REVIEW:action==="REMOVE"?a.permissions.MEMBER_REMOVE:a.permissions.MEMBER_BAN)) deny();
    const m=await tx.group_members.findFirst({where:{id:mid,group_id:gid}});if(!m)return missing();
    if(m.user_id===uid||m.user_id===a.group.owner_id||m.role!=="MEMBER") deny();
    const allowed:Record<Action,readonly string[]>={APPROVE:["PENDING"],REJECT:["PENDING"],REMOVE:["ACTIVE"],BAN:["ACTIVE","PENDING","LEFT","REJECTED"],UNBAN:["BANNED"]};
    if(!allowed[action].includes(m.status)) conflict();
    if(action==="APPROVE"&&!await eligible(tx,m.user_id)) conflict();
    const next={APPROVE:"ACTIVE",REJECT:"REJECTED",REMOVE:"LEFT",BAN:"BANNED",UNBAN:"LEFT"} as const;
    const now=new Date();
    const updated=await tx.group_members.update({where:{id:mid},data:{status:next[action],reviewed_by:uid,reviewed_at:now,updated_at:now,...(action==="APPROVE"?{joined_at:now}:{})},select:memberSelect});
    if(action==="BAN"||action==="REMOVE"||action==="REJECT")await tx.group_invitations.updateMany({where:{group_id:gid,invitee_id:m.user_id,status:"PENDING"},data:{status:"CANCELLED",responded_at:now,updated_at:now}});
    await log(tx,gid,uid,"MEMBER",mid,action+"_MEMBER");
    await recordGroupNotification(tx,{type:decisionEvent[action],groupId:gid,actorId:uid,memberId:mid});
    return memberDto(updated);
  });},
  invite(actor:CommunityActor,gid:bigint,target:bigint){return run(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,gid,uid);if(!a.permissions.MEMBER_INVITE||uid===target)deny();
    if(!await eligible(tx,target)||await blocked(tx,uid,target))return missing();
    const m=await tx.group_members.findUnique({where:{group_id_user_id:{group_id:gid,user_id:target}},select:{status:true}});
    if(m?.status==="ACTIVE"||m?.status==="BANNED") conflict();
    const old=await tx.group_invitations.findUnique({where:{group_id_invitee_id:{group_id:gid,invitee_id:target}},select:invitationSelect});
    if(old?.status==="PENDING"&&old.expires_at.getTime()>Date.now())return inviteDto(old);
    const now=new Date();
    // 7-day validity; prevent rapid repeated invitations after refusal.
    if(old?.status==="REJECTED"&&old.expires_at>now)conflict();
    const data={inviter_id:uid,status:"PENDING" as const,expires_at:new Date(now.getTime()+7*86400000),responded_at:null,updated_at:now};
    const i=await tx.group_invitations.upsert({where:{group_id_invitee_id:{group_id:gid,invitee_id:target}},create:{group_id:gid,invitee_id:target,...data},update:data,select:invitationSelect});
    await log(tx,gid,uid,"INVITATION",i.id,"INVITE_MEMBER");
    await recordGroupNotification(tx,{type:"GROUP_INVITATION_RECEIVED",groupId:gid,actorId:uid,invitationId:i.id});
    return inviteDto(i);
  });},
  inviteCandidates(actor:CommunityActor,gid:bigint,term:string,limit:number,cursor:string|null){return run(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,gid,uid);if(!a.permissions.MEMBER_INVITE)deny();
    const fresh=await requireCommunityActionSession(tx,actor);
    if(requireGroupActor(fresh)!==uid||!fresh.principal.permissions.includes(PERMISSIONS.PROFILE_READ))deny();
    const literal=term.replace(/[\\%_]/g,c=>"\\"+c),now=new Date();
    const rows=await tx.users.findMany({where:{id:{not:uid,...(cursor?{lt:BigInt(cursor)}:{})},status:"ACTIVE",deleted_at:null,email_verified_at:{not:null},
      user_roles_user_roles_user_idTousers:{none:{roles:{is:{code:"ADMIN",is_active:true}}}},
      user_profiles:{is:{profile_visibility:"PUBLIC",display_name:{contains:literal}}},
      user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:uid}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:uid}},
      group_members_group_members_user_idTousers:{none:{group_id:gid,status:{in:["ACTIVE","BANNED"]}}},
      group_invitations_group_invitations_invitee_idTousers:{none:{group_id:gid,status:{in:["PENDING","REJECTED"]},expires_at:{gt:now}}}
    },select:{id:true},orderBy:{id:"desc"},take:limit+1});
    const page=rows.slice(0,limit), identities=await loadGroupMemberIdentities(tx,actor,uid,page.map(r=>r.id));
    const items=page.map(r=>{const identity=identities.get(r.id);if(!identity)throw new CommunityError("CONFLICT");return {id:String(r.id),identity};});
    return {items,nextCursor:rows.length>limit?items[items.length-1]!.id:null};
  });},
  sentInvitations(actor:CommunityActor,gid:bigint,limit:number,cursor:string|null){return run(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,gid,uid);if(!a.permissions.MEMBER_INVITE)deny();
    const now=new Date();
    const rows=await tx.group_invitations.findMany({where:{group_id:gid,inviter_id:uid,...(cursor?{id:{lt:BigInt(cursor)}}:{}),
      users_group_invitations_invitee_idTousers:{is:{status:"ACTIVE",deleted_at:null,user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:uid}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:uid}}}}},select:invitationSelect,orderBy:{id:"desc"},take:limit+1});
    const page=rows.slice(0,limit),identities=await loadGroupMemberIdentities(tx,actor,uid,page.map(r=>r.invitee_id));
    const items=page.map(r=>({...inviteDto(r),status:r.status==="PENDING"&&r.expires_at<=now?"EXPIRED":r.status,inviteeIdentity:identities.get(r.invitee_id)??null}));
    return {items,nextCursor:rows.length>limit?items[items.length-1]!.id:null};
  });},
  notificationPreference(actor:CommunityActor,gid:bigint,level?:NotificationLevel,expected?:NotificationLevel){return run(actor,async(tx,uid)=>{
    if(!notificationPreferencesEnabled())throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    const a=await groupAccess(tx,gid,uid);if(!a.active)deny();
    const current=await readNotificationLevel(tx,gid,uid);
    if(level!==undefined){if(expected!==current)conflict();if(level!==current)await writeNotificationLevel(tx,gid,uid,level);}
    return {groupId:String(gid),userId:String(uid),level:level??current};
  });},
  invitations(actor:CommunityActor,limit:number,cursor:string|null){return run(actor,async(tx,uid)=>{
    const rows=await tx.group_invitations.findMany({where:{invitee_id:uid,status:"PENDING",expires_at:{gt:new Date()},community_groups:{is:{status:"ACTIVE",deleted_at:null}},users_group_invitations_inviter_idTousers:{is:{status:"ACTIVE",deleted_at:null,user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:uid}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:uid}}}},...(cursor?{id:{lt:BigInt(cursor)}}:{})},select:invitationSelect,orderBy:{id:"desc"},take:limit+1});
    const page=rows.slice(0,limit);
    const identities=await loadGroupMemberIdentities(tx,actor,uid,page.map(i=>i.inviter_id));
    const items=page.map(i=>({...inviteDto(i),inviterIdentity:identities.get(i.inviter_id)??null}));
    return {items,nextCursor:rows.length>limit?items[items.length-1]!.id:null};
  });},
  respond(actor:CommunityActor,iid:bigint,accept:boolean){return run(actor,async(tx,uid)=>{
    const i=await tx.group_invitations.findFirst({where:{id:iid,invitee_id:uid,status:"PENDING",expires_at:{gt:new Date()}},select:invitationSelect});if(!i)return missing();
    const a=await groupAccess(tx,i.group_id,uid);
    if(accept){const sender=await groupAccess(tx,i.group_id,i.inviter_id);if(!sender.permissions.MEMBER_INVITE||!await eligible(tx,i.inviter_id)||await blocked(tx,uid,i.inviter_id))deny();}
    const now=new Date();const updated=await tx.group_invitations.update({where:{id:iid},data:{status:accept?"ACCEPTED":"REJECTED",responded_at:now,updated_at:now},select:invitationSelect});
    if(accept)await join(tx,a.group.id,uid,"ACTIVE");
    await log(tx,i.group_id,uid,"INVITATION",iid,accept?"ACCEPT_INVITE":"REJECT_INVITE");
    await recordGroupNotification(tx,{type:accept?"GROUP_INVITATION_ACCEPTED":"GROUP_INVITATION_REJECTED",groupId:i.group_id,actorId:uid,invitationId:iid});
    return inviteDto(updated);
  });},
};
