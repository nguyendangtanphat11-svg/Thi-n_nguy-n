import type {Prisma} from '../../generated/prisma/client.js';
import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {communityIdSchema,communityPageQuerySchema} from '../community/community.validator.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {requireModerationTransactionAuthorization} from './moderation.authorization.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';
import {campaignAdminSuspensionEnabled} from '../campaigns/campaign-http.config.js';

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
  status:z.string().trim().min(1).max(30).optional()
});

const kindSchema=z.enum(['organizations','campaigns']);

const manageSchema=z.discriminatedUnion('action',[
  z.strictObject({
    action:z.literal('EDIT'),
    updatedAt:z.string(),
    name:z.string().trim().min(1).max(200),
    description:z.string().trim().max(10000)
  }),
  z.strictObject({
    action:z.literal('DELETE'),
    updatedAt:z.string(),
    confirmId:communityIdSchema
  })
]);

const organizationCounts={
  campaigns:true,
  organization_members:true,
  organization_followers:true,
  organization_verifications:true,
  donation_resources:true,
  locations:true,
  posts:true,
  support_assignments:true,
  support_pledges:true,
  volunteer_tasks:true
} as const;

const campaignCounts={
  ai_classifications:true,
  campaign_demo_donations:true,
  campaign_demo_expenses:true,
  campaign_demo_referrals:true,
  campaign_demo_volunteers:true,
  campaign_media:true,
  campaign_members:true,
  campaign_reports:true,
  campaign_updates:true,
  campaign_verifications:true,
  moderation_logs:true,
  reports:true,
  volunteer_tasks:true
} as const;

function organizationBlocked(
  c:Record<keyof typeof organizationCounts,number>
){
  return Object.entries(c).some(
    ([key,value])=>
      key!=='organization_members'&&
      key!=='organization_followers'&&
      key!=='organization_verifications'&&
      key!=='campaigns'&&
      value>0
  );
}

function campaignBlocked(
  c:Record<keyof typeof campaignCounts,number>
){
  return Object.entries(c).some(
    ([key,value])=>
      key!=='campaign_media'&&
      key!=='campaign_verifications'&&
      key!=='ai_classifications'&&
      value>0
  );
}

async function deleteEligibleCampaign(
  tx:Prisma.TransactionClient,
  id:bigint
){

  await tx.$queryRaw`
    SELECT id FROM campaigns WHERE id=${id} FOR UPDATE
  `;

  const row=await tx.campaigns.findUnique({
    where:{id},
    select:{_count:{select:campaignCounts}}
  });

  if(!row||campaignBlocked(row._count)){
    throw new CommunityError('CONFLICT');
  }

  const verificationIds=(
    await tx.campaign_verifications.findMany({
      where:{campaign_id:id},
      select:{id:true}
    })
  ).map(v=>v.id);

  const appeals=await tx.appeals.count({
    where:{
      audit_logs:{
        is:{
          OR:[
            {entity_type:'CAMPAIGN',entity_id:id},
            {
              entity_type:{in:['CAMPAIGN_VERIFICATION','VERIFICATION']},
              entity_id:{in:verificationIds}
            }
          ]
        }
      }
    }
  });

  if(appeals){
    throw new CommunityError('CONFLICT');
  }

  await tx.verification_documents.deleteMany({
    where:{
      campaign_verification_id:{in:verificationIds}
    }
  });

  await tx.campaign_verifications.deleteMany({
    where:{campaign_id:id}
  });

  await tx.ai_classifications.deleteMany({
    where:{campaign_id:id}
  });

  await tx.campaign_contribution_config.deleteMany({
    where:{campaign_id:id}
  });

  await tx.campaign_media.deleteMany({
    where:{campaign_id:id}
  });

  await tx.campaigns.delete({
    where:{id}
  });
}

// PROD-02.12B.4
function requireProductionOrganizationManagementRead(): void {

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

export async function listAdminOrganizationRecords(
  actor:CommunityActor,
  kindInput:unknown,
  input:unknown
){

  requireProductionOrganizationManagementRead();

  const kind=kindSchema.parse(kindInput);
  const query=listSchema.parse(input);
  const window=buildCommunityPageWindow(query);

  try{

    return await getPrismaClient().$transaction(async tx=>{

      await requireModerationTransactionAuthorization(tx,actor); requireProductionOrganizationManagementRead();

      const exact=query.q
        ?communityIdSchema.safeParse(query.q)
        :null;

      const base={
        ...(query.status?{status:query.status}:{}),
        ...(window.beforeId===null?{}:{
          id:{lt:window.beforeId}
        })
      };

      if(kind==='organizations'){

        const rows=await tx.organizations.findMany({
          where:{
            ...base,
            ...(query.q?{
              OR:[
                {name:{contains:query.q}},
                ...(exact?.success?[
                  {id:BigInt(exact.data)}
                ]:[])
              ]
            }:{})
          },
          select:{
            id:true,
            name:true,
            description:true,
            status:true,
            updated_at:true,
            _count:{select:organizationCounts}
          },
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(rows,query,r=>r.id);

        await requireModerationTransactionAuthorization(tx,actor); requireProductionOrganizationManagementRead();

        return {
          items:page.items.map(r=>({
            id:String(r.id),
            name:r.name,
            description:r.description??'',
            status:r.status,
            owner:'',
            updatedAt:r.updated_at.toISOString(),
            counts:{
              campaigns:r._count.campaigns,
              members:r._count.organization_members,
              followers:r._count.organization_followers
            },
            canDelete:!organizationBlocked(r._count)
          })),
          nextCursor:page.nextCursor
        };
      }

      const rows=await tx.campaigns.findMany({
        where:{
          ...base,
          ...(query.q?{
            OR:[
              {title:{contains:query.q}},
              {organizations:{is:{name:{contains:query.q}}}},
              ...(exact?.success?[
                {id:BigInt(exact.data)}
              ]:[])
            ]
          }:{})
        },
        select:{
          id:true,
          organization_id:true,
          title:true,
          description:true,
          status:true,
          updated_at:true,
          organizations:{select:{name:true}},
          _count:{select:campaignCounts}
        },
        orderBy:{id:'desc'},
        take:window.take
      });

      const page=finishCommunityPage(rows,query,r=>r.id);

      await requireModerationTransactionAuthorization(tx,actor); requireProductionOrganizationManagementRead();

      const official=process.env.NODE_ENV==='production';
      const moderatorCanSuspend=campaignAdminSuspensionEnabled(process.env)&&actor.kind==='AUTHENTICATED'&&
        actor.principal.permissions.includes('verification.review');
      return {
        items:page.items.map(r=>({
          id:String(r.id),
          organizationId:String(r.organization_id),
          name:r.title,
          description:r.description,
          status:r.status,
          owner:r.organizations.name,
          updatedAt:r.updated_at.toISOString(),
          counts:{
            ...(official?{registrations:r._count.campaign_members}:{
              donations:r._count.campaign_demo_donations,
              volunteers:r._count.campaign_demo_volunteers
            }),
            reports:r._count.campaign_reports,
            media:r._count.campaign_media
          },
          canSuspend:moderatorCanSuspend&&['ACTIVE','APPROVED'].includes(r.status),
          canDelete:!campaignBlocked(r._count)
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

export async function manageAdminOrganizationRecord(
  actor:CommunityActor,
  kindInput:unknown,
  idInput:unknown,
  input:unknown
){

  if (process.env.NODE_ENV === "production") {
    requireProd032Admin(true);
  } else {
    gate(true);
  }

  const kind=kindSchema.parse(kindInput);
  const id=BigInt(communityIdSchema.parse(idInput));
  const body=manageSchema.parse(input);

  if (
    process.env.NODE_ENV === "production" &&
    body.action !== "EDIT"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }

  if(body.action==='DELETE'&&BigInt(body.confirmId)!==id){
    throw new CommunityError('INVALID_REQUEST_BODY');
  }

  try{

    return await getPrismaClient().$transaction(async tx=>{

      const admin=await requireModerationTransactionAuthorization(tx,actor);

      const entity=kind==='organizations'
        ?'ORGANIZATION'
        :'CAMPAIGN';

      if(kind==='organizations'){

        await tx.$queryRaw`
          SELECT id FROM organizations
          WHERE id=${id} FOR UPDATE
        `;

        const row=await tx.organizations.findUnique({
          where:{id},
          select:{
            name:true,
            status:true,
            updated_at:true,
            _count:{select:organizationCounts}
          }
        });

        if(!row)throw new CommunityError('NOT_FOUND');

        if(row.updated_at.toISOString()!==body.updatedAt){
          throw new CommunityError('CONFLICT');
        }

        if(body.action==='EDIT'){

          if (
            process.env.NODE_ENV === "production" &&
            row.status === "APPROVED" &&
            row.name !== body.name
          ) {
            throw new CommunityError("CONFLICT");
          }

          await tx.organizations.update({
            where:{id},
            data:{
              name:body.name,
              description:body.description||null,
              updated_at:new Date(
                Math.max(Date.now(),row.updated_at.getTime()+1000)
              )
            }
          });

        }else{

          if(organizationBlocked(row._count)){
            throw new CommunityError('CONFLICT');
          }

          const appeals=await tx.appeals.count({
            where:{
              audit_logs:{
                is:{
                  entity_type:entity,
                  entity_id:id
                }
              }
            }
          });

          if(appeals)throw new CommunityError('CONFLICT');

          const verificationIds=(
            await tx.organization_verifications.findMany({
              where:{organization_id:id},
              select:{id:true}
            })
          ).map(v=>v.id);

          const verificationAppeals=await tx.appeals.count({
            where:{
              audit_logs:{
                is:{
                  entity_type:{
                    in:['ORGANIZATION_VERIFICATION','VERIFICATION']
                  },
                  entity_id:{in:verificationIds}
                }
              }
            }
          });

          if(verificationAppeals){
            throw new CommunityError('CONFLICT');
          }

          const campaigns=await tx.campaigns.findMany({
            where:{organization_id:id},
            select:{id:true},
            orderBy:{id:'asc'},
            take:101
          });

          if(campaigns.length>100){
            throw new CommunityError('CONFLICT');
          }

          for(const campaign of campaigns){
            await deleteEligibleCampaign(tx,campaign.id);
          }

          await tx.verification_documents.deleteMany({
            where:{
              organization_verification_id:{in:verificationIds}
            }
          });

          await tx.organization_verifications.deleteMany({
            where:{organization_id:id}
          });

          await tx.organization_followers.deleteMany({
            where:{organization_id:id}
          });

          await tx.organization_members.deleteMany({
            where:{organization_id:id}
          });

          await tx.organizations.delete({
            where:{id}
          });
        }

      }else{

        await tx.$queryRaw`
          SELECT id FROM campaigns
          WHERE id=${id} FOR UPDATE
        `;

        const row=await tx.campaigns.findUnique({
          where:{id},
          select:{
            updated_at:true,
            _count:{select:campaignCounts}
          }
        });

        if(!row)throw new CommunityError('NOT_FOUND');

        if(row.updated_at.toISOString()!==body.updatedAt){
          throw new CommunityError('CONFLICT');
        }

        if(body.action==='EDIT'){

          if(!body.description){
            throw new CommunityError('INVALID_REQUEST_BODY');
          }

          await tx.campaigns.update({
            where:{id},
            data:{
              title:body.name,
              description:body.description,
              updated_at:new Date(
                Math.max(Date.now(),row.updated_at.getTime()+1000)
              )
            }
          });

        }else{

          if(campaignBlocked(row._count)){
            throw new CommunityError('CONFLICT');
          }

          const appeals=await tx.appeals.count({
            where:{
              audit_logs:{
                is:{
                  entity_type:entity,
                  entity_id:id
                }
              }
            }
          });

          if(appeals)throw new CommunityError('CONFLICT');

          await deleteEligibleCampaign(tx,id);
        }
      }

      // Audit metadata only. No copy of deleted content.
      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:entity,
          entity_id:id,
          action:'ADMIN_'+entity+'_'
            +(body.action==='DELETE'?'HARD_DELETE':'EDIT')
        }
      });

      await requireModerationTransactionAuthorization(tx,actor);
      if (process.env.NODE_ENV === "production") {
    requireProd032Admin(true);
  } else {
    gate(true);
  }

      return {
        id:String(id),
        status:body.action==='DELETE'?'DELETED':'UPDATED'
      };

    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",timeout:15000});

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}

const detailQuerySchema=communityPageQuerySchema.extend({
  q:z.string().trim().min(1).max(100).optional()
});

export async function readAdminOrganizationDetail(
  actor:CommunityActor,
  kindInput:unknown,
  idInput:unknown,
  input:unknown
){

  requireProductionOrganizationManagementRead();

  const kind=kindSchema.parse(kindInput);
  const id=BigInt(communityIdSchema.parse(idInput));
  const query=detailQuerySchema.parse(input);
  const window=buildCommunityPageWindow(query);

  try{
    return await getPrismaClient().$transaction(async tx=>{

      const admin=await requireModerationTransactionAuthorization(tx,actor); requireProductionOrganizationManagementRead();

      if(kind==='organizations'){

        const org=await tx.organizations.findUnique({
          where:{id},
          select:{
            id:true,
            created_by:true,
            address:true,
            contact_email:true,
            contact_phone:true,
            created_at:true,
            administrative_areas:{select:{name:true}}
          }
        });

        if(!org)throw new CommunityError('NOT_FOUND');

        const exact=query.q
          ?communityIdSchema.safeParse(query.q)
          :null;

        const members=await tx.organization_members.findMany({
          where:{
            organization_id:id,
            ...(window.beforeId===null?{}:{
              id:{lt:window.beforeId}
            }),
            ...(query.q?{
              OR:[
                ...(exact?.success?[
                  {user_id:BigInt(exact.data)}
                ]:[]),
                {
                  users:{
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
            member_role:true,
            status:true,
            users:{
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

        const page=finishCommunityPage(
          members,query,r=>r.id
        );

        await requireModerationTransactionAuthorization(tx,actor); requireProductionOrganizationManagementRead();

        return {
          facts:[
            {label:'Người thành lập',value:'#'+String(org.created_by)},
            {label:'Địa chỉ',value:org.address??'Chưa cập nhật'},
            {label:'Email liên hệ',value:org.contact_email??'Chưa cập nhật'},
            {label:'Điện thoại tổ chức',value:org.contact_phone??'Chưa cập nhật'},
            {label:'Khu vực',value:org.administrative_areas?.name??'Chưa cập nhật'},
            {label:'Ngày thành lập trên hệ thống',value:org.created_at.toISOString()}
          ],
          items:page.items.map(r=>({
            id:String(r.id),
            userId:String(r.user_id),
            name:r.users.user_profiles?.profile_visibility==='PUBLIC'
              ?r.users.user_profiles.display_name
              :'Thành viên #'+String(r.user_id),
            role:r.member_role,
            status:r.status,
            canRemove:
              r.member_role==='MEMBER'&&
              r.status==='ACTIVE'&&
              r.user_id!==org.created_by&&
              r.user_id!==admin
          })),
          nextCursor:page.nextCursor
        };
      }

      const campaign=await tx.campaigns.findUnique({
        where:{id},
        select:{
          goal:true,
          address:true,
          starts_at:true,
          ends_at:true,
          organizations:{select:{name:true}},
          campaign_categories:{select:{name:true}},
          administrative_areas:{select:{name:true}},
          campaign_contribution_config:{
            select:{
              campaign_type:true,
              target_amount:true,
              target_volunteers:true,
              requirements:true
            }
          }
        }
      });

      if(!campaign){
        throw new CommunityError('NOT_FOUND');
      }

      const config=campaign.campaign_contribution_config;

      await requireModerationTransactionAuthorization(tx,actor); requireProductionOrganizationManagementRead();

      return {
        facts:[
          {label:'Tổ chức',value:campaign.organizations.name},
          {label:'Danh mục',value:campaign.campaign_categories.name},
          {label:'Mục tiêu',value:campaign.goal??'Chưa cập nhật'},
          {label:'Địa điểm',value:campaign.address??'Chưa cập nhật'},
          {label:'Khu vực',value:campaign.administrative_areas?.name??'Chưa cập nhật'},
          {label:'Bắt đầu',value:campaign.starts_at.toISOString()},
          {label:'Kết thúc',value:campaign.ends_at.toISOString()},
          {label:'Loại chiến dịch',value:config?.campaign_type??'Chưa cấu hình'},
          {label:'Mục tiêu ủng hộ',value:config?.target_amount?.toString()??'Không áp dụng'},
          {label:'Mục tiêu tình nguyện viên',value:config?.target_volunteers?.toString()??'Không áp dụng'},
          {label:'Yêu cầu tham gia',value:config?.requirements??'Không có'}
        ],
        items:[],
        nextCursor:null
      };

    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable"});

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}

const removeOrgMemberSchema=z.strictObject({
  confirmId:communityIdSchema,
  expectedStatus:z.literal('ACTIVE'),
  expectedRole:z.literal('MEMBER')
});

export async function removeAdminOrganizationMember(
  actor:CommunityActor,
  orgInput:unknown,
  memberInput:unknown,
  input:unknown
){

  gate(true);

  const orgId=BigInt(communityIdSchema.parse(orgInput));
  const memberId=BigInt(communityIdSchema.parse(memberInput));
  const body=removeOrgMemberSchema.parse(input);

  if(BigInt(body.confirmId)!==memberId){
    throw new CommunityError('INVALID_REQUEST_BODY');
  }

  try{
    return await getPrismaClient().$transaction(async tx=>{

      const admin=await requireModerationTransactionAuthorization(tx,actor);

      await tx.$queryRaw`
        SELECT id FROM organizations
        WHERE id=${orgId}
        FOR UPDATE
      `;

      const org=await tx.organizations.findUnique({
        where:{id:orgId},
        select:{created_by:true}
      });

      const member=await tx.organization_members.findFirst({
        where:{id:memberId,organization_id:orgId},
        select:{
          user_id:true,
          status:true,
          member_role:true
        }
      });

      if(!org||!member){
        throw new CommunityError('NOT_FOUND');
      }

      if(
        member.member_role!=='MEMBER'||
        member.status!=='ACTIVE'||
        member.user_id===org.created_by||
        member.user_id===admin
      ){
        throw new CommunityError('FORBIDDEN');
      }

      const deleted=await tx.organization_members.deleteMany({
        where:{
          id:memberId,
          organization_id:orgId,
          user_id:member.user_id,
          member_role:body.expectedRole,
          status:body.expectedStatus
        }
      });

      if(deleted.count!==1){
        throw new CommunityError('CONFLICT');
      }

      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:'ORGANIZATION',
          entity_id:orgId,
          action:'ADMIN_ORG_MEMBER_HARD_DELETE',
          details:{memberId:String(memberId)}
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

// PROD-03.2A
function requireProd032Admin(write = false): void {

  if (
    process.env.NODE_ENV !== "production" ||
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
