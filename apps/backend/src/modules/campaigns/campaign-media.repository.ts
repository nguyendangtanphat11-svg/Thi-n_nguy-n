// ORG-UI.06.2 - Campaign media repository

import type {
  Prisma
} from '../../generated/prisma/client.js';

import {
  CommunityError
} from '../../errors/community.error.js';

import {
  createMediaReadRepository
} from '../media/media.repository.js';

import {
  profileTransaction,
  lockOrganization,
  ownerMember
} from '../organizations/profile.repository.js';

import type {
  CommunityActor
} from '../community/community.types.js';

import {
  isCurrentVerification
} from '../organizations/foundation.policy.js';

export const CAMPAIGN_COVER_SLOT=0;

export const CAMPAIGN_ALBUM_LIMIT=8;

export function validCampaignMediaSlot(
  slot:number
):boolean{

  return Number.isInteger(slot)&&

    slot>=CAMPAIGN_COVER_SLOT&&

    slot<=CAMPAIGN_ALBUM_LIMIT;

}

// Resolve authorized private draft context.
// Never accept owner IDs from request payloads.

export async function requireDraftMediaContext(

  tx:Prisma.TransactionClient,

  userId:bigint,

  organizationId:bigint,

  campaignId:bigint

){

  const org=await lockOrganization(
    tx,
    organizationId
  );

  await ownerMember(
    tx,
    organizationId,
    userId
  );

  if(
    org.created_by!==userId||
    org.status!=='APPROVED'
  ){

    throw new CommunityError('FORBIDDEN');

  }

  if(org.area_id===null){

    throw new CommunityError('CONFLICT');

  }

  const area=await tx.administrative_areas
    .findFirst({

      where:{
        id:org.area_id,
        is_active:true
      },

      select:{id:true}

    });

  const verification=await tx.organization_verifications
    .findFirst({

      where:{
        organization_id:organizationId
      },

      orderBy:{
        id:'desc'
      },

      select:{
        status:true,
        reviewed_at:true,
        expires_at:true,
        review_note:true
      }

    });

  if(
    !area||
    !verification||
    (
      verification.review_note==='LOCAL_DEVELOPMENT_TEST'&&
      process.env.NODE_ENV!=='development'
    )||
    !isCurrentVerification({

      status:verification.status,

      reviewedAt:verification.reviewed_at,

      expiresAt:verification.expires_at

    },new Date())
  ){

    throw new CommunityError('FORBIDDEN');

  }

  const locks=await tx.$queryRaw<
    {id:bigint}[]
  >`

    SELECT id
    FROM campaigns
    WHERE id=${campaignId}
      AND organization_id=${organizationId}
    FOR UPDATE

  `;

  if(locks.length!==1){

    throw new CommunityError('NOT_FOUND');

  }

  const campaign=await tx.campaigns
    .findFirst({

      where:{

        id:campaignId,

        organization_id:organizationId

      },

      select:{

        id:true,

        status:true,

        updated_at:true,

        campaign_verifications:{

          select:{id:true},

          take:1

        }

      }

    });

  if(!campaign){

    throw new CommunityError('NOT_FOUND');

  }

  if(
    campaign.status!=='PENDING'||
    campaign.campaign_verifications.length
  ){

    throw new CommunityError('CONFLICT');

  }

  return campaign;

}

// Internal lookup for the next attachment service.
// Storage bytes must be verified outside transactions.

export async function prepareCampaignMediaAttachment(

  actor:CommunityActor,

  organizationId:bigint,

  campaignId:bigint,

  mediaId:bigint,

  slot:number

){

  if(!validCampaignMediaSlot(slot)){

    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );

  }

  return profileTransaction(
    actor,
    async(tx,p)=>{

      const campaign=
        await requireDraftMediaContext(

          tx,

          p.userId,

          organizationId,

          campaignId

        );

      const candidate=
        await createMediaReadRepository(tx)
          .findOwnedUnattachedCandidate(

            mediaId,

            p.userId,

            'COVER'

          );

      if(
        !candidate||
        !['image/jpeg','image/png'].includes(
          candidate.metadata.mime_type
        )
      ){

        throw new CommunityError(
          'MEDIA_UNAVAILABLE'
        );

      }

      return {

        userId:p.userId,

        campaign,

        candidate,

        slot

      };

    }
  );

}

// Private draft image listing.
// No storage keys or file paths returned.

export async function listCampaignDraftMedia(

  actor:CommunityActor,

  organizationId:bigint,

  campaignId:bigint

){

  return profileTransaction(
    actor,
    async(tx,p)=>{

      const campaign=
        await requireDraftMediaContext(

          tx,

          p.userId,

          organizationId,

          campaignId

        );

      const links=await tx.campaign_media
        .findMany({

          where:{
            campaign_id:campaignId
          },

          orderBy:{
            sort_order:'asc'
          },

          select:{

            media_id:true,

            sort_order:true

          }

        });

      if(links.length>9){

        throw new CommunityError('CONFLICT');

      }

      const repo=createMediaReadRepository(tx);

      const items=[];

      for(const link of links){

        if(
          !validCampaignMediaSlot(
            link.sort_order
          )
        ){

          throw new CommunityError('CONFLICT');

        }

        const candidate=
          await repo.findCampaignMediaCandidate(

            link.media_id,

            campaignId,

            p.userId,

            link.sort_order

          );

        if(!candidate){

          throw new CommunityError(
            'MEDIA_UNAVAILABLE'
          );

        }

        items.push({

          mediaId:String(link.media_id),

          sortOrder:link.sort_order,

          kind:link.sort_order===0

            ?'COVER' as const

            :'ALBUM' as const

        });

      }

      return {

        campaignId:String(campaignId),

        updatedAt:campaign.updated_at
          .toISOString(),

        items

      };

    }
  );

}