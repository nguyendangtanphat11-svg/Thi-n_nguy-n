import { z } from 'zod';
import { getPrismaClient } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { communityPageQuerySchema, communityIdSchema, communityCreateCommentSchema } from '../community/community.validator.js';
import { buildCommunityPageWindow, finishCommunityPage } from '../community/community-pagination.js';
import { requireModerationTransactionAuthorization } from './moderation.authorization.js';
import { mapCommentDatabaseError } from '../comments/comment-error.policy.js';
import { adminCommentActionAllowed, commentStates } from './admin-comment-policy.js';

const listSchema = communityPageQuerySchema.extend({status:z.enum(commentStates).optional(),q:z.string().trim().min(1).max(100).optional(),postId:communityIdSchema.optional()});
const base = {expectedStatus:z.enum(commentStates),expectedContent:z.string().max(65535)};
const actionSchema = z.discriminatedUnion('action',[
  z.strictObject({...base,action:z.literal('EDIT'),content:communityCreateCommentSchema.shape.content}),
  z.strictObject({...base,action:z.literal('HIDE')}),
  z.strictObject({...base,action:z.literal('DELETE')}),
  z.strictObject({...base,action:z.literal('REQUEUE')}),
]);
function gate(write=false) {
  if(process.env.MODERATION_REVIEW_ENABLED!=='true'||(write&&process.env.MODERATION_WRITE_ENABLED!=='true')||!['development','test'].includes(process.env.NODE_ENV??'')) throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
}
// Same personal, non-deleted post scope as the existing per-post comment management.
// Do not publish content or widen access to organization posts.
function scope():Prisma.commentsWhereInput {
  return {deleted_at:null,status:{in:[...commentStates]},posts:{is:{organization_id:null, group_id: null,deleted_at:null}}};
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

export async function listAdminComments(actor:CommunityActor,raw:unknown) {
  requireProductionDirectoryRead();const q=listSchema.parse(raw),window=buildCommunityPageWindow(q);
  try{return await getPrismaClient().$transaction(async tx=>{
    const admin=await requireModerationTransactionAuthorization(tx,actor);
    const exact=communityIdSchema.safeParse(q.q);
    const term=q.q?.replace(/[\\%_]/g,c=>'\\'+c);
    const search:Prisma.commentsWhereInput[] = term?[{content:{contains:term}},{users:{is:{user_profiles:{is:{display_name:{contains:term}}}}}}]:[];
    if(exact.success)search.push({id:BigInt(exact.data)},{author_id:BigInt(exact.data)});
    const rows=await tx.comments.findMany({where:{AND:[scope(),...(q.status?[{status:q.status}]:[]),...(q.postId?[{post_id:BigInt(q.postId)}]:[]),...(search.length?[{OR:search}]:[]),...(window.beforeId===null?[]:[{id:{lt:window.beforeId}}])]},
      select:{id:true,post_id:true,author_id:true,parent_id:true,content:true,status:true,created_at:true,
        users:{select:{status:true,deleted_at:true,user_profiles:{select:{display_name:true,profile_visibility:true}}}},
        posts:{select:{title:true,status:true,author_id:true,users:{select:{status:true,deleted_at:true}},post_categories:{select:{is_active:true}}}},
        comments:{select:{id:true,post_id:true,content:true,deleted_at:true}}},orderBy:{id:'desc'},take:window.take});
    const page=finishCommunityPage(rows,q,r=>r.id);
    await requireModerationTransactionAuthorization(tx,actor);requireProductionDirectoryRead();
    return {items:page.items.map(r=>({id:String(r.id),postId:String(r.post_id),authorId:String(r.author_id),parentId:r.parent_id===null?null:String(r.parent_id),
      author:r.users.user_profiles?.display_name??null,content:r.content,status:r.status,createdAt:r.created_at.toISOString(),postTitle:r.posts.title,
      parentContent:r.comments&&r.comments.post_id===r.post_id&&r.comments.deleted_at===null?r.comments.content:null,
      canManage:r.author_id!==admin,
      canReview:r.author_id!==admin&&r.status==='PENDING'&&r.users.status==='ACTIVE'&&r.users.deleted_at===null&&r.posts.status==='APPROVED'&&r.posts.users.status==='ACTIVE'&&r.posts.users.deleted_at===null&&r.posts.post_categories.is_active})),nextCursor:page.nextCursor};
  },{isolationLevel:
    process.env.NODE_ENV === "production"
      ? "ReadCommitted"
      : "Serializable"});}catch(e){throw mapCommentDatabaseError(e);}
}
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

export async function manageAdminComment(actor:CommunityActor,idInput:unknown,raw:unknown){
  requireProductionContentWrite();const id=BigInt(communityIdSchema.parse(idInput)),body=actionSchema.parse(raw);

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
      FROM comments
      WHERE id = ${id}
      FOR UPDATE
    `;

    if (
      lockedContent.length !== 1 ||
      lockedContent[0]?.id !== id
    ) {
      throw new CommunityError("NOT_FOUND");
    }

    const row=await tx.comments.findFirst({where:{AND:[scope(),{id}]},select:{id:true,post_id:true,author_id:true,status:true,content:true}});
    if(!row)throw new CommunityError('NOT_FOUND');
    if(row.author_id===admin)throw new CommunityError('FORBIDDEN');
    if(row.status!==body.expectedStatus||row.content!==body.expectedContent||!adminCommentActionAllowed(row.status,body.action))throw new CommunityError('CONFLICT');
    if(body.action==='EDIT'&&body.content===row.content)throw new CommunityError('CONFLICT');
    // ADMIN-02C.1 - Permanent comment deletion.
    if(body.action==='DELETE'){

      // Collect the entire reply tree.
      const ids:bigint[]=[id];
      const levels:bigint[][]=[[id]];
      const seen=new Set<bigint>([id]);

      let frontier:bigint[]=[id];

      while(frontier.length){

        const children=await tx.comments.findMany({
          where:{
            parent_id:{in:frontier}
          },
          select:{
            id:true,
            post_id:true,
            author_id:true
          },
          take:1001
        });

        if(!children.length)break;

        const next:bigint[]=[];

        for(const child of children){

          if(
            child.post_id!==row.post_id||
            child.author_id===admin||
            seen.has(child.id)
          ){
            throw new CommunityError('CONFLICT');
          }

          seen.add(child.id);
          ids.push(child.id);
          next.push(child.id);

          if(ids.length>1000){
            throw new CommunityError('CONFLICT');
          }
        }

        levels.push(next);
        frontier=next;
      }

      // Preserve unresolved safety and appeal workflows.
      const reports=await tx.reports.count({
        where:{
          comment_id:{in:ids}
        }
      });

      const groupReports=await tx.group_content_reports.count({
        where:{
          OR:[
            {comment_id:{in:ids}},
            {
              target_type:'COMMENT',
              target_id:{in:ids}
            }
          ]
        }
      });

      const linkedLogs=await tx.moderation_logs.count({
        where:{
          comment_id:{in:ids},
          report_id:{not:null}
        }
      });

      const appeals=await tx.appeals.count({
        where:{
          OR:[
            {
              moderation_logs:{
                is:{comment_id:{in:ids}}
              }
            },
            {
              audit_logs:{
                is:{
                  entity_type:'COMMENT',
                  entity_id:{in:ids}
                }
              }
            }
          ]
        }
      });

      if(reports||groupReports||linkedLogs||appeals){
        throw new CommunityError('CONFLICT');
      }

      // Remove dependent AI classification data.
      await tx.ai_classifications.deleteMany({
        where:{
          comment_id:{in:ids}
        }
      });

      // Remove moderation records that reference deleted comments.
      await tx.moderation_logs.deleteMany({
        where:{
          comment_id:{in:ids},
          report_id:null
        }
      });

      // Remove historical content copies from comment audit details.
      await tx.audit_logs.updateMany({
        where:{
          entity_type:'COMMENT',
          entity_id:{in:ids}
        },
        data:{
          details:Prisma.DbNull
        }
      });

      // Delete children before their parents.
      for(const level of levels.reverse()){

        const removed=await tx.comments.deleteMany({
          where:{
            id:{in:level},
            post_id:row.post_id
          }
        });

        if(removed.count!==level.length){
          throw new CommunityError('CONFLICT');
        }
      }

      // Record the action only. Never copy deleted content.
      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:'COMMENT',
          entity_id:id,
          action:'COMMUNITY_ADMIN_COMMENT_HARD_DELETE',
          details:{
            deletedCount:ids.length
          }
        },
        select:{id:true}
      });

      await requireModerationTransactionAuthorization(tx,actor);
      requireProductionContentWrite();

      return {
        id:String(id),
        status:'DELETED'
      };
    }

    // Edit preserves publication status.
    const change=body.action==='EDIT'
      ?{content:body.content,status:row.status}
      :body.action==='HIDE'
        ?{status:'HIDDEN'}
        :{status:'PENDING'};

    const status=body.action==='EDIT'
      ?row.status
      :body.action==='HIDE'
        ?'HIDDEN'
        :'PENDING';

    const updated=await tx.comments.updateMany({
      where:{
        AND:[
          scope(),
          {
            id,
            post_id:row.post_id,
            author_id:row.author_id,
            status:row.status,
            content:row.content
          }
        ]
      },
      data:change
    });

    if(updated.count!==1){
      throw new CommunityError('CONFLICT');
    }

    const reason={
      EDIT:'ADMIN chỉnh sửa bình luận',
      HIDE:'ADMIN ẩn bình luận',
      REQUEUE:'ADMIN đưa bình luận về chờ duyệt'
    }[body.action];

    await tx.moderation_logs.create({
      data:{
        moderator_id:admin,
        comment_id:id,
        action:body.action,
        reason
      },
      select:{id:true}
    });

    await tx.audit_logs.create({
      data:{
        actor_id:admin,
        entity_type:'COMMENT',
        entity_id:id,
        action:'COMMUNITY_ADMIN_COMMENT_'+body.action,
        details:{
          previousStatus:row.status,
          status,
          reason
        }
      },
      select:{id:true}
    });

    await requireModerationTransactionAuthorization(tx,actor);
    requireProductionContentWrite();

    return {id:String(id),status};
  },{isolationLevel:
    process.env.NODE_ENV === "production"
      ? "ReadCommitted"
      : "Serializable"});}catch(e){throw mapCommentDatabaseError(e);}
}
