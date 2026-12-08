import type {Prisma} from '../../generated/prisma/client.js';
import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {communityIdSchema,communityPageQuerySchema} from '../community/community.validator.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {requireModerationTransactionAuthorization} from './moderation.authorization.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';

function gate(write=false){
  if(
    process.env.MODERATION_REVIEW_ENABLED!=='true'||
    (write&&process.env.MODERATION_WRITE_ENABLED!=='true')||
    !['development','test'].includes(process.env.NODE_ENV??'')
  ){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}

const listSchema=communityPageQuerySchema.extend({
  q:z.string().trim().min(1).max(100).optional(),
  status:z.enum(['ACTIVE','SUSPENDED','ARCHIVED']).optional()
});

const expected={
  updatedAt:z.iso.datetime({precision:3})
};

const manageSchema=z.discriminatedUnion('action',[
  z.strictObject({
    ...expected,
    action:z.literal('EDIT'),
    name:z.string().trim().min(1).max(200),
    description:z.string().trim().max(10000)
  }),
  z.strictObject({
    ...expected,
    action:z.literal('DELETE'),
    confirmId:communityIdSchema
  })
]);

// PROD-02.12B.2D
function requireProductionGroupManagement(write = false): void {

  if (process.env.NODE_ENV !== "production") {
    gate(write);
    return;
  }

  if (
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
    process.env.MODERATION_REVIEW_ENABLED !== "true" ||
    (
      write &&
      process.env.MODERATION_WRITE_ENABLED !== "true"
    )
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

export async function listAdminGroups(
  actor:CommunityActor,
  input:unknown
){
  requireProductionGroupManagement();

  const query=listSchema.parse(input);
  const window=buildCommunityPageWindow(query);

  try{
    return await getPrismaClient().$transaction(async tx=>{

      await requireModerationTransactionAuthorization(tx,actor);

      const exact=query.q
        ?communityIdSchema.safeParse(query.q)
        :null;

      const rows=await tx.community_groups.findMany({
        where:{
          deleted_at:null,
          ...(query.status?{status:query.status}:{}),
          ...(query.q?{
            OR:[
              {name:{contains:query.q}},
              ...(exact?.success?[{id:BigInt(exact.data)}]:[])
            ]
          }:{}),
          ...(window.beforeId===null?{}:{
            id:{lt:window.beforeId}
          })
        },
        select:{
          id:true,
          owner_id:true,
          name:true,
          description:true,
          visibility:true,
          status:true,
          created_at:true,
          updated_at:true,
          group_categories:{
            select:{name:true}
          },
          _count:{
            select:{
              posts:true,
              group_members:true
            }
          }
        },
        orderBy:{id:'desc'},
        take:window.take
      });

      const page=finishCommunityPage(rows,query,r=>r.id);

      await requireModerationTransactionAuthorization(tx,actor);
      requireProductionGroupManagement();

      return {
        items:page.items.map(r=>({
          id:String(r.id),
          ownerId:String(r.owner_id),
          name:r.name,
          description:r.description,
          visibility:r.visibility,
          status:r.status,
          category:r.group_categories.name,
          members:r._count.group_members,
          posts:r._count.posts,
          createdAt:r.created_at.toISOString(),
          updatedAt:r.updated_at.toISOString()
        })),
        nextCursor:page.nextCursor
      };

    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable"});

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}

export async function manageAdminGroup(
  actor:CommunityActor,
  idInput:unknown,
  input:unknown
){
  requireProductionGroupManagement(true);

  const id=BigInt(communityIdSchema.parse(idInput));
  const body=manageSchema.parse(input);

  const allowedProductionActions: readonly string[] = [
    "EDIT"
  ];

  if (
    process.env.NODE_ENV === "production" &&
    !allowedProductionActions.includes(body.action)
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }

  try{
    return await getPrismaClient().$transaction(async tx=>{

      const admin=await requireModerationTransactionAuthorization(tx,actor);

      await tx.$queryRaw`
        SELECT id
        FROM community_groups
        WHERE id=${id}
        FOR UPDATE
      `;

      const row=await tx.community_groups.findFirst({
        where:{id,deleted_at:null},
        select:{
          id:true,
          name:true,
          updated_at:true
        }
      });

      if(!row){
        throw new CommunityError('NOT_FOUND');
      }

      if(row.updated_at.toISOString()!==body.updatedAt){
        throw new CommunityError('CONFLICT');
      }

      if(body.action==='EDIT'){

        const updated=await tx.community_groups.updateMany({
          where:{
            id,
            deleted_at:null,
            updated_at:row.updated_at
          },
          data:{
            name:body.name,
            description:body.description||null,
            updated_at:new Date(
              Math.max(Date.now(),row.updated_at.getTime()+1000)
            )
          }
        });

        if(updated.count!==1){
          throw new CommunityError('CONFLICT');
        }

        await tx.audit_logs.create({
          data:{
            actor_id:admin,
            entity_type:'COMMUNITY_GROUP',
            entity_id:id,
            action:'ADMIN_GROUP_EDIT'
          }
        });

        await requireModerationTransactionAuthorization(tx,actor);
        requireProductionGroupManagement(true);

        return {id:String(id),status:'UPDATED'};
      }

      if(BigInt(body.confirmId)!==id){
        throw new CommunityError('INVALID_REQUEST_BODY');
      }

      // ADMIN-02C.4A
      // Protect existing posts and report workflows.
      const posts=await tx.posts.count({
        where:{group_id:id}
      });

      const reports=await tx.group_content_reports.count({
        where:{group_id:id}
      });

      const appeals=await tx.appeals.count({
        where:{
          audit_logs:{
            is:{
              entity_type:{in:['GROUP','COMMUNITY_GROUP']},
              entity_id:id
            }
          }
        }
      });

      if(reports||appeals){
        throw new CommunityError('CONFLICT');
      }

      if(posts){
        await deleteGroupContent(tx,id);
      }

      await tx.group_invitations.deleteMany({
        where:{group_id:id}
      });

      // Member restrictions and preferences cascade.
      await tx.group_members.deleteMany({
        where:{group_id:id}
      });

      await tx.group_rules.deleteMany({
        where:{group_id:id}
      });

      await tx.group_moderation_logs.deleteMany({
        where:{group_id:id}
      });

      // Group settings and role permissions cascade.
      const deleted=await tx.community_groups.deleteMany({
        where:{
          id,
          deleted_at:null,
          updated_at:row.updated_at
        }
      });

      if(deleted.count!==1){
        throw new CommunityError('CONFLICT');
      }

      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:'COMMUNITY_GROUP',
          entity_id:id,
          action:'ADMIN_GROUP_HARD_DELETE'
        }
      });

      await requireModerationTransactionAuthorization(tx,actor);
      requireProductionGroupManagement(true);

      return {id:String(id),status:'DELETED'};

    },{
      isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",
      timeout:15000
    });

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}

async function deleteGroupContent(
  tx:Prisma.TransactionClient,
  groupId:bigint
){

  const posts=await tx.posts.findMany({
    where:{group_id:groupId},
    select:{id:true},
    take:1001
  });

  if(posts.length>1000){
    throw new CommunityError('CONFLICT');
  }

  const postIds=posts.map(p=>p.id);
  if(!postIds.length)return;

  // Protect posts outside the selected group.
  const externalShares=await tx.posts.count({
    where:{
      shared_post_id:{in:postIds},
      OR:[
        {group_id:null},
        {group_id:{not:groupId}}
      ]
    }
  });

  if(externalShares){
    throw new CommunityError('CONFLICT');
  }

  const comments=await tx.comments.findMany({
    where:{post_id:{in:postIds}},
    select:{id:true},
    take:5001
  });

  if(comments.length>5000){
    throw new CommunityError('CONFLICT');
  }

  const commentIds=comments.map(c=>c.id);

  const externalReplies=await tx.comments.count({
    where:{
      parent_id:{in:commentIds},
      post_id:{notIn:postIds}
    }
  });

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
        {group_id:groupId},
        {post_id:{in:postIds}},
        {comment_id:{in:commentIds}},
        {target_type:'POST',target_id:{in:postIds}},
        {target_type:'COMMENT',target_id:{in:commentIds}}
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
                {entity_type:'POST',entity_id:{in:postIds}},
                {entity_type:'COMMENT',entity_id:{in:commentIds}}
              ]
            }
          }
        }
      ]
    }
  });

  if(
    externalReplies||
    reports||
    groupReports||
    linkedLogs||
    appeals
  ){
    throw new CommunityError('CONFLICT');
  }

  await tx.ai_classifications.deleteMany({
    where:{
      OR:[
        {post_id:{in:postIds}},
        {comment_id:{in:commentIds}}
      ]
    }
  });

  await tx.moderation_logs.deleteMany({
    where:{
      report_id:null,
      OR:[
        {post_id:{in:postIds}},
        {comment_id:{in:commentIds}}
      ]
    }
  });

  // Remove content snapshots, retain action metadata.
  await tx.audit_logs.updateMany({
    where:{
      OR:[
        {entity_type:'POST',entity_id:{in:postIds}},
        {entity_type:'COMMENT',entity_id:{in:commentIds}}
      ]
    },
    data:{
      details:{contentRemoved:true}
    }
  });

  if(commentIds.length){

    await tx.comments.updateMany({
      where:{id:{in:commentIds}},
      data:{parent_id:null}
    });

    const deleted=await tx.comments.deleteMany({
      where:{
        id:{in:commentIds},
        post_id:{in:postIds}
      }
    });

    if(deleted.count!==commentIds.length){
      throw new CommunityError('CONFLICT');
    }
  }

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

  // Media links only. Physical orphan cleanup is separate.
  await tx.post_media.deleteMany({
    where:{post_id:{in:postIds}}
  });

  // Release self-referencing shared post relations.
  await tx.posts.updateMany({
    where:{
      id:{in:postIds},
      group_id:groupId,
      shared_post_id:{in:postIds}
    },
    data:{shared_post_id:null}
  });

  const removed=await tx.posts.deleteMany({
    where:{
      id:{in:postIds},
      group_id:groupId
    }
  });

  if(removed.count!==postIds.length){
    throw new CommunityError('CONFLICT');
  }
}


