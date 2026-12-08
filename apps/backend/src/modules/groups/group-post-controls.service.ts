import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";
import { groupAccess,requireGroupPermission } from "./group.authorization.js";
import { requireGroupPostAccess,withGroupPostTransaction } from "./group-post.authorization.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { controlsEnabled,controlKeys,controlPermission } from "./group-post-controls.policy.js";
import { readPostControls,writePostControl } from "./group-post-controls.repository.js";
import { groupPostRepository as repo } from "./group-post.repository.js";
import { toGroupPostDto } from "./group-post.dto.js";
import { loadGroupMemberIdentities } from "./group-member-identity.service.js";
export const controlPatch=z.strictObject({key:z.enum(controlKeys),value:z.boolean(),expected:z.boolean()});
type Tx=Prisma.TransactionClient;
function enabled(){if(!controlsEnabled())throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");}
export async function projectPostControls(tx:Tx,gid:bigint,pid:bigint,a:Awaited<ReturnType<typeof groupAccess>>){
 if(!controlsEnabled())return undefined;
 const state=await readPostControls(tx,gid,pid);
 const writable=process.env.POST_WRITE_ENABLED==="true";
 return {...state,canPin:writable&&a.permissions.POST_PIN,canFeature:writable&&a.permissions.POST_FEATURE,canLock:writable&&a.permissions.POST_LOCK_COMMENTS};
}
async function run<T>(actor:CommunityActor,work:(tx:Tx,uid:bigint)=>Promise<T>){try{enabled();return await withGroupPostTransaction(actor,async(tx,uid)=>{const result=await work(tx,uid);enabled();return result;});}catch(e){throw mapPostDatabaseError(e);}}
export const groupPostControlsService={
 update(actor:CommunityActor,gid:bigint,pid:bigint,input:unknown){return run(actor,async(tx,uid)=>{
  requirePostWriteEnabled();const b=controlPatch.parse(input);const a=await requireGroupPostAccess(tx,gid,uid,"INTERACT",pid);requireGroupPermission(a,controlPermission[b.key]);
  const old=await readPostControls(tx,gid,pid);if(old[b.key]!==b.expected)throw new CommunityError("CONFLICT");
  if(old[b.key]!==b.value){await writePostControl(tx,gid,pid,uid,b.key,b.value);await repo.writeLog(tx,gid,uid,pid,(b.key==="pinned"?(b.value?"PIN_GROUP_POST":"UNPIN_GROUP_POST"):b.key==="featured"?(b.value?"FEATURE_GROUP_POST":"UNFEATURE_GROUP_POST"):(b.value?"LOCK_GROUP_POST_COMMENTS":"UNLOCK_GROUP_POST_COMMENTS")),{key:b.key,previous:old[b.key],next:b.value});}
  requirePostWriteEnabled();return {groupId:String(gid),postId:String(pid),controls:await projectPostControls(tx,gid,pid,a)};
 });},
 list(actor:CommunityActor,gid:bigint){return run(actor,async(tx,uid)=>{
  const a=await groupAccess(tx,gid,uid);if(!a.active&&a.group.visibility!=="PUBLIC")throw new CommunityError("NOT_FOUND");
  // Select only visible approved group content, with the same block/account checks as the feed.
  const pinned=await tx.$queryRaw<{post_id:bigint}[]>`SELECT c.post_id FROM group_post_controls c JOIN posts p ON p.id=c.post_id AND p.group_id=c.group_id JOIN users u ON u.id=p.author_id WHERE c.group_id=${gid} AND c.pinned_at IS NOT NULL AND p.organization_id IS NULL AND p.deleted_at IS NULL AND p.status='APPROVED' AND u.status='ACTIVE' AND u.deleted_at IS NULL AND u.email_verified_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${uid} AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=${uid})) ORDER BY c.pinned_at DESC,c.post_id DESC LIMIT 5`;
  const featured=await tx.$queryRaw<{post_id:bigint}[]>`SELECT c.post_id FROM group_post_controls c JOIN posts p ON p.id=c.post_id AND p.group_id=c.group_id JOIN users u ON u.id=p.author_id WHERE c.group_id=${gid} AND c.featured_at IS NOT NULL AND p.organization_id IS NULL AND p.deleted_at IS NULL AND p.status='APPROVED' AND u.status='ACTIVE' AND u.deleted_at IS NULL AND u.email_verified_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${uid} AND b.blocked_id=p.author_id) OR (b.blocker_id=p.author_id AND b.blocked_id=${uid})) ORDER BY c.featured_at DESC,c.post_id DESC LIMIT 10`;
  const ids=[...new Set([...pinned,...featured].map(x=>x.post_id))];
  const rows=await Promise.all(ids.map(pid=>repo.findPost(tx,gid,uid,pid)));
  const identities=await loadGroupMemberIdentities(tx,actor,uid,rows.map(row=>row.author_id));
  const items=await Promise.all(rows.map(async row=>({...toGroupPostDto(row,{userId:uid,active:a.active}),authorIdentity:identities.get(row.author_id)??null,controls:await projectPostControls(tx,gid,row.id,a)})));
  return {groupId:String(gid),pinnedIds:pinned.map(x=>String(x.post_id)),featuredIds:featured.map(x=>String(x.post_id)),items};
 });}
};
