import { recordGroupNotification } from "../notifications/group-notification.service.js";
import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { sameMediaAccessSnapshot } from "../media/media-access.policy.js";
import type { MediaRepositoryCandidate } from "../media/media-repository.types.js";
import { readVerifiedCommunityBytes } from "../media/media-storage.service.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";
import { assertPostMediaIds } from "../posts/post-media.repository.js";
import { requireGroupPostAccess, withGroupPostTransaction, resolveGroupPostStatus } from "./group-post.authorization.js";

type Tx = Prisma.TransactionClient;
type Prepared = Readonly<{candidate: MediaRepositoryCandidate; sha256: string}>;
function unavailable(): never { throw new CommunityError("MEDIA_UNAVAILABLE"); }
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

// DB preflight and storage verification are separate; no disk I/O in write tx.
export async function prepareGroupPostMedia(actor: CommunityActor, gid: bigint, ids: readonly bigint[]): Promise<readonly Prepared[]> {
  assertPostMediaIds(ids);
  if (ids.length === 0) return [];
  requirePostWriteEnabled(); requireMediaUploadEnabled();
  const candidates = await withGroupPostTransaction(actor, async (tx, uid) => {
    await requireGroupPostAccess(tx, gid, uid, "CREATE");
    const media = createMediaReadRepository(tx);
    const result: MediaRepositoryCandidate[] = [];
    for (const id of ids) {
      const c = await media.findOwnedUnattachedCandidate(id, uid, "POST");
      if (!c || c.facts.visibility !== "PRIVATE" || c.facts.status !== "PENDING") return unavailable();
      result.push(c);
    }
    if (result.filter(c=>c.metadata.mime_type === "video/mp4").length > 1) throw new CommunityError("PAYLOAD_TOO_LARGE");
    return result;
  });
  const prepared: Prepared[] = [];
  for (const candidate of candidates) prepared.push({candidate, sha256: hash(await readVerifiedCommunityBytes(candidate))});
  return prepared;
}

// Only called immediately after creation, within the same Serializable tx.
export async function attachNewGroupPostMedia(tx: Tx, gid: bigint, uid: bigint, pid: bigint, ids: readonly bigint[], prepared: readonly Prepared[]) {
  assertPostMediaIds(ids);
  if (ids.length !== prepared.length) return unavailable();
  if (!ids.length) return;
  requirePostWriteEnabled(); requireMediaUploadEnabled();
  const a = await requireGroupPostAccess(tx, gid, uid, "UPDATE", pid);
  if (!a.post || a.post.author_id !== uid || !["PENDING","APPROVED"].includes(a.post.status)) return unavailable();
  if (await tx.post_media.count({where:{post_id:pid}}) !== 0) return unavailable();
  const media = createMediaReadRepository(tx);
  for (const [i,id] of ids.entries()) {
    const before = prepared[i];
    const fresh = await media.findOwnedUnattachedCandidate(id, uid, "POST");
    if (!before || !fresh || before.candidate.facts.id !== id || !sameMediaAccessSnapshot(before.candidate,fresh)) return unavailable();
    await tx.post_media.create({data:{post_id:pid,media_id:id,sort_order:i},select:{id:true}});
    if (a.post.status === "APPROVED") {
      const changed = await tx.media_files.updateMany({where:{id,uploaded_by:uid,status:"PENDING",visibility:"PRIVATE",deleted_at:null,storage_key:fresh.storage.key},data:{status:"APPROVED"}});
      if(changed.count !== 1) return unavailable();
    }
    const linked = await media.findGroupPostLinkedCandidate(id,pid,uid,gid);
    if (!linked || linked.sortOrder !== i || linked.media.facts.status !== a.post.status || linked.media.facts.visibility !== "PRIVATE") return unavailable();
    await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"POST",target_id:pid,action:a.post.status === "APPROVED" ? "GROUP_MEDIA_AUTO_APPROVE" : "GROUP_MEDIA_ATTACH",details:{mediaId:String(id),mediaSha256:before.sha256}},select:{id:true}});
  }
}

