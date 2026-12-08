import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { requireCommunityActionSession, requireCommunityActionIdentity } from "../community/community-action-session.repository.js";
import { canReadCommunityPost } from "../community/community-access.policy.js";
import { loadInteractionContext,loadInteractionPost } from "./interaction-target.repository.js";
import { mapInteractionDatabaseError } from "./interaction-error.policy.js";
export async function readInteractionState(actor:CommunityActor,postId:bigint){
  try { return await getPrismaClient().$transaction(async tx=>{
    const fresh=await requireCommunityActionSession(tx,actor);
    const {userId}=requireCommunityActionIdentity(fresh);
    const post=await loadInteractionPost(tx,postId);
    if(!post || !canReadCommunityPost(await loadInteractionContext(tx,fresh,[post.author.id]),post)) throw new CommunityError("NOT_FOUND");
    const active={status:"ACTIVE",deleted_at:null,user_blocks_user_blocks_blocker_idTousers:{none:{blocked_id:userId}},user_blocks_user_blocks_blocked_idTousers:{none:{blocker_id:userId}}} as const;
    const liveReposts = {shared_post_id:postId, status:"APPROVED", deleted_at:null, group_id:null, organization_id:null, users:{is:active}, post_categories:{is:{is_active:true}}} as const;
    const realShares = process.env.POST_SHARING_ENABLED === "true";
    const [likeCount,shareCount,rootCommentCount,replyCommentCount,like,save,share]=await Promise.all([
      tx.post_likes.count({where:{post_id:postId,users:{is:active}}}),
      realShares ? tx.posts.count({where:liveReposts}) : tx.post_shares.count({where:{post_id:postId,caption:null,users:{is:active}}}),
      tx.$queryRaw<Array<{total:bigint|number|string}>>`SELECT COUNT(*) AS total FROM comments c JOIN users u ON u.id=c.author_id WHERE c.post_id=${postId} AND c.parent_id IS NULL AND c.deleted_at IS NULL AND BINARY c.status='APPROVED' AND u.status='ACTIVE' AND u.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${userId} AND b.blocked_id=u.id) OR (b.blocker_id=u.id AND b.blocked_id=${userId}))`,
      tx.$queryRaw<Array<{total:bigint|number|string}>>`SELECT COUNT(*) AS total FROM comments c JOIN users u ON u.id=c.author_id JOIN comments p ON p.id=c.parent_id AND p.post_id=c.post_id JOIN users pu ON pu.id=p.author_id WHERE c.post_id=${postId} AND p.parent_id IS NULL AND c.deleted_at IS NULL AND p.deleted_at IS NULL AND BINARY c.status='APPROVED' AND BINARY p.status='APPROVED' AND u.status='ACTIVE' AND pu.status='ACTIVE' AND u.deleted_at IS NULL AND pu.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${userId} AND b.blocked_id IN (u.id,pu.id)) OR (b.blocked_id=${userId} AND b.blocker_id IN (u.id,pu.id)))`,
      tx.post_likes.findFirst({where:{post_id:postId,user_id:userId},select:{id:true}}),
      tx.post_saves.findFirst({where:{post_id:postId,user_id:userId},select:{id:true}}),
      realShares ? tx.posts.findFirst({where:{...liveReposts,author_id:userId},select:{id:true}}) : tx.post_shares.findFirst({where:{post_id:postId,user_id:userId,caption:null},select:{id:true}}),
    ]);
    await requireCommunityActionSession(tx,fresh);
    const count=Number(rootCommentCount[0]?.total);
    const replies=Number(replyCommentCount[0]?.total);
    if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(replies)||replies<0||!Number.isSafeInteger(count+replies))throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    return {likeCount,shareCount,rootCommentCount:count,totalCommentCount:count+replies,liked:like!==null,saved:save!==null,shared:share!==null};
  },{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"}); }catch(e){throw mapInteractionDatabaseError(e);}
}
