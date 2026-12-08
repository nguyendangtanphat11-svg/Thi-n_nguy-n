import { createHash } from "node:crypto";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { groupAccess, groupSession, requireGroupActor } from "./group.authorization.js";
import { configurableRoles, groupPermissionCodes, isEditable, isImplemented, roleDefault, effectivePermission, type PermissionRow } from "./group-permissions.policy.js";
import { groupCustomPermissionsEnabled, readGroupPermissionRows, writeGroupPermissionRow } from "./group-permissions.repository.js";
function enabled(){if(!groupCustomPermissionsEnabled()||process.env.GROUP_MANAGEMENT_ENABLED!=="true"||!(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_ADMIN_ENABLED === "true"
      )
    ))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
async function ownerContext(tx:Prisma.TransactionClient,gid:bigint,uid:bigint){
  const a=await groupAccess(tx,gid,uid);
  if(!a.owner)throw new CommunityError("FORBIDDEN");
  if(await tx.group_members.count({where:{group_id:gid,role:"OWNER",status:"ACTIVE"}})!==1)throw new CommunityError("CONFLICT");
}
function run<T>(actor:CommunityActor,gid:bigint,work:(tx:Prisma.TransactionClient,uid:bigint)=>Promise<T>){
  enabled();requireGroupActor(actor);
  return getPrismaClient().$transaction(async tx=>{const uid=await groupSession(tx,actor);await ownerContext(tx,gid,uid);const result=await work(tx,uid);enabled();await groupSession(tx,actor);await ownerContext(tx,gid,uid);return result;},{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});
}
function snapshot(gid:bigint,rows:PermissionRow[]){
 const cells=configurableRoles.flatMap(role=>groupPermissionCodes.map(permission=>{
  const decision=rows.find(r=>r.role===role&&r.permission===permission)?.decision??"INHERIT";
  return {role,permission,decision,implemented:isImplemented(permission),editable:isEditable(role,permission),defaultAllowed:roleDefault(role,permission),effectiveAllowed:effectivePermission(role,permission,decision)};
 }));
 const revision=createHash("sha256").update(JSON.stringify([String(gid),cells])).digest("hex");
 return {groupId:String(gid),revision,cells};
}
export const groupPermissionsService={
 read(actor:CommunityActor,gid:bigint){return run(actor,gid,async tx=>snapshot(gid,await readGroupPermissionRows(tx,gid)));},
 update(actor:CommunityActor,gid:bigint,revision:string,changes:PermissionRow[]){return run(actor,gid,async(tx,uid)=>{
  const before=snapshot(gid,await readGroupPermissionRows(tx,gid));
  if(before.revision!==revision)throw new CommunityError("CONFLICT");
  const keys=new Set<string>();const changed:PermissionRow[]=[];
  for(const row of changes){const key=row.role+":"+row.permission;if(keys.has(key)||!isEditable(row.role,row.permission))throw new CommunityError("INVALID_REQUEST_BODY");keys.add(key);if(before.cells.find(c=>c.role===row.role&&c.permission===row.permission)?.decision!==row.decision)changed.push(row);}
  for(const row of changed)await writeGroupPermissionRow(tx,gid,uid,row);
  if(changed.length)await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"GROUP",target_id:gid,action:"UPDATE_GROUP_ROLE_PERMISSIONS",details:{changes:changed.map(r=>({role:r.role,permission:r.permission,previous:before.cells.find(c=>c.role===r.role&&c.permission===r.permission)!.decision,next:r.decision}))}},select:{id:true}});
  return snapshot(gid,await readGroupPermissionRows(tx,gid));
 });}
};
