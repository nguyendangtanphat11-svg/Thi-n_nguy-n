// Approved personal posts only. Never substitute owner DTOs or generic private media.
import { createHash } from "node:crypto";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { getCommunityViewerId, canReadCommunityPost, canReadCommunityProfile, requireCommunityResourceAccess } from "../community/community-access.policy.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import { toCommunityPageDto } from "../community/community.dto.js";
import { toCommunityPostMediaDto } from "../media/media.dto.js";
import { loadOwnPostAccessContext } from "./post.authorization.js";
import { toCommunityPublicPostDto, toCommunityPostFacts } from "./post.dto.js";
import { withPostRead } from "./post.repository.js";
import type { PostReadRepository } from "./post.repository.js";
import type { PostSnapshot, PostListQuery } from "./post.types.js";
import { mapPostDatabaseError } from "./post-error.policy.js";
import { listClosedPublicFeed } from "./post-feed.repository.js";
import { attachSharedOriginal } from "./post-shared-read.service.js";
export function publicPostReadEnabled() {
  return process.env.PUBLIC_POST_READ_ENABLED === "true" && (process.env.NODE_ENV === "development" ||
     process.env.NODE_ENV === "test" ||
     (process.env.NODE_ENV === "production" &&
      process.env.PROD_COMMUNITY_READ_ENABLED === "true"));
}
async function contextFor(repo:PostReadRepository,actor:CommunityActor):Promise<CommunityAccessContext>{
  return actor.kind === "GUEST" ? {actor,viewerAccount:null,blockChecks:[]} : loadOwnPostAccessContext(repo,actor);
}
async function authorize(repo:PostReadRepository,context:CommunityAccessContext,post:PostSnapshot){
  const viewer = getCommunityViewerId(context);
  const scoped = {...context,blockChecks:viewer===null?[]:[await repo.findBlockFacts(viewer,post.authorAccount.id)]};
  requireCommunityResourceAccess(canReadCommunityPost(scoped,toCommunityPostFacts(post),"PUBLIC"));
  return scoped;
}
async function project(repo:PostReadRepository,context:CommunityAccessContext,post:PostSnapshot){
  const scoped = await authorize(repo,context,post);
  const dto = toCommunityPublicPostDto(scoped,post);
  const links = await repo.listApprovedAttachments(post.post.id,post.authorAccount.id);
  return attachSharedOriginal(repo, scoped, post, {...dto,media:links.map(x=>toCommunityPostMediaDto(x.candidate.media.metadata,x.candidate.sortOrder))});
}
export async function readPublicFeed(actor:CommunityActor,query:PostListQuery,searchText?:string,savedOnly=false){
  try { return await withPostRead(async repo=>{
    const context=await contextFor(repo,actor);
    const viewer=getCommunityViewerId(context);
    if (savedOnly && viewer === null) throw new CommunityError("FORBIDDEN");
    if (!publicPostReadEnabled()) return toCommunityPageDto(listClosedPublicFeed(query),s=>toCommunityPublicPostDto(context,s));
    const page=await repo.listModeratedPostCandidates(viewer,query,searchText,savedOnly && viewer !== null ? viewer : undefined);
    const dtos=await Promise.all(page.items.map(p=>project(repo,context,p)));
    return {items:dtos,nextCursor:page.nextCursor};
  }); } catch(e){throw mapPostDatabaseError(e);}
}
// Following feed: the viewer ID is server-derived and the relation filter runs
// in the same transaction as ordinary public-post authorization and projection.
export async function readFollowingFeed(actor: CommunityActor, query: PostListQuery) {
  try { return await withPostRead(async repo => {
    const context = await contextFor(repo, actor);
    const viewer = getCommunityViewerId(context);
    if (viewer === null) throw new CommunityError("FORBIDDEN");
    if (!publicPostReadEnabled()) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    const page = await repo.listModeratedPostCandidates(viewer, query, undefined, undefined, undefined, viewer);
    const items = await Promise.all(page.items.map(post => project(repo, context, post)));
    if (items.some(post => !post.author || post.author.userId === viewer.toString())) throw new CommunityError("NOT_FOUND");
    return {items, nextCursor: page.nextCursor};
  }); } catch (error) { throw mapPostDatabaseError(error); }
}
// Member timeline: authorization and author filtering share one read transaction.
// Never expose the owner projection or scan the global feed client-side.
export async function readMemberTimeline(actor: CommunityActor, targetId: bigint, query: PostListQuery) {
  try { return await withPostRead(async repo => {
    const context = await contextFor(repo, actor);
    const viewer = getCommunityViewerId(context);
    if (viewer === null) throw new CommunityError("FORBIDDEN");
    const scoped = {...context, blockChecks: [await repo.findBlockFacts(viewer, targetId)]};
    const profile = await repo.findProfileFacts(targetId);
    if (!profile || profile.account.id !== targetId || profile.visibility !== "PUBLIC" ||
        !canReadCommunityProfile(scoped, profile)) throw new CommunityError("NOT_FOUND");
    if (!publicPostReadEnabled()) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    const page = await repo.listModeratedPostCandidates(viewer, query, undefined, undefined, targetId);
    const items = await Promise.all(page.items.map(post => project(repo, scoped, post)));
    if (items.some(post => post.author?.userId !== targetId.toString())) throw new CommunityError("NOT_FOUND");
    return {items, nextCursor: page.nextCursor};
  }); } catch (error) { throw mapPostDatabaseError(error); }
}
// Owner gallery only exposes attachments already eligible for public post delivery.
// Do not reuse owner-only attachment metadata, which can include unpublished media.
export async function readOwnGalleryPosts(actor: CommunityActor, query: PostListQuery) {
  try { return await withPostRead(async repo => {
    const context = await contextFor(repo, actor);
    const viewer = getCommunityViewerId(context);
    if (viewer === null) throw new CommunityError("FORBIDDEN");
    if (!publicPostReadEnabled()) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    const page = await repo.listModeratedPostCandidates(viewer, query, undefined, undefined, viewer);
    if (page.items.some(post => post.authorAccount.id !== viewer)) throw new CommunityError("NOT_FOUND");
    const items = await Promise.all(page.items.map(post => project(repo, context, post)));
    return {items, nextCursor: page.nextCursor};
  }); } catch (error) { throw mapPostDatabaseError(error); }
}
export async function readPublicDetail(actor:CommunityActor,id:bigint){
  try { return await withPostRead(async repo=>{
    const context=await contextFor(repo,actor);
    const post=publicPostReadEnabled()?await repo.findPublicPost(id):null;
    if(!post) throw new CommunityError("NOT_FOUND");
    return project(repo,context,post);
  }); } catch(e){throw mapPostDatabaseError(e);}
}
// POST-purpose attachment delivery is authorized by its explicitly approved public post,
// not by generic media visibility. PRIVATE storage and generic media endpoints stay closed.
async function readPublicPostMedia(actor:CommunityActor,postId:bigint,mediaId:bigint,video:boolean){
  async function load(){ return withPostRead(async repo=>{
    const context=await contextFor(repo,actor);
    const post=publicPostReadEnabled()?await repo.findPublicPost(postId):null;
    if(!post) throw new CommunityError("NOT_FOUND");
    await authorize(repo,context,post);
    const link=(await repo.listApprovedAttachments(postId,post.authorAccount.id)).find(x=>x.candidate.media.facts.id===mediaId);
    if(!link) throw new CommunityError("NOT_FOUND");
    return link;
  }); }
  try {
    const before=await load();
    const mime=before.candidate.media.metadata.mime_type;
    if(video?mime!=="video/mp4":mime!=="image/png"&&mime!=="image/jpeg")throw new CommunityError("NOT_FOUND");
    const {readVerifiedCommunityBytes}=await import("../media/media-storage.service.js");
    const bytes=await readVerifiedCommunityBytes(before.candidate.media);
    const hash=createHash("sha256").update(bytes).digest("hex");
    const after=await load();
    const fingerprint=(v:unknown)=>JSON.stringify(v,(_k,x:unknown)=>typeof x==="bigint"?x.toString():x);
    if(hash!==before.sha256 || hash!==after.sha256 || fingerprint(before)!==fingerprint(after)) throw new CommunityError("MEDIA_UNAVAILABLE");
    const mimeType=after.candidate.media.metadata.mime_type;
    return {mimeType,bytes};
  }catch(e){throw mapPostDatabaseError(e);}
}

export async function readPublicPostImage(actor:CommunityActor,postId:bigint,mediaId:bigint){const media=await readPublicPostMedia(actor,postId,mediaId,false);return {mimeType:media.mimeType,imageBase64:media.bytes.toString("base64")};}
export async function readPublicPostVideo(actor:CommunityActor,postId:bigint,mediaId:bigint){return (await readPublicPostMedia(actor,postId,mediaId,true)).bytes;}
