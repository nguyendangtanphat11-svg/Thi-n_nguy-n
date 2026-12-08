import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { requireGroupPostAccess } from "./group-post.authorization.js";
import { requireGroupModerator, withGroupModerationTransaction } from "./group-moderation.authorization.js";
import { requireVisibleGroupComment } from "./group-post-social.service.js";
import { groupReportsAvailable } from "./group-admin-capabilities.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { reportTransition } from "./group-report.policy.js";
type Tx=Prisma.TransactionClient;
const statuses=["PENDING","IN_REVIEW","RESOLVED","DISMISSED"] as const;
type Status=typeof statuses[number];
const reason=z.string().trim().min(1).max(1000).refine(v=>!v.includes("\0")&&!/[\uD800-\uDFFF]/u.test(v));
export const reportInput=z.strictObject({reason});
export const reportDecision=z.strictObject({expectedStatus:z.enum(statuses),action:z.enum(["IN_REVIEW","RESOLVED","DISMISSED"]),note:reason,confirm:z.literal(true)});
const querySchema=communityPageQuerySchema.extend({status:z.enum(statuses).optional()});
type Row={id:bigint;group_id:bigint;reporter_id:bigint|null;target_type:"POST"|"COMMENT";target_id:bigint;post_id:bigint|null;comment_id:bigint|null;reason:string;status:Status;resolution_note:string|null;created_at:Date;resolved_at:Date|null};
function enabled(){if(!groupReportsAvailable())throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
function dto(r:Row){return {id:String(r.id),groupId:String(r.group_id),targetType:r.target_type,targetId:String(r.target_id),postId:r.post_id?.toString()??null,reason:r.reason,status:r.status,note:r.resolution_note,createdAt:r.created_at.toISOString(),resolvedAt:r.resolved_at?.toISOString()??null};}
// Exclude reports made by this reviewer, or concerning their own existing content.
// No reporter identity or original content is exposed in DTOs.
async function reviewRows(tx:Tx,gid:bigint,uid:bigint,status:Status|null,before:bigint|null,take:number,exact:bigint|null=null){
 return tx.$queryRaw<Row[]>`SELECT r.id,r.group_id,r.reporter_id,r.target_type,r.target_id,r.post_id,r.comment_id,r.reason,r.status,r.resolution_note,r.created_at,r.resolved_at
 FROM group_content_reports r WHERE r.group_id=${gid} AND (r.reporter_id IS NULL OR r.reporter_id<>${uid})
 AND NOT EXISTS (SELECT 1 FROM posts p WHERE r.target_type='POST' AND p.id=r.target_id AND p.author_id=${uid})
 AND NOT EXISTS (SELECT 1 FROM comments c WHERE r.target_type='COMMENT' AND c.id=r.target_id AND c.author_id=${uid})
 AND (${status} IS NULL OR r.status=${status}) AND (${before} IS NULL OR r.id<${before}) AND (${exact} IS NULL OR r.id=${exact}) ORDER BY r.id DESC LIMIT ${take}`;
}
export async function countReviewableReports(tx:Tx,gid:bigint,uid:bigint){
 const rows=await tx.$queryRaw<{total:bigint}[]>`SELECT COUNT(*) AS total FROM group_content_reports r WHERE r.group_id=${gid} AND r.status IN ('PENDING','IN_REVIEW') AND (r.reporter_id IS NULL OR r.reporter_id<>${uid}) AND NOT EXISTS (SELECT 1 FROM posts p WHERE r.target_type='POST' AND p.id=r.target_id AND p.author_id=${uid}) AND NOT EXISTS (SELECT 1 FROM comments c WHERE r.target_type='COMMENT' AND c.id=r.target_id AND c.author_id=${uid})`;
 const count=Number(rows[0]?.total??0n);if(!Number.isSafeInteger(count)||count<0)throw new CommunityError("CONFLICT");return count;
}
async function run<T>(actor:CommunityActor,write:boolean,work:(tx:Tx,uid:bigint)=>Promise<T>){try{enabled();return await withGroupModerationTransaction(actor,write,async(tx,uid)=>{const result=await work(tx,uid);enabled();return result;});}catch(e){throw mapPostDatabaseError(e);}}
export const groupReportService={
 create(actor:CommunityActor,gid:bigint,pid:bigint,cid:bigint|null,input:unknown){return run(actor,true,async(tx,uid)=>{
  const b=reportInput.parse(input),a=await requireGroupPostAccess(tx,gid,uid,"INTERACT",pid);
  if(!a.active||!a.post||!a.settings.allowContentReports)throw new CommunityError("FORBIDDEN");
  const comment=cid===null?null:await requireVisibleGroupComment(tx,pid,cid,uid);
  if((comment?.author_id??a.post.author_id)===uid)throw new CommunityError("FORBIDDEN");
  const type=cid===null?"POST":"COMMENT",target=cid??pid;
  const existing=await tx.$queryRaw<{id:bigint}[]>`SELECT id FROM group_content_reports WHERE group_id=${gid} AND reporter_id=${uid} AND target_type=${type} AND target_id=${target} AND status IN ('PENDING','IN_REVIEW') LIMIT 1`;
  if(existing.length)throw new CommunityError("CONFLICT");
  const changed=await tx.$executeRaw`INSERT INTO group_content_reports (group_id,reporter_id,target_type,target_id,post_id,comment_id,reason) VALUES (${gid},${uid},${type},${target},${pid},${cid},${b.reason})`;
  if(changed!==1)throw new CommunityError("CONFLICT");
  return {status:"PENDING" as const};
 });},
 list(actor:CommunityActor,gid:bigint,input:unknown){return run(actor,false,async(tx,uid)=>{
  await requireGroupModerator(tx,gid,uid,"REPORT_REVIEW");const q=querySchema.parse(input),w=buildCommunityPageWindow(q);
  const page=finishCommunityPage(await reviewRows(tx,gid,uid,q.status??null,w.beforeId,w.take),q,r=>r.id);
  return {items:page.items.map(dto),nextCursor:page.nextCursor};
 });},
 decide(actor:CommunityActor,gid:bigint,rid:bigint,input:unknown){return run(actor,true,async(tx,uid)=>{
  await requireGroupModerator(tx,gid,uid,"REPORT_REVIEW");const b=reportDecision.parse(input);
  const r=(await reviewRows(tx,gid,uid,null,null,1,rid))[0];if(!r)throw new CommunityError("NOT_FOUND");
  if(r.status!==b.expectedStatus||!reportTransition(r.status,b.action))throw new CommunityError("CONFLICT");
  const terminal=b.action!=="IN_REVIEW",now=terminal?new Date():null;
  const changed=await tx.$executeRaw`UPDATE group_content_reports SET status=${b.action},resolution_note=${b.note},resolved_by=${terminal?uid:null},resolved_at=${now},updated_at=CURRENT_TIMESTAMP WHERE id=${rid} AND group_id=${gid} AND status=${r.status}`;
  if(changed!==1)throw new CommunityError("CONFLICT");
  await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:r.target_type,target_id:r.target_id,action:"GROUP_REPORT_"+b.action,details:{reportId:String(rid),previousStatus:r.status,newStatus:b.action}},select:{id:true}});
  return {id:String(rid),status:b.action};
 });}
};
