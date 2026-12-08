import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { groupAccess, groupSession, requireGroupActor } from "./group.authorization.js";
import { groupAdminCapabilities, groupModerationAvailable } from "./group-admin-capabilities.js";
import { countReviewableReports } from "./group-report.service.js";
import { countGroupMembers } from "./group-statistics.repository.js";
function enabled(){if(process.env.GROUP_MANAGEMENT_ENABLED!=="true"||!(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_ADMIN_ENABLED === "true"
      )
    ))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
function safeCount(value:bigint){const n=Number(value);if(!Number.isSafeInteger(n)||n<0)throw new CommunityError("CONFLICT");return n;}
type Daily={day:string;total:bigint};
export const groupAdminDashboardService={
 read(actor:CommunityActor,gid:bigint){enabled();requireGroupActor(actor);return getPrismaClient().$transaction(async tx=>{
  const uid=await groupSession(tx,actor),a=await groupAccess(tx,gid,uid);
  const caps=groupAdminCapabilities(a,groupModerationAvailable());if(!caps.overview)throw new CommunityError("FORBIDDEN");
  const accounts={status:"ACTIVE" as const,deleted_at:null,email_verified_at:{not:null}};
  const members=(await countGroupMembers(tx,[gid])).get(gid)??0;
  const pendingMembers=caps.review?await tx.group_members.count({where:{group_id:gid,status:"PENDING",users_group_members_user_idTousers:{is:{...accounts,user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:uid}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:uid}}}}}}):null;
  const pendingPosts=caps.posts?await tx.posts.count({where:{group_id:gid,organization_id:null,deleted_at:null,status:"PENDING",author_id:{not:uid},users:{is:accounts}}}):null;
  const pendingReports=caps.reports?await countReviewableReports(tx,gid,uid):null;
  const now=new Date(),today=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()),start=new Date(today-6*86400000),end=new Date(today+86400000);
  const activityEnabled=process.env.GROUP_POST_ENABLED==="true";
  let activity:null|{day:string;posts:number;comments:number}[]=null;
  if(activityEnabled){
   const posts=await tx.$queryRaw<Daily[]>`SELECT DATE_FORMAT(created_at,'%Y-%m-%d') AS day, COUNT(*) AS total FROM posts WHERE group_id=${gid} AND organization_id IS NULL AND deleted_at IS NULL AND status='APPROVED' AND created_at>=${start} AND created_at<${end} GROUP BY DATE_FORMAT(created_at,'%Y-%m-%d')`;
   const comments=await tx.$queryRaw<Daily[]>`SELECT DATE_FORMAT(c.created_at,'%Y-%m-%d') AS day, COUNT(*) AS total FROM comments c JOIN posts p ON p.id=c.post_id WHERE p.group_id=${gid} AND p.organization_id IS NULL AND p.deleted_at IS NULL AND p.status='APPROVED' AND c.deleted_at IS NULL AND c.status='APPROVED' AND c.created_at>=${start} AND c.created_at<${end} GROUP BY DATE_FORMAT(c.created_at,'%Y-%m-%d')`;
   activity=Array.from({length:7},(_,i)=>{const day=new Date(start.getTime()+i*86400000).toISOString().slice(0,10);return {day,posts:safeCount(posts.find(r=>r.day===day)?.total??0n),comments:safeCount(comments.find(r=>r.day===day)?.total??0n)};});
  }
  enabled();await groupSession(tx,actor);
  const final=groupAdminCapabilities(await groupAccess(tx,gid,uid),groupModerationAvailable());if(JSON.stringify(final)!==JSON.stringify(caps))throw new CommunityError("FORBIDDEN");
  if(activityEnabled!==(process.env.GROUP_POST_ENABLED==="true"))throw new CommunityError("CONFLICT");
  return {groupId:String(gid),generatedAt:now.toISOString(),members,pendingMembers,pendingPosts,pendingReports,activity};
 },{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}
};