// Approval evidence is scoped to the exact group, post and attachment.
async function approvedHash(tx: Tx,gid:bigint,pid:bigint,mid:bigint):Promise<string|null> {
  const record=await tx.group_moderation_logs.findFirst({where:{group_id:gid,target_type:"POST",target_id:pid,
    action:{in:["GROUP_MEDIA_AUTO_APPROVE","GROUP_MEDIA_APPROVE"]},details:{path:"$.mediaId",equals:String(mid)}},
    orderBy:{id:"desc"},select:{details:true}});
  const d=record?.details;
  return d && typeof d==="object" && !Array.isArray(d) && typeof d.mediaSha256==="string" && /^[0-9a-f]{64}$/.test(d.mediaSha256) ? d.mediaSha256 : null;
}
export interface GroupMediaDto { id:string; mimeType:string; sortOrder:number; }
export async function listGroupPostMedia(tx:Tx,gid:bigint,pid:bigint,uid:bigint):Promise<GroupMediaDto[]> {
  const a=await requireGroupPostAccess(tx,gid,uid,"READ",pid);
  if(!a.post || a.post.status!=="APPROVED") return [];
  const rows=await tx.post_media.findMany({where:{post_id:pid},select:{media_id:true,sort_order:true},orderBy:[{sort_order:"asc"},{id:"asc"}],take:11});
  if(rows.length>10 || rows.some((r,i)=>r.sort_order!==i)) return unavailable();
  const repo=createMediaReadRepository(tx); const items:GroupMediaDto[]=[];
  for(const r of rows){
    const link=await repo.findGroupPostLinkedCandidate(r.media_id,pid,a.post.author_id,gid);
    if(!link || link.sortOrder!==r.sort_order || link.media.facts.status!=="APPROVED" || link.media.facts.visibility!=="PRIVATE" || !await approvedHash(tx,gid,pid,r.media_id)) continue;
    const mime=link.media.metadata.mime_type;
    if(!["image/png","image/jpeg","video/mp4"].includes(mime))continue;
    items.push({id:String(r.media_id),mimeType:mime,sortOrder:r.sort_order});
  }
  return items;
}
// Only approved group content can be delivered. No generic media URL.
async function loadApproved(actor: CommunityActor,gid:bigint,pid:bigint,mid:bigint) {
  return withGroupPostTransaction(actor,async(tx,uid)=>{
    const a=await requireGroupPostAccess(tx,gid,uid,"READ",pid);
    if (!a.post || a.post.status !== "APPROVED") throw new CommunityError("NOT_FOUND");
    const linked=await createMediaReadRepository(tx).findGroupPostLinkedCandidate(mid,pid,a.post.author_id,gid);
    if(!linked || linked.media.facts.status!=="APPROVED" || linked.media.facts.visibility!=="PRIVATE") throw new CommunityError("NOT_FOUND");
    const sha256=await approvedHash(tx,gid,pid,mid);
    if(!sha256) return unavailable();
    return { ...linked, sha256 };
  });
}
export async function readGroupPostMedia(actor:CommunityActor,gid:bigint,pid:bigint,mid:bigint,video:boolean) {
  const before=await loadApproved(actor,gid,pid,mid);
  const mime=before.media.metadata.mime_type;
  if(video ? mime!=="video/mp4" : !["image/png","image/jpeg"].includes(mime)) throw new CommunityError("NOT_FOUND");
  const bytes=await readVerifiedCommunityBytes(before.media);
  const after=await loadApproved(actor,gid,pid,mid);
  if(before.sha256!==after.sha256 || hash(bytes)!==after.sha256 || before.sortOrder!==after.sortOrder || !sameMediaAccessSnapshot(before.media,after.media)) return unavailable();
  return {mimeType:after.media.metadata.mime_type,bytes};
}

