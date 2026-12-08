import { recordGroupNotification } from "../notifications/group-notification.service.js";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { groupAccess, groupSession, requireGroupActor } from "./group.authorization.js";

type Tx = Prisma.TransactionClient;
type AssignableRole = "ADMIN" | "MODERATOR" | "MEMBER";
const fail = (code: "FORBIDDEN" | "NOT_FOUND" | "CONFLICT"): never => { throw new CommunityError(code); };
function run<T>(actor: CommunityActor, work: (tx: Tx, uid: bigint) => Promise<T>) {
  if (process.env.GROUP_MANAGEMENT_ENABLED !== "true" || !(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_ADMIN_ENABLED === "true"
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
async function ownerContext(tx: Tx, gid: bigint, uid: bigint) {
  const access = await groupAccess(tx, gid, uid);
  if (!access.owner || !access.member) return fail("FORBIDDEN");
  const owners = await tx.group_members.count({where:{group_id:gid,role:"OWNER",status:"ACTIVE"}});
  if (owners !== 1) return fail("CONFLICT");
  return {group:access.group, member:access.member};
}
async function target(tx: Tx, gid: bigint, mid: bigint, uid: bigint) {
  const m = await tx.group_members.findFirst({where:{id:mid,group_id:gid}});
  if (!m) return fail("NOT_FOUND");
  if (m.user_id === uid || m.role === "OWNER" || m.status !== "ACTIVE") return fail("CONFLICT");
  const u = await tx.users.findFirst({where:{id:m.user_id,status:"ACTIVE",deleted_at:null,email_verified_at:{not:null},user_roles_user_roles_user_idTousers:{none:{roles:{is:{code:"ADMIN",is_active:true}}}}},select:{id:true}});
  if (!u) return fail("CONFLICT");
  return m;
}
async function log(tx:Tx,gid:bigint,uid:bigint,mid:bigint,action:string,details:Prisma.InputJsonObject) {
  await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"MEMBER",target_id:mid,action,details},select:{id:true}});
}
export const groupRoleService = {
  assign(actor:CommunityActor,gid:bigint,mid:bigint,role:AssignableRole) {
    return run(actor,async(tx,uid)=>{
      await ownerContext(tx,gid,uid);
      const m=await target(tx,gid,mid,uid);
      if(m.role!==role){
        await tx.group_members.update({where:{id:mid},data:{role,updated_at:new Date()},select:{id:true}});
        await log(tx,gid,uid,mid,"CHANGE_MEMBER_ROLE",{previousRole:m.role,newRole:role});
        await recordGroupNotification(tx,{type:"GROUP_ROLE_CHANGED",groupId:gid,actorId:uid,memberId:mid});
      }
      return {id:String(mid),userId:String(m.user_id),role,status:m.status};
    });
  },
  transfer(actor:CommunityActor,gid:bigint,mid:bigint) {
    return run(actor,async(tx,uid)=>{
      const a=await ownerContext(tx,gid,uid);
      const m=await target(tx,gid,mid,uid);
      const now=new Date();
      await tx.group_members.update({where:{id:a.member.id},data:{role:"ADMIN",updated_at:now},select:{id:true}});
      await tx.group_members.update({where:{id:mid},data:{role:"OWNER",updated_at:now},select:{id:true}});
      await tx.community_groups.update({where:{id:gid},data:{owner_id:m.user_id,updated_at:now},select:{id:true}});
      await log(tx,gid,uid,mid,"TRANSFER_GROUP_OWNERSHIP",{previousOwnerId:String(uid),newOwnerId:String(m.user_id),previousOwnerRole:"ADMIN",previousTargetRole:m.role});
      const count=await tx.group_members.count({where:{group_id:gid,role:"OWNER",status:"ACTIVE"}});
      if(count!==1) return fail("CONFLICT");
      await recordGroupNotification(tx,{type:"GROUP_OWNERSHIP_TRANSFERRED",groupId:gid,actorId:uid,memberId:mid});
      return {groupId:String(gid),ownerId:String(m.user_id),previousOwnerRole:"ADMIN"};
    });
  },
};
