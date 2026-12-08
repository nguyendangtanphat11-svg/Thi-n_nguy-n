import { insertNotification } from "../notifications/notification.repository.js";
import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityPageQuerySchema, communityIdSchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { requireModerationTransactionAuthorization } from "./moderation.authorization.js";
import { mapInteractionDatabaseError } from "../interactions/interaction-error.policy.js";
import { adminPostActionAllowed } from "./admin-post-policy.js";
const listQuerySchema=communityPageQuerySchema.extend({
  status:z.enum(["APPROVED","PENDING","HIDDEN","REJECTED"]).optional(),
  categoryId:communityIdSchema.optional(),
  q:z.string().trim().min(1).max(100).optional(),
});
function gate(write=false) {
  if (process.env.MODERATION_REVIEW_ENABLED !== "true" || (write && process.env.MODERATION_WRITE_ENABLED !== "true") || !["development","test"].includes(process.env.NODE_ENV ?? "")) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}
// PROD-02.12B.2A
function requireProductionDirectoryRead(): void {

  if (process.env.NODE_ENV !== "production") {
    gate();
    return;
  }

  if (
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
    process.env.MODERATION_REVIEW_ENABLED !== "true"
  ) {

    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

export async function listAdminPosts(actor: CommunityActor, input:unknown) {
  requireProductionDirectoryRead(); const query=listQuerySchema.parse(input), w=buildCommunityPageWindow(query);
  try { return await getPrismaClient().$transaction(async tx=>{
    const admin=await requireModerationTransactionAuthorization(tx,actor);
    const exactId=query.q?communityIdSchema.safeParse(query.q):null;
    const rows=await tx.posts.findMany({where:{organization_id:null, group_id: null,deleted_at:null,author_id:{not:admin},status:query.status??{in:["APPROVED","PENDING","HIDDEN","REJECTED"]},
      ...(query.categoryId?{category_id:BigInt(query.categoryId)}:{}),
      ...(query.q?{OR:[{title:{contains:query.q}},{content:{contains:query.q}},...(exactId?.success?[{id:BigInt(exactId.data)}]:[])]}:{}),...(w.beforeId===null?{}:{id:{lt:w.beforeId}})},select:{id:true,title:true,content:true,status:true,created_at:true,updated_at:true,post_categories:{select:{id:true,name:true}},post_media:{select:{media_id:true},orderBy:{sort_order:"asc"},take:10},users:{select:{user_profiles:{select:{display_name:true}}}}},orderBy:{id:"desc"},take:w.take});
    const page=finishCommunityPage(rows,query,r=>r.id);
    await requireModerationTransactionAuthorization(tx,actor);requireProductionDirectoryRead();
    return {items:page.items.map(r=>({id:r.id.toString(),title:r.title,content:r.content,status:r.status,createdAt:r.created_at.toISOString(),updatedAt:r.updated_at.toISOString(),author:r.users.user_profiles?.display_name??null,category:{id:r.post_categories.id.toString(),name:r.post_categories.name},mediaIds:r.post_media.map(m=>m.media_id.toString())})),nextCursor:page.nextCursor};
  },{isolationLevel:
    process.env.NODE_ENV === "production"
      ? "ReadCommitted"
      : "Serializable"}); } catch(e){throw mapInteractionDatabaseError(e);}
}
const base={reason:z.string().trim().min(1).max(2000),updatedAt:z.string().refine(v=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v)};
const schema=z.discriminatedUnion("action",[z.strictObject({...base,action:z.literal("EDIT"),title:z.string().trim().min(1).max(200),content:z.string().trim().min(1).max(10000)}),z.strictObject({...base,action:z.literal("HIDE")}),z.strictObject({...base,action:z.literal("DELETE")}),z.strictObject({...base,action:z.literal("REQUEUE")})]);
// PROD-02.12B.2B
function requireProductionContentWrite(): void {

  if (process.env.NODE_ENV !== "production") {
    gate(true);
    return;
  }

  if (
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
    process.env.MODERATION_REVIEW_ENABLED !== "true" ||
    process.env.MODERATION_WRITE_ENABLED !== "true"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

export async function manageAdminPost(actor:CommunityActor,idInput:unknown,input:unknown){
  requireProductionContentWrite();const id=BigInt(communityIdSchema.parse(idInput)),body=schema.parse(input);

  // Keep destructive and requeue actions closed
  // until their dedicated production review.

  const productionAllowedActions: readonly string[] = [
    "EDIT",
    "HIDE"
  ];

  if (
    process.env.NODE_ENV === "production" &&
    !productionAllowedActions.includes(body.action)
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }

  try{return await getPrismaClient().$transaction(async tx=>{
    const admin=await requireModerationTransactionAuthorization(tx,actor);

    const lockedContent = await tx.$queryRaw<{id:bigint}[]>`
      SELECT id
      FROM posts
      WHERE id = ${id}
      FOR UPDATE
    `;

    if (
      lockedContent.length !== 1 ||
      lockedContent[0]?.id !== id
    ) {
      throw new CommunityError("NOT_FOUND");
    }

    const row=await tx.posts.findFirst({where:{id,organization_id:null, group_id: null,author_id:{not:admin},deleted_at:null},select:{id:true,author_id:true,title:true,content:true,status:true,updated_at:true}});
    if(!row)throw new CommunityError("NOT_FOUND");
    if(!adminPostActionAllowed(row.status,body.action)||row.updated_at.toISOString()!==body.updatedAt)throw new CommunityError("CONFLICT");
    // ADMIN-02C.2 - Permanent post deletion.
    if(body.action==="DELETE"){

      const postIds:bigint[]=[id];
      const levels:bigint[][]=[[id]];
      const seen=new Set<bigint>([id]);

      let frontier:bigint[]=[id];

      // Collect dependent shared posts.
      while(frontier.length){

        const shares=await tx.posts.findMany({
          where:{
            shared_post_id:{in:frontier}
          },
          select:{
            id:true,
            author_id:true,
            organization_id:true,
            group_id:true
          },
          take:1001
        });

        if(!shares.length)break;

        const next:bigint[]=[];

        for(const share of shares){

          if(
            seen.has(share.id)||
            share.author_id===admin||
            share.organization_id!==null||
            share.group_id!==null
          ){
            throw new CommunityError("CONFLICT");
          }

          seen.add(share.id);
          postIds.push(share.id);
          next.push(share.id);

          if(postIds.length>1000){
            throw new CommunityError("CONFLICT");
          }
        }

        levels.push(next);
        frontier=next;
      }

      // Collect every comment belonging to these posts.
      const comments=await tx.comments.findMany({
        where:{
          post_id:{in:postIds}
        },
        select:{
          id:true,
          author_id:true
        },
        take:5001
      });

      if(
        comments.length>5000||
        comments.some(c=>c.author_id===admin)
      ){
        throw new CommunityError("CONFLICT");
      }

      const commentIds=comments.map(c=>c.id);

      // Do not delete comments belonging to unrelated posts.
      if(commentIds.length){

        const externalReplies=await tx.comments.count({
          where:{
            parent_id:{in:commentIds},
            post_id:{notIn:postIds}
          }
        });

        if(externalReplies){
          throw new CommunityError("CONFLICT");
        }
      }

      // Protect existing reports and appeals.
      const reports=await tx.reports.count({
        where:{
          OR:[
            {post_id:{in:postIds}},
            {comment_id:{in:commentIds}}
          ]
        }
      });

      const groupReports=await tx.group_content_reports.count({
        where:{
          OR:[
            {post_id:{in:postIds}},
            {comment_id:{in:commentIds}},
            {
              target_type:"POST",
              target_id:{in:postIds}
            },
            {
              target_type:"COMMENT",
              target_id:{in:commentIds}
            }
          ]
        }
      });

      const linkedLogs=await tx.moderation_logs.count({
        where:{
          report_id:{not:null},
          OR:[
            {post_id:{in:postIds}},
            {comment_id:{in:commentIds}}
          ]
        }
      });

      const appeals=await tx.appeals.count({
        where:{
          OR:[
            {
              moderation_logs:{
                is:{
                  OR:[
                    {post_id:{in:postIds}},
                    {comment_id:{in:commentIds}}
                  ]
                }
              }
            },
            {
              audit_logs:{
                is:{
                  OR:[
                    {
                      entity_type:"POST",
                      entity_id:{in:postIds}
                    },
                    {
                      entity_type:"COMMENT",
                      entity_id:{in:commentIds}
                    }
                  ]
                }
              }
            }
          ]
        }
      });

      if(
        reports||
        groupReports||
        linkedLogs||
        appeals
      ){
        throw new CommunityError("CONFLICT");
      }

      // Remove AI classifications.
      await tx.ai_classifications.deleteMany({
        where:{
          OR:[
            {post_id:{in:postIds}},
            {comment_id:{in:commentIds}}
          ]
        }
      });

      // Remove dependent moderation records.
      await tx.moderation_logs.deleteMany({
        where:{
          report_id:null,
          OR:[
            {post_id:{in:postIds}},
            {comment_id:{in:commentIds}}
          ]
        }
      });

      // Remove historical copies from audit details.
      await tx.audit_logs.updateMany({
        where:{
          OR:[
            {
              entity_type:"POST",
              entity_id:{in:postIds}
            },
            {
              entity_type:"COMMENT",
              entity_id:{in:commentIds}
            }
          ]
        },
        data:{
          details:{contentRemoved:true}
        }
      });

      // Release parent-child references before removing comments.
      if(commentIds.length){

        await tx.comments.updateMany({
          where:{
            id:{in:commentIds}
          },
          data:{
            parent_id:null
          }
        });

        const removed=await tx.comments.deleteMany({
          where:{
            id:{in:commentIds},
            post_id:{in:postIds}
          }
        });

        if(removed.count!==commentIds.length){
          throw new CommunityError("CONFLICT");
        }
      }

      // Remove social interactions.
      await tx.post_likes.deleteMany({
        where:{post_id:{in:postIds}}
      });

      await tx.post_saves.deleteMany({
        where:{post_id:{in:postIds}}
      });

      await tx.post_shares.deleteMany({
        where:{post_id:{in:postIds}}
      });

      await tx.group_post_controls.deleteMany({
        where:{post_id:{in:postIds}}
      });

      // Only unlink media in this task.
      // Shared files must not be deleted accidentally.
      const mediaLinks=await tx.post_media.deleteMany({
        where:{post_id:{in:postIds}}
      });

      // Delete shared posts before the original post.
      for(const level of levels.reverse()){

        const removed=await tx.posts.deleteMany({
          where:{
            id:{in:level},
            organization_id:null,
            group_id:null,
            author_id:{not:admin}
          }
        });

        if(removed.count!==level.length){
          throw new CommunityError("CONFLICT");
        }
      }

      // Action metadata only, no deleted content.
      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:"POST",
          entity_id:id,
          action:"COMMUNITY_ADMIN_POST_HARD_DELETE",
          details:{
            deletedPosts:postIds.length,
            deletedComments:commentIds.length,
            removedMediaLinks:mediaLinks.count
          }
        },
        select:{id:true}
      });

      await requireModerationTransactionAuthorization(tx,actor);
      requireProductionContentWrite();

      return {
        id:id.toString(),
        status:"DELETED"
      };
    }

    const now=new Date(Math.max(Date.now(),row.updated_at.getTime()+1));
    const change=body.action==="EDIT"?{title:body.title,content:body.content}:body.action==="HIDE"?{status:"HIDDEN"}:{status:"PENDING"};
    const result=await tx.posts.updateMany({where:{id,organization_id:null, group_id: null,author_id:{not:admin},deleted_at:null,status:row.status,updated_at:row.updated_at},data:{...change,updated_at:now}});
    if(result.count!==1)throw new CommunityError("CONFLICT");
    await tx.moderation_logs.create({data:{moderator_id:admin,post_id:id,action:body.action,reason:body.reason},select:{id:true}});
    await tx.audit_logs.create({data:{actor_id:admin,entity_type:"POST",entity_id:id,action:"COMMUNITY_ADMIN_POST_"+body.action,details:{previousStatus:row.status}},select:{id:true}});
    const notice = body.action === "HIDE" ? {type:"POST_HIDDEN",title:"Bài viết đã bị ẩn",body:"Bài viết của bạn đã bị ẩn bởi quản trị viên."}
      : body.action === "REQUEUE" ? {type:"POST_PENDING",title:"Bài viết đang chờ kiểm duyệt lại",body:"Bài viết của bạn đã được chuyển về hàng đợi kiểm duyệt."} : null;
    if(notice) await insertNotification(tx,{userId:row.author_id,...notice,payload:{postId:String(id)}});
    await requireModerationTransactionAuthorization(tx,actor);requireProductionContentWrite();
    return {id:id.toString(),status:body.action==="HIDE"?"HIDDEN":body.action==="REQUEUE"?"PENDING":row.status};
  },{isolationLevel:
    process.env.NODE_ENV === "production"
      ? "ReadCommitted"
      : "Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}