// Editing uses the same scoped repository and storage verification as creation.
import { parseUpdatePost } from "../posts/post.validator.js";
import { requireActivePostCategory } from "../posts/post-category.repository.js";
import type { GroupPostRow } from "./group-post.repository.js";
const revision = (value: unknown) => JSON.stringify(value, (_k,v:unknown)=>typeof v === "bigint" ? String(v) : v);
const editSelect = {id:true,group_id:true,author_id:true,category_id:true,title:true,content:true,area_id:true,status:true,created_at:true,updated_at:true} as const;
async function editLinks(tx:Tx,pid:bigint){
 const rows=await tx.post_media.findMany({where:{post_id:pid},select:{media_id:true,sort_order:true},orderBy:[{sort_order:"asc"},{id:"asc"}],take:11});
 assertPostMediaIds(rows.map(r=>r.media_id));
 if(rows.some((r,i)=>r.sort_order!==i)) return unavailable();
 return rows;
}
async function editCandidate(tx:Tx,gid:bigint,pid:bigint,uid:bigint,mid:bigint,retained:boolean){
 const repo=createMediaReadRepository(tx);
 const c=retained?(await repo.findGroupPostLinkedCandidate(mid,pid,uid,gid))?.media:await repo.findOwnedUnattachedCandidate(mid,uid,"POST");
 if(!c || c.facts.visibility!=="PRIVATE" || !(c.facts.status==="PENDING" || (retained && c.facts.status==="APPROVED")) || !["image/png","image/jpeg","video/mp4"].includes(c.metadata.mime_type)) return unavailable();
 return c;
}
export async function editGroupPost(actor:CommunityActor,gid:bigint,pid:bigint,input:unknown):Promise<{post:GroupPostRow;media:GroupMediaDto[]}>{
 requirePostWriteEnabled();
 const patch=parseUpdatePost(input);
 const initial=await withGroupPostTransaction(actor,async(tx,uid)=>{
  const a=await requireGroupPostAccess(tx,gid,uid,"UPDATE",pid);
  if(!a.post) throw new CommunityError("NOT_FOUND");
  const links=await editLinks(tx,pid);
  if(patch.mediaIds!==undefined || links.length) requireMediaUploadEnabled();
  const ids=patch.mediaIds??links.map(r=>r.media_id);assertPostMediaIds(ids);
  const candidates=[];
  for(const id of ids){const retained=links.some(r=>r.media_id===id);const candidate=await editCandidate(tx,gid,pid,uid,id,retained);
   const approved=candidate.facts.status==="APPROVED"?await approvedHash(tx,gid,pid,id):null;
   if(candidate.facts.status==="APPROVED"&&!approved)return unavailable();
   candidates.push({candidate,approved});}
  if(candidates.filter(c=>c.candidate.metadata.mime_type==="video/mp4").length>1)throw new CommunityError("PAYLOAD_TOO_LARGE");
  return {uid,post:a.post,policy:a.postPolicy,links,ids,candidates};
 });
 const hashes:string[]=[];
 for(const c of initial.candidates){const sha=hash(await readVerifiedCommunityBytes(c.candidate));if(c.approved!==null&&c.approved!==sha)return unavailable();hashes.push(sha);}
 return withGroupPostTransaction(actor,async(tx,uid)=>{
  requirePostWriteEnabled();
  const a=await requireGroupPostAccess(tx,gid,uid,"UPDATE",pid);
  const current=a.post;
  if(!current||uid!==initial.uid||revision(current)!==revision(initial.post)||a.postPolicy!==initial.policy)throw new CommunityError("CONFLICT");
  const links=await editLinks(tx,pid);
  if(revision(links)!==revision(initial.links))throw new CommunityError("CONFLICT");
  if(patch.mediaIds!==undefined||links.length)requireMediaUploadEnabled();
  if(patch.categoryId!==undefined)await requireActivePostCategory(tx,patch.categoryId);
  if(patch.areaId!=null&&!await tx.administrative_areas.findFirst({where:{id:patch.areaId,is_active:true},select:{id:true}}))throw new CommunityError("CONFLICT");
  const ids=initial.ids;
  for(const [i,id] of ids.entries()){
   const old=initial.candidates[i];const fresh=await editCandidate(tx,gid,pid,uid,id,links.some(r=>r.media_id===id));
   if(!old||!sameMediaAccessSnapshot(old.candidate,fresh)|| (old.approved!==null&&old.approved!==await approvedHash(tx,gid,pid,id)))return unavailable();
  }
  const changed=(patch.title!==undefined&&patch.title!==current.title)||(patch.content!==undefined&&patch.content!==current.content)||(patch.categoryId!==undefined&&patch.categoryId!==current.category_id)||(patch.areaId!==undefined&&patch.areaId!==current.area_id)||ids.length!==links.length||ids.some((id,i)=>id!==links[i]?.media_id);
  if(changed){
   // A pending post stays pending even after the group switches to DIRECT.
   const status = a.owner
    ? "APPROVED"
    : current.status === "PENDING"
      ? "PENDING"
      : resolveGroupPostStatus(a.postPolicy);
   const result=await tx.posts.updateMany({where:{id:pid,group_id:gid,author_id:uid,organization_id:null,deleted_at:null,status:current.status,updated_at:current.updated_at},data:{...(patch.title===undefined?{}:{title:patch.title}),...(patch.content===undefined?{}:{content:patch.content}),...(patch.categoryId===undefined?{}:{category_id:patch.categoryId}),...(patch.areaId===undefined?{}:{area_id:patch.areaId}),status,updated_at:new Date()}});
   if(result.count!==1)throw new CommunityError("CONFLICT");
   for(const old of links){if(!ids.includes(old.media_id)){const r=await tx.post_media.deleteMany({where:{post_id:pid,media_id:old.media_id,sort_order:old.sort_order}});if(r.count!==1)throw new CommunityError("CONFLICT");}}
   for(const [i,id] of ids.entries()){
    const old=links.find(r=>r.media_id===id);const prepared=initial.candidates[i];const sha=hashes[i];if(!prepared||!sha)return unavailable();
    if(!old)await tx.post_media.create({data:{post_id:pid,media_id:id,sort_order:i},select:{id:true}});
    else if(old.sort_order!==i){const r=await tx.post_media.updateMany({where:{post_id:pid,media_id:id,sort_order:old.sort_order},data:{sort_order:i}});if(r.count!==1)throw new CommunityError("CONFLICT");}
    if(prepared.candidate.facts.status!==status){const r=await tx.media_files.updateMany({where:{id,uploaded_by:uid,deleted_at:null,visibility:"PRIVATE",status:prepared.candidate.facts.status,storage_key:prepared.candidate.storage.key},data:{status}});if(r.count!==1)return unavailable();}
    const linked=await createMediaReadRepository(tx).findGroupPostLinkedCandidate(id,pid,uid,gid);
    if(!linked||linked.sortOrder!==i||linked.media.facts.status!==status||linked.media.facts.visibility!=="PRIVATE")return unavailable();
    await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"POST",target_id:pid,action:status==="APPROVED"?"GROUP_MEDIA_AUTO_APPROVE":"GROUP_MEDIA_ATTACH",details:{mediaId:String(id),mediaSha256:sha}},select:{id:true}});
   }
   await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"POST",target_id:pid,action:"UPDATE_GROUP_POST",details:{previousStatus:current.status,newStatus:status}},select:{id:true}});
   // Only a new transition into the review queue emits another notification.
   if(current.status!=="PENDING" && status==="PENDING"){
    await recordGroupNotification(tx,{type:"GROUP_POST_PENDING",groupId:gid,actorId:uid,postId:pid});
   }
  }
  const post=await tx.posts.findFirst({where:{id:pid,group_id:gid,author_id:uid,organization_id:null,deleted_at:null},select:editSelect});if(!post)throw new CommunityError("NOT_FOUND");
  requirePostWriteEnabled();if(patch.mediaIds!==undefined||links.length)requireMediaUploadEnabled();
  return {post,media:await listGroupPostMedia(tx,gid,pid,uid)};
 });
}
