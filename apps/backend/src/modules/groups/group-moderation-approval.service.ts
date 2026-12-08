import { recordGroupNotification } from "../notifications/group-notification.service.js";
import { z } from "zod";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { requireGroupModerationTarget, withGroupModerationTransaction } from "./group-moderation.authorization.js";
import { prepareGroupReview, loadGroupReviewSnapshot, assertSameGroupReview, groupReviewFingerprint } from "./group-moderation-preview.service.js";

export const approvalBody = z.strictObject({reviewFingerprint:z.string().regex(/^[0-9a-f]{64}$/),confirm:z.literal(true)});
export async function approveGroupPost(actor:CommunityActor,gid:bigint,pid:bigint,input:unknown) {
  const body=approvalBody.parse(input);
  try {
    const before=await prepareGroupReview(actor,gid,pid);
    if(groupReviewFingerprint(before)!==body.reviewFingerprint) throw new CommunityError("CONFLICT");
    return await withGroupModerationTransaction(actor,true,async(tx,uid)=>{
      const target=await requireGroupModerationTarget(tx,gid,uid,pid,"APPROVE");
      const fresh=await loadGroupReviewSnapshot(tx,gid,uid,pid);
      assertSameGroupReview(before,fresh);
      if(groupReviewFingerprint(fresh)!==body.reviewFingerprint || target.nextStatus!=="APPROVED") throw new CommunityError("CONFLICT");
      for(const item of fresh.items){
        const m=item.link.media;
        if(m.facts.status==="PENDING"){
          const changed=await tx.media_files.updateMany({where:{id:m.facts.id,uploaded_by:target.post.author_id,visibility:"PRIVATE",status:"PENDING",deleted_at:null,storage_key:m.storage.key},data:{status:"APPROVED"}});
          if(changed.count!==1) throw new CommunityError("CONFLICT");
        }else if(m.facts.status!=="APPROVED") throw new CommunityError("MEDIA_UNAVAILABLE");
        await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"POST",target_id:pid,action:"GROUP_MEDIA_APPROVE",details:{mediaId:String(m.facts.id),mediaSha256:item.sha256}},select:{id:true}});
      }
      const changed=await tx.posts.updateMany({where:{id:pid,group_id:gid,organization_id:null,author_id:target.post.author_id,status:"PENDING",deleted_at:null,updated_at:target.post.updated_at},data:{status:"APPROVED",updated_at:new Date()}});
      if(changed.count!==1) throw new CommunityError("CONFLICT");
      await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"POST",target_id:pid,action:"APPROVE_GROUP_POST",details:{previousStatus:"PENDING",newStatus:"APPROVED",mediaCount:fresh.items.length,reviewFingerprint:body.reviewFingerprint}},select:{id:true}});
      await recordGroupNotification(tx,{type:"GROUP_POST_APPROVED",groupId:gid,actorId:uid,postId:pid});
      return {id:String(pid),groupId:String(gid),status:"APPROVED" as const,mediaCount:fresh.items.length};
    });
  }catch(e){throw mapPostDatabaseError(e);}
}
