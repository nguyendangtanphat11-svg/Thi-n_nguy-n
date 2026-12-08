import type { CommunityCommentListResponseDto } from "@community-connect/api-contracts";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { getCommunityViewerId, requireCommunityViewer } from "../community/community-access.policy.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { loadCommentAccessContext } from "./comment.authorization.js";
import { mapCommentDatabaseError } from "./comment-error.policy.js";
import { withCommentRead } from "./comment.repository.js";
import { parseCommentListQuery } from "./comment.validator.js";
import { requireReadableCommentPost, requireReadableComment } from "./comment.service.js";
import { toCommunityCommentFacts, toCommunityPublicCommentDto, toCommunityOwnCommentDto } from "./comment.dto.js";
import type { CommentListQuery } from "./comment.types.js";
async function list(actor: CommunityActor, postId: bigint, query: CommentListQuery): Promise<CommunityCommentListResponseDto> {
  try { return await withCommentRead(async repo => {
    const post = await requireReadableCommentPost(repo, actor, postId, "PUBLIC");
    const parent = query.parentId === null ? null : await requireReadableComment(repo, actor, postId, query.parentId, "PUBLIC");
    const ancestors = parent === null ? [] : [toCommunityCommentFacts(parent.snapshot), ...parent.ancestors];
    const base = await loadCommentAccessContext(repo, actor);
    const batch = await repo.listModeratedCandidates(postId, query, getCommunityViewerId(base));
    const context = await loadCommentAccessContext(repo, actor, [post.author.id, ...ancestors.map(a=>a.author.id), ...batch.rows.map(r=>r.authorAccount.id)]);
    const viewer = getCommunityViewerId(context);
    const admin = actor.kind === "AUTHENTICATED" && actor.principal.user.roles.includes("ADMIN") && actor.principal.permissions.includes("community.moderate");
    const items = batch.rows.map(r => ({...toCommunityPublicCommentDto(context, r, post, ancestors),
      canEdit: viewer !== null && viewer === r.comment.author_id,
      canManage: viewer !== null && (admin ? viewer !== r.comment.author_id : viewer === post.author.id),
      canReport: viewer !== null && viewer !== r.comment.author_id,
    }));
    const last = items.at(-1);
    if (batch.hasMoreCandidates && !last) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    return {items, nextCursor: batch.hasMoreCandidates && last ? last.id : null};
  }); } catch(e) { throw mapCommentDatabaseError(e); }
}
export function listPublicPostComments(actor: CommunityActor, postId: bigint, input: unknown) {
  return list(actor, postId, parseCommentListQuery(input));
}
export function listPublicCommentReplies(actor: CommunityActor, postId: bigint, commentId: bigint, input: unknown) {
  return list(actor, postId, {...communityPageQuerySchema.parse(input), parentId:commentId});
}

// Private list of current viewer's comments under an accessible post/parent.
export async function listOwnPostComments(actor:CommunityActor,postId:bigint,input:unknown){
 const query=parseCommentListQuery(input);
 try{return await withCommentRead(async repo=>{
  const post=await requireReadableCommentPost(repo,actor,postId,"PUBLIC");
  const parent=query.parentId===null?null:await requireReadableComment(repo,actor,postId,query.parentId,"PUBLIC");
  const ancestors=parent===null?[]:[toCommunityCommentFacts(parent.snapshot),...parent.ancestors];
  const owner=requireCommunityViewer(await loadCommentAccessContext(repo,actor));
  const batch=await repo.listOwnCandidates(postId,query,owner);
  const context=await loadCommentAccessContext(repo,actor,[post.author.id,...ancestors.map(a=>a.author.id),owner]);
  const items=batch.rows.map(r=>toCommunityOwnCommentDto(context,r,post,ancestors));
  return {items,nextCursor:batch.hasMoreCandidates?items.at(-1)?.id??null:null};
 });}catch(e){throw mapCommentDatabaseError(e);}
}
