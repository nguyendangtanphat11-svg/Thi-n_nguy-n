import { insertNotification } from "../notifications/notification.repository.js";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import { PERMISSIONS } from "../../constants/permissions.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionIdentity,requireCommunityActionSession } from "../community/community-action-session.repository.js";
import { meetsCommunityFollowPrerequisites, requireCommunityViewer } from "../community/community-access.policy.js";
import { loadInteractionContext } from "../interactions/interaction-target.repository.js";
import { mapInteractionDatabaseError } from "../interactions/interaction-error.policy.js";
import { buildCommunityPageWindow,finishCommunityPage } from "../community/community-pagination.js";
import { communityPageQuerySchema,communityIdSchema } from "../community/community.validator.js";
import type { Prisma } from "../../generated/prisma/client.js";
function gate(){

  // PROD-02.6
  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_FOLLOW_WRITE_ENABLED !== "true" ||
      process.env.PROD_BLOCK_WRITE_ENABLED !== "true" ||
      process.env.PROD_COMMUNITY_READ_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }

    return;
  }if(process.env.FOLLOW_WRITE_ENABLED!=="true" || !["development","test"].includes(process.env.NODE_ENV??"")) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
async function authorize(tx:Prisma.TransactionClient,actor:Awaited<ReturnType<typeof requireCommunityActionSession>>,targetId:bigint,adding:boolean){
 const ownerId=requireCommunityActionIdentity(actor).userId;
 if(ownerId===targetId) throw new CommunityError("INVALID_REQUEST_BODY");
 const ctx=await loadInteractionContext(tx,actor,adding?[targetId]:[]);
 if(requireCommunityViewer(ctx)!==ownerId) throw new CommunityError("FORBIDDEN");
 if(adding){
  const row=await tx.user_profiles.findUnique({where:{user_id:targetId},select:{profile_visibility:true,avatar_id:true,cover_id:true,users:{select:{id:true,status:true,deleted_at:true}}}});
  if(!row || !meetsCommunityFollowPrerequisites(ctx,{account:{id:row.users.id,status:row.users.status,deletedAt:row.users.deleted_at},visibility:row.profile_visibility,avatarMediaId:row.avatar_id,coverMediaId:row.cover_id})) throw new CommunityError("NOT_FOUND");
 }
 return ownerId;
}
export async function changeFollow(actor:CommunityActor,input:unknown,adding:boolean){
 const targetId=BigInt(communityIdSchema.parse(input));gate();
 try {await getPrismaClient().$transaction(async tx=>{
  const fresh=await requireCommunityActionSession(tx,actor),owner=await authorize(tx,fresh,targetId,adding);
  const where={follower_id:owner,followed_id:targetId};
  const existing=await tx.follows.findFirst({where,select:{id:true}});
  if(adding && !existing) {
    await tx.follows.create({data:where,select:{id:true}});
    await insertNotification(tx,{userId:targetId,type:"NEW_FOLLOWER",title:"Người theo dõi mới",body:"Bạn có thêm một người theo dõi.",payload:{}});
  }
  if(!adding) await tx.follows.deleteMany({where});
  if(await tx.follows.count({where})!==(adding?1:0)) throw new CommunityError("CONFLICT");
  await authorize(tx,await requireCommunityActionSession(tx,fresh),targetId,adding);gate();
 },{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}
export async function readRelationships(actor:CommunityActor,input:unknown,kind:"followers"|"following"|"blocks"){
 const query=communityPageQuerySchema.parse(input),window=buildCommunityPageWindow(query);
 const cursor=window.beforeId===null?{}:{id:{lt:window.beforeId}};
 try {return await getPrismaClient().$transaction(async tx=>{
  const fresh=await requireCommunityActionSession(tx,actor),{userId}=requireCommunityActionIdentity(fresh);
  if(kind==="blocks"){
   if(!fresh.principal.permissions.includes(PERMISSIONS.USER_BLOCK)) throw new CommunityError("FORBIDDEN");
   const rows=await tx.user_blocks.findMany({where:{blocker_id:userId,...cursor},select:{id:true,blocked_id:true,created_at:true},orderBy:{id:"desc"},take:window.take});
   const page=finishCommunityPage(rows,query,r=>r.id);await requireCommunityActionSession(tx,fresh);
   return {items:page.items.map(r=>({userId:r.blocked_id.toString(),createdAt:r.created_at.toISOString()})),nextCursor:page.nextCursor};
  }
  if(!fresh.principal.permissions.includes(PERMISSIONS.PROFILE_READ)) throw new CommunityError("FORBIDDEN");
  const visible: Prisma.usersWhereInput={status:"ACTIVE",deleted_at:null,user_profiles:{is:{profile_visibility:"PUBLIC"}},user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:userId}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:userId}}};
  const selectUser={select:{id:true,status:true,deleted_at:true,user_profiles:{select:{display_name:true,profile_visibility:true}}}} as const;
  const where: Prisma.followsWhereInput = {...cursor,...(kind==="followers"?{followed_id:userId,users_follows_follower_idTousers:{is:visible}}:{follower_id:userId,users_follows_followed_idTousers:{is:visible}})};
  const select = {id:true,created_at:true,users_follows_follower_idTousers:selectUser,users_follows_followed_idTousers:selectUser} as const satisfies Prisma.followsSelect;
  const rows=await tx.follows.findMany({where,select,orderBy:{id:"desc"},take:window.take});
  const page=finishCommunityPage(rows,query,r=>r.id);
  const items=page.items.map(r=>{const u=kind==="followers"?r.users_follows_follower_idTousers:r.users_follows_followed_idTousers;
    if(u.status!=="ACTIVE"||u.deleted_at!==null||u.user_profiles?.profile_visibility!=="PUBLIC")throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    return {userId:u.id.toString(),displayName:u.user_profiles.display_name,avatarMediaId:null,createdAt:r.created_at.toISOString()};});
  await requireCommunityActionSession(tx,fresh);return {items,nextCursor:page.nextCursor};
 },{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}

// Only viewer-owned edge state; never reveal a reverse block or another user's list.
export async function readRelationshipState(actor:CommunityActor,input:unknown){
 const targetId=BigInt(communityIdSchema.parse(input));
 try{return await getPrismaClient().$transaction(async tx=>{
  const fresh=await requireCommunityActionSession(tx,actor),{userId}=requireCommunityActionIdentity(fresh);
  if(userId===targetId)throw new CommunityError("INVALID_REQUEST_BODY");
  if(!fresh.principal.permissions.includes(PERMISSIONS.PROFILE_READ))throw new CommunityError("FORBIDDEN");
  const following=await tx.follows.findFirst({where:{follower_id:userId,followed_id:targetId},select:{id:true}});
  const blocked=await tx.user_blocks.findFirst({where:{blocker_id:userId,blocked_id:targetId},select:{id:true}});
  await requireCommunityActionSession(tx,fresh);
  return {following:following!==null,blocked:blocked!==null};
 },{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}
