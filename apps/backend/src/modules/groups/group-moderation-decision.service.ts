import { recordGroupNotification } from "../notifications/group-notification.service.js";
import { z } from "zod";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { requireGroupModerationTarget, withGroupModerationTransaction } from "./group-moderation.authorization.js";
import { groupNegativeDecisionFingerprint } from "./group-moderation.repository.js";

export const negativeDecisionBody = z.strictObject({
  reason: z.string().trim().min(1).max(2000).refine(v=>!v.includes(String.fromCharCode(0))),
  decisionFingerprint: z.string().regex(/^[0-9a-f]{64}$/),
  confirm: z.literal(true),
});
export async function decideGroupPost(actor:CommunityActor,gid:bigint,pid:bigint,action:"REJECT"|"HIDE",input:unknown) {
  const body=negativeDecisionBody.parse(input);
  try {
    return await withGroupModerationTransaction(actor,true,async(tx,uid)=>{
      const a=await requireGroupModerationTarget(tx,gid,uid,pid,action);
      const next=action==="REJECT"?"REJECTED":"HIDDEN";
      if(a.nextStatus!==next) throw new CommunityError("CONFLICT");
      const links=await tx.post_media.findMany({where:{post_id:pid},select:{media_id:true,sort_order:true},orderBy:[{sort_order:"asc"},{id:"asc"}],take:11});
      if(links.length>10 || links.some((r,i)=>r.sort_order!==i) || new Set(links.map(r=>r.media_id)).size!==links.length) throw new CommunityError("MEDIA_UNAVAILABLE");
      if(groupNegativeDecisionFingerprint(a.post,links)!==body.decisionFingerprint) throw new CommunityError("CONFLICT");
      const media=createMediaReadRepository(tx);
      let changedMedia=0;
      const skippedMediaIds:string[]=[];
      for(const row of links){
        const link=await media.findGroupPostLinkedCandidate(row.media_id,pid,a.post.author_id,gid);
        // Never change shared, missing, non-private or otherwise unverified DB candidates.
        // The post status still denies delivery of all of its attachments.
        if(!link || link.sortOrder!==row.sort_order || link.media.facts.visibility!=="PRIVATE") {
          skippedMediaIds.push(String(row.media_id)); continue;
        }
        const m=link.media;
        if(m.facts.status==="REJECTED" || m.facts.status==="HIDDEN") continue;
        if(m.facts.status!=="PENDING" && m.facts.status!=="APPROVED") {skippedMediaIds.push(String(row.media_id));continue;}
        const changed=await tx.media_files.updateMany({where:{id:row.media_id,uploaded_by:a.post.author_id,visibility:"PRIVATE",status:m.facts.status,deleted_at:null,storage_key:m.storage.key},data:{status:next}});
        if(changed.count!==1) throw new CommunityError("CONFLICT");
        changedMedia++;
        await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"POST",target_id:pid,action:action==="REJECT"?"GROUP_MEDIA_REJECT":"GROUP_MEDIA_HIDE",reason:body.reason,details:{mediaId:String(row.media_id),previousStatus:m.facts.status,newStatus:next}},select:{id:true}});
      }
      const changed=await tx.posts.updateMany({where:{id:pid,group_id:gid,organization_id:null,author_id:a.post.author_id,deleted_at:null,status:a.post.status,updated_at:a.post.updated_at},data:{status:next,updated_at:new Date()}});
      if(changed.count!==1) throw new CommunityError("CONFLICT");
      await tx.group_moderation_logs.create({data:{group_id:gid,actor_id:uid,target_type:"POST",target_id:pid,action:action==="REJECT"?"REJECT_GROUP_POST":"HIDE_GROUP_POST",reason:body.reason,details:{previousStatus:a.post.status,newStatus:next,mediaCount:links.length,changedMedia,skippedMediaIds,decisionFingerprint:body.decisionFingerprint}},select:{id:true}});
      await recordGroupNotification(tx,{type:action==="REJECT"?"GROUP_POST_REJECTED":"GROUP_POST_HIDDEN",groupId:gid,actorId:uid,postId:pid});
      return {id:String(pid),groupId:String(gid),status:next,mediaCount:links.length,changedMedia,skippedMediaCount:skippedMediaIds.length};
    });
  }catch(e){throw mapPostDatabaseError(e);}
}
