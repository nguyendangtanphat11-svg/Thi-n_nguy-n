import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { sameMediaAccessSnapshot } from "../media/media-access.policy.js";
import { readVerifiedCommunityBytes } from "../media/media-storage.service.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { requireGroupModerationTarget, withGroupModerationTransaction } from "./group-moderation.authorization.js";
import { groupModerationRepository } from "./group-moderation.repository.js";

type Tx = Prisma.TransactionClient;
const digest = (v: Buffer | string) => createHash("sha256").update(v).digest("hex");
const serialize = (v: unknown) => JSON.stringify(v, (_k,x:unknown)=>typeof x === "bigint" ? String(x) : x);
function unavailable(): never { throw new CommunityError("MEDIA_UNAVAILABLE"); }

// Internal snapshot only. Never serialize storage keys or candidates to HTTP.
export async function loadGroupReviewSnapshot(tx:Tx,gid:bigint,uid:bigint,pid:bigint) {
  const a=await requireGroupModerationTarget(tx,gid,uid,pid);
  if(a.post.status!=="PENDING") throw new CommunityError("CONFLICT");
  const detail=await groupModerationRepository.detail(tx,gid,uid,pid);
  const repo=createMediaReadRepository(tx);
  const items=[];
  for(const r of detail.attachments){
    const mid=BigInt(r.id);
    const link=await repo.findGroupPostLinkedCandidate(mid,pid,a.post.author_id,gid);
    if(!link || link.sortOrder!==r.sortOrder || link.media.facts.visibility!=="PRIVATE" || !["PENDING","APPROVED"].includes(link.media.facts.status) || !["image/jpeg","image/png","video/mp4"].includes(link.media.metadata.mime_type)) return unavailable();
    const log=await tx.group_moderation_logs.findFirst({where:{group_id:gid,target_type:"POST",target_id:pid,action:{in:["GROUP_MEDIA_ATTACH","GROUP_MEDIA_AUTO_APPROVE","GROUP_MEDIA_APPROVE"]},details:{path:"$.mediaId",equals:r.id}},orderBy:{id:"desc"},select:{id:true,details:true}});
    const d=log?.details;
    if(!log || !d || typeof d!=="object" || Array.isArray(d) || typeof d.mediaSha256!=="string" || !/^[0-9a-f]{64}$/.test(d.mediaSha256)) return unavailable();
    items.push({link,sha256:d.mediaSha256,logId:log.id});
  }
  if(items.filter(r=>r.link.media.metadata.mime_type==="video/mp4").length>1) return unavailable();
  return {post:a.post,detail,items};
}
export type GroupReviewSnapshot=Awaited<ReturnType<typeof loadGroupReviewSnapshot>>;
export function assertSameGroupReview(before:GroupReviewSnapshot,after:GroupReviewSnapshot):void {
  if(serialize(before.post)!==serialize(after.post) || serialize(before.detail)!==serialize(after.detail) || before.items.length!==after.items.length) throw new CommunityError("CONFLICT");
  for(const [i,b] of before.items.entries()){
    const a=after.items[i];
    if(!a || b.sha256!==a.sha256 || b.logId!==a.logId || b.link.sortOrder!==a.link.sortOrder || !sameMediaAccessSnapshot(b.link.media,a.link.media)) return unavailable();
  }
}
export function groupReviewFingerprint(s:GroupReviewSnapshot):string {
  return digest(serialize({post:s.post,detail:s.detail,items:s.items.map(i=>({id:i.link.media.facts.id,sortOrder:i.link.sortOrder,sha256:i.sha256,logId:i.logId,status:i.link.media.facts.status}))}));
}
export async function prepareGroupReview(actor:CommunityActor,gid:bigint,pid:bigint){
  const before=await withGroupModerationTransaction(actor,false,(tx,uid)=>loadGroupReviewSnapshot(tx,gid,uid,pid));
  for(const i of before.items){if(digest(await readVerifiedCommunityBytes(i.link.media))!==i.sha256)return unavailable();}
  const after=await withGroupModerationTransaction(actor,false,(tx,uid)=>loadGroupReviewSnapshot(tx,gid,uid,pid));
  assertSameGroupReview(before,after);
  return after;
}
export async function previewGroupPost(actor:CommunityActor,gid:bigint,pid:bigint){
  try {
    const s=await prepareGroupReview(actor,gid,pid);
    return {...s.detail,mediaVerified:true,canApprove:s.detail.authorActiveMember,reviewFingerprint:groupReviewFingerprint(s),attachments:s.items.map(i=>({id:String(i.link.media.facts.id),sortOrder:i.link.sortOrder,mimeType:i.link.media.metadata.mime_type,sha256:i.sha256}))};
  } catch(e){throw mapPostDatabaseError(e);}
}
export async function readGroupReviewMedia(actor:CommunityActor,gid:bigint,pid:bigint,mid:bigint,video:boolean){
  try {
    const before=await withGroupModerationTransaction(actor,false,(tx,uid)=>loadGroupReviewSnapshot(tx,gid,uid,pid));
    const item=before.items.find(i=>i.link.media.facts.id===mid);
    if(!item)throw new CommunityError("NOT_FOUND");
    const mimeType=item.link.media.metadata.mime_type;
    if(video?mimeType!=="video/mp4":!["image/jpeg","image/png"].includes(mimeType))throw new CommunityError("NOT_FOUND");
    const bytes=await readVerifiedCommunityBytes(item.link.media);
    if(digest(bytes)!==item.sha256)return unavailable();
    const after=await withGroupModerationTransaction(actor,false,(tx,uid)=>loadGroupReviewSnapshot(tx,gid,uid,pid));
    assertSameGroupReview(before,after);
    return {mimeType,bytes};
  }catch(e){throw mapPostDatabaseError(e);}
}
