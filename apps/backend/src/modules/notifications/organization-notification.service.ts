import type {Prisma} from '../../generated/prisma/client.js';
import {insertNotification} from './notification.repository.js';
import {isCurrentVerification} from '../organizations/foundation.policy.js';

type Tx=Prisma.TransactionClient;

const notificationType='ORG_CAMPAIGN_STARTED';

const verificationSelect={
  status:true,
  reviewed_at:true,
  expires_at:true,
  review_note:true
} as const;

type Verification={
  status:string;
  reviewed_at:Date|null;
  expires_at:Date|null;
  review_note:string|null;
};

function current(
  value:Verification|undefined,
  now:Date
){
  if(!value)return false;

  if(
    value.review_note==='LOCAL_DEVELOPMENT_TEST'&&
    process.env.NODE_ENV!=='development'
  ){
    return false;
  }

  return isCurrentVerification({
    status:value.status,
    reviewedAt:value.reviewed_at,
    expiresAt:value.expires_at
  },now);
}

/**
 * Internal business event.
 * Called inside the campaign activation transaction.
 * Never exposed as a notification creation endpoint.
 */
export async function recordOrganizationCampaignStarted(
  tx:Tx,
  organizationId:bigint,
  campaignId:bigint,
  actorId:bigint
):Promise<void>{

  if(
    process.env.ORGANIZATION_PUBLIC_DIRECTORY_ENABLED!=='true'
  )return;

  const now=new Date();

  const campaign=await tx.campaigns.findFirst({
    where:{
      id:campaignId,
      organization_id:organizationId,
      status:'ACTIVE',
      starts_at:{lte:now},
      ends_at:{gt:now},
      administrative_areas:{is_active:true},
      campaign_categories:{is_active:true},
      organizations:{
        status:'APPROVED',
        administrative_areas:{is_active:true}
      }
    },
    select:{
      id:true,
      area_id:true,
      campaign_verifications:{
        orderBy:{id:'desc'},
        take:1,
        select:verificationSelect
      },
      organizations:{
        select:{
          id:true,
          created_by:true,
          area_id:true,
          organization_verifications:{
            orderBy:{id:'desc'},
            take:1,
            select:verificationSelect
          }
        }
      }
    }
  });

  if(
    !campaign||
    campaign.area_id===null||
    campaign.area_id!==campaign.organizations.area_id||
    !current(campaign.campaign_verifications[0],now)||
    !current(
      campaign.organizations.organization_verifications[0],
      now
    )
  ){
    return;
  }

  const ownerId=campaign.organizations.created_by;

  const followers=await tx.$queryRaw<
    {user_id:bigint}[]
  >`

    SELECT f.user_id

    FROM organization_followers f

    INNER JOIN users u
      ON u.id=f.user_id

    WHERE f.organization_id=${organizationId}

      AND f.user_id<>${actorId}

      AND f.user_id<>${ownerId}

      AND u.status='ACTIVE'

      AND u.deleted_at IS NULL

      AND u.email_verified_at IS NOT NULL

    ORDER BY f.user_id ASC
  `;

  for(const follower of followers){

    const uid=follower.user_id;

    const eligible=await tx.users.findFirst({
      where:{
        id:uid,
        status:'ACTIVE',
        deleted_at:null,
        email_verified_at:{not:null},
        user_roles_user_roles_user_idTousers:{
          none:{
            roles:{
              is:{
                code:'ADMIN',
                is_active:true
              }
            }
          }
        }
      },
      select:{id:true}
    });

    if(!eligible)continue;

    const blocked=await tx.user_blocks.findFirst({
      where:{
        OR:[
          {blocker_id:actorId,blocked_id:uid},
          {blocker_id:uid,blocked_id:actorId},
          {blocker_id:ownerId,blocked_id:uid},
          {blocker_id:uid,blocked_id:ownerId}
        ]
      },
      select:{id:true}
    });

    if(blocked)continue;

    // Additional protection against duplicate events.
    const existing=await tx.notifications.findFirst({
      where:{
        user_id:uid,
        type:notificationType,
        payload:{
          path:'$.campaignId',
          equals:String(campaignId)
        }
      },
      select:{id:true}
    });

    if(existing)continue;

    await insertNotification(tx,{
      userId:uid,
      type:notificationType,
      title:'Chiến dịch thiện nguyện mới',
      body:'Một tổ chức bạn đang theo dõi vừa bắt đầu chiến dịch mới.',
      payload:{
        organizationId:String(organizationId),
        campaignId:String(campaignId)
      }
    });
  }
}