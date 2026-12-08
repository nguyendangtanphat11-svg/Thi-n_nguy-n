import {z} from "zod";
import {mapPostDatabaseError} from "../posts/post-error.policy.js";
import type {Prisma} from "../../generated/prisma/client.js";
import type {CommunityActor} from "../community/community.types.js";
import {getPrismaClient} from "../../config/prisma.js";
import {CommunityError} from "../../errors/community.error.js";
import {groupAccess,groupSession,requireGroupActor} from "./group.authorization.js";
import {restrictionTypes,durations,restrictionsEnabled,canRestrictTarget,type RestrictionType} from "./group-restrictions.policy.js";
import {communityIdSchema} from "../community/community.validator.js";
type Tx=Prisma.TransactionClient;
const reason=z.string().trim().min(1).max(1000).refine(v=>!v.includes("\0")&&!/[\uD800-\uDFFF]/u.test(v));
const createBody=z.strictObject({type:z.enum(restrictionTypes),hours:z.number().int().refine(n=>durations.some(h=>h===n)),reason});
const revokeBody=z.strictObject({reason});
const pageBody=z.strictObject({cursor:communityIdSchema.optional()});
function enabled(){if(!restrictionsEnabled()||process.env.GROUP_MANAGEMENT_ENABLED!=="true"||!(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_ADMIN_ENABLED === "true"
      )
    ))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
async function context(tx:Tx,gid:bigint,mid:bigint,uid:bigint,writing:boolean){
 const a=await groupAccess(tx,gid,uid);
 if(!a.permissions.MEMBER_RESTRICT)throw new CommunityError("FORBIDDEN");
 const m=await tx.group_members.findFirst({where:{id:mid,group_id:gid},select:{user_id:true,role:true,status:true}});
 if(!m)throw new CommunityError("NOT_FOUND");
 if(!canRestrictTarget(uid,a.group.owner_id,m.user_id,m.role))throw new CommunityError("FORBIDDEN");
 if(writing&&m.status!=="ACTIVE")throw new CommunityError("CONFLICT");
 return m.user_id;
}
async function run<T>(actor:CommunityActor,gid:bigint,mid:bigint,writing:boolean,work:(tx:Tx,uid:bigint,target:bigint)=>Promise<T>){
 try{enabled();requireGroupActor(actor);
 return await getPrismaClient().$transaction(async tx=>{const uid=await groupSession(tx,actor);const target=await context(tx,gid,mid,uid,writing);const result=await work(tx,uid,target);enabled();if(await groupSession(tx,actor)!==uid||await context(tx,gid,mid,uid,writing)!==target)throw new CommunityError("CONFLICT");return result;},{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}catch(e){throw mapPostDatabaseError(e);}
}
type Row={id:bigint;restriction_type:RestrictionType;reason:string;starts_at:Date;expires_at:Date;revoked_at:Date|null;revoke_reason:string|null;active:bigint|number|boolean};
function dto(r:Row){return {id:String(r.id),type:r.restriction_type,reason:r.reason,startsAt:r.starts_at.toISOString(),expiresAt:r.expires_at.toISOString(),revokedAt:r.revoked_at?.toISOString()??null,revokeReason:r.revoke_reason,active:r.active===true||r.active===1||r.active===1n};}
export const groupRestrictionsService={
 list(actor:CommunityActor,gid:bigint,mid:bigint,query:unknown){const {cursor}=pageBody.parse(query);const before=cursor?BigInt(cursor):null;return run(actor,gid,mid,false,async(tx,_uid,target)=>{
 const rows=await tx.$queryRaw<Row[]>`SELECT id,restriction_type,reason,starts_at,expires_at,revoked_at,revoke_reason,(revoked_at IS NULL AND starts_at<=CURRENT_TIMESTAMP AND expires_at>CURRENT_TIMESTAMP) AS active FROM group_member_restrictions WHERE group_id=${gid} AND user_id=${target} AND (${before} IS NULL OR id<${before}) ORDER BY id DESC LIMIT 21`;
 const items=rows.slice(0,20).map(dto);return {groupId:String(gid),memberId:String(mid),items,nextCursor:rows.length>20?items[19]?.id??null:null};
 });},
 create(actor:CommunityActor,gid:bigint,mid:bigint,input:unknown){const b=createBody.parse(input);return run(actor,gid,mid,true,async(tx,uid,target)=>{
 const existing=await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM group_member_restrictions WHERE group_id=${gid} AND user_id=${target} AND restriction_type=${b.type} AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP LIMIT 1`;
 if(existing.length)throw new CommunityError("CONFLICT");
 const n=await tx.$executeRaw`INSERT INTO group_member_restrictions (group_id,user_id,restriction_type,reason,imposed_by,starts_at,expires_at) VALUES (${gid},${target},${b.type},${b.reason},${uid},CURRENT_TIMESTAMP,TIMESTAMPADD(HOUR,${b.hours},CURRENT_TIMESTAMP))`;
 if(n!==1)throw new CommunityError("CONFLICT");
 await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"MEMBER",target_id:mid,action:"RESTRICT_GROUP_MEMBER",reason:b.reason,details:{type:b.type,hours:b.hours}},select:{id:true}});
 return {groupId:String(gid),memberId:String(mid)};
 });},
 revoke(actor:CommunityActor,gid:bigint,mid:bigint,rid:bigint,input:unknown){const b=revokeBody.parse(input);return run(actor,gid,mid,false,async(tx,uid,target)=>{
 const n=await tx.$executeRaw`UPDATE group_member_restrictions SET revoked_at=CURRENT_TIMESTAMP,revoked_by=${uid},revoke_reason=${b.reason},updated_at=CURRENT_TIMESTAMP WHERE id=${rid} AND group_id=${gid} AND user_id=${target} AND revoked_at IS NULL AND starts_at<=CURRENT_TIMESTAMP AND expires_at>CURRENT_TIMESTAMP`;
 if(n!==1)throw new CommunityError("CONFLICT");
 await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"MEMBER",target_id:mid,action:"REVOKE_GROUP_MEMBER_RESTRICTION",reason:b.reason,details:{restrictionId:String(rid)}},select:{id:true}});
 return {groupId:String(gid),memberId:String(mid)};
 });}
};
