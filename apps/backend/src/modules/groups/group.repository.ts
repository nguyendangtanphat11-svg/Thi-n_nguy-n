import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { groupSelect } from "./group.dto.js";
export async function validateReferences(tx: Prisma.TransactionClient, categoryId?: string, areaId?: string|null) {
  if (categoryId !== undefined && !await tx.group_categories.findFirst({where:{id:BigInt(categoryId),is_active:true},select:{id:true}})) throw new CommunityError("INVALID_REQUEST_BODY");
  if (areaId != null && !await tx.administrative_areas.findFirst({where:{id:BigInt(areaId),is_active:true},select:{id:true}})) throw new CommunityError("INVALID_REQUEST_BODY");
}
export async function logGroup(tx: Prisma.TransactionClient, groupId:bigint, actorId:bigint, action:string, targetType:"GROUP"|"RULE"="GROUP", targetId=groupId) {
  await tx.group_moderation_logs.create({data:{group_id:groupId,actor_id:actorId,action,target_type:targetType,target_id:targetId},select:{id:true}});
}
export function listGroups(tx: Prisma.TransactionClient, userId:bigint, limit:number, cursor:string|null, mine:boolean) {
  return tx.community_groups.findMany({where:{status:"ACTIVE",deleted_at:null,...(cursor ? {id:{lt:BigInt(cursor)}}:{}), ...(mine ? {group_members:{some:{user_id:userId,status:"ACTIVE"}}} : {visibility:"PUBLIC",group_members:{none:{user_id:userId,status:"BANNED"}}})},select:groupSelect,orderBy:{id:"desc"},take:limit+1});
}