const memberQuerySchema=communityPageQuerySchema.extend({
  q:z.string().trim().min(1).max(100).optional()
});

const removeMemberSchema=z.strictObject({
  expectedUpdatedAt:z.string(),
  confirmId:communityIdSchema
});

export async function listAdminGroupMembers(
  actor:CommunityActor,
  groupInput:unknown,
  input:unknown
){

  requireProductionGroupManagement();

  const groupId=BigInt(
    communityIdSchema.parse(groupInput)
  );

  const query=memberQuerySchema.parse(input);
  const window=buildCommunityPageWindow(query);

  try{

    return await getPrismaClient().$transaction(async tx=>{

      const admin=await requireModerationTransactionAuthorization(tx,actor);

      const group=await tx.community_groups.findFirst({
        where:{id:groupId,deleted_at:null},
        select:{owner_id:true}
      });

      if(!group){
        throw new CommunityError('NOT_FOUND');
      }

      const exact=query.q
        ?communityIdSchema.safeParse(query.q)
        :null;

      const rows=await tx.group_members.findMany({
        where:{
          group_id:groupId,
          ...(window.beforeId===null?{}:{
            id:{lt:window.beforeId}
          }),
          ...(query.q?{
            OR:[
              ...(exact?.success?[
                {user_id:BigInt(exact.data)}
              ]:[]),
              {
                users_group_members_user_idTousers:{
                  is:{
                    user_profiles:{
                      is:{
                        profile_visibility:'PUBLIC',
                        display_name:{contains:query.q}
                      }
                    }
                  }
                }
              }
            ]
          }:{})
        },
        select:{
          id:true,
          user_id:true,
          role:true,
          status:true,
          updated_at:true,
          users_group_members_user_idTousers:{
            select:{
              user_profiles:{
                select:{
                  display_name:true,
                  profile_visibility:true
                }
              }
            }
          }
        },
        orderBy:{id:'desc'},
        take:window.take
      });

      const page=finishCommunityPage(rows,query,r=>r.id);

      await requireModerationTransactionAuthorization(tx,actor);
      requireProductionGroupManagement();

      return {
        items:page.items.map(r=>{

          const profile=
            r.users_group_members_user_idTousers.user_profiles;

          return {
            id:String(r.id),
            userId:String(r.user_id),
            name:profile?.profile_visibility==='PUBLIC'
              ?profile.display_name
              :'Thành viên #'+String(r.user_id),
            role:r.role,
            status:r.status,
            updatedAt:r.updated_at.toISOString(),
            canRemove:
              r.role==='MEMBER'&&
              r.status==='ACTIVE'&&
              r.user_id!==group.owner_id&&
              r.user_id!==admin
          };
        }),
        nextCursor:page.nextCursor
      };

    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable"});

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}

export async function removeAdminGroupMember(
  actor:CommunityActor,
  groupInput:unknown,
  memberInput:unknown,
  input:unknown
){

  gate(true);

  const groupId=BigInt(
    communityIdSchema.parse(groupInput)
  );

  const memberId=BigInt(
    communityIdSchema.parse(memberInput)
  );

  const body=removeMemberSchema.parse(input);

  if(BigInt(body.confirmId)!==memberId){
    throw new CommunityError('INVALID_REQUEST_BODY');
  }

  try{

    return await getPrismaClient().$transaction(async tx=>{

      const admin=await requireModerationTransactionAuthorization(tx,actor);

      await tx.$queryRaw`
        SELECT id
        FROM community_groups
        WHERE id=${groupId}
        FOR UPDATE
      `;

      const group=await tx.community_groups.findFirst({
        where:{id:groupId,deleted_at:null},
        select:{owner_id:true}
      });

      const member=await tx.group_members.findFirst({
        where:{id:memberId,group_id:groupId},
        select:{
          id:true,
          user_id:true,
          role:true,
          status:true,
          updated_at:true
        }
      });

      if(!group||!member){
        throw new CommunityError('NOT_FOUND');
      }

      if(
        member.role!=='MEMBER'||
        member.status!=='ACTIVE'||
        member.user_id===group.owner_id||
        member.user_id===admin
      ){
        throw new CommunityError('FORBIDDEN');
      }

      if(
        member.updated_at.toISOString()!==body.expectedUpdatedAt
      ){
        throw new CommunityError('CONFLICT');
      }

      // Do not erase an active restriction to bypass group policy.
      const restrictions=await tx.group_member_restrictions.count({
        where:{
          group_id:groupId,
          user_id:member.user_id,
          revoked_at:null,
          expires_at:{gt:new Date()}
        }
      });

      if(restrictions){
        throw new CommunityError('CONFLICT');
      }

      await tx.group_invitations.deleteMany({
        where:{
          group_id:groupId,
          invitee_id:member.user_id,
          status:'PENDING'
        }
      });

      const removed=await tx.group_members.deleteMany({
        where:{
          id:memberId,
          group_id:groupId,
          role:'MEMBER',
          status:'ACTIVE',
          updated_at:member.updated_at
        }
      });

      if(removed.count!==1){
        throw new CommunityError('CONFLICT');
      }

      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:'COMMUNITY_GROUP',
          entity_id:groupId,
          action:'ADMIN_GROUP_MEMBER_HARD_DELETE',
          details:{
            userId:String(member.user_id)
          }
        }
      });

      await requireModerationTransactionAuthorization(tx,actor);
      gate(true);

      return {
        id:String(memberId),
        status:'DELETED'
      };

    },{isolationLevel:'Serializable'});

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}
