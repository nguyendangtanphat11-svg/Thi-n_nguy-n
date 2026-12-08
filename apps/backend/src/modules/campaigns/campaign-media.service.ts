// ORG-UI.06.3 - Private campaign media API

import {z} from 'zod';

import type {
  CommunityActor
} from '../community/community.types.js';

import {
  CommunityError
} from '../../errors/community.error.js';

import {
  profileTransaction,
  assertOne
} from '../organizations/profile.repository.js';

import {
  organizationIdSchema
} from '../organizations/foundation.validator.js';

import {
  createMediaReadRepository
} from '../media/media.repository.js';

import {
  readVerifiedCommunityBytes
} from '../media/media-storage.service.js';

import {
  sameMediaAccessSnapshot
} from '../media/media-access.policy.js';

import {
  requireMediaUploadEnabled
} from '../media/media-write.config.js';

import {
  auditCampaign
} from './campaign.repository.js';

import {
  requireDraftMediaContext,
  prepareCampaignMediaAttachment
} from './campaign-media.repository.js';

const slotSchema=z.string()
  .regex(/^[0-8]$/)
  .transform(Number);

const patchSchema=z.strictObject({

  mediaId:organizationIdSchema.nullable(),

  expectedUpdatedAt:z.iso.datetime({
    precision:3
  })

});

function requireDevelopment(){

  if(process.env.NODE_ENV!=='development'){

    throw new CommunityError('FORBIDDEN');

  }

}

function unavailable():never{

  throw new CommunityError('MEDIA_UNAVAILABLE');

}

// ==========================================
// ADD / REPLACE / REMOVE IMAGE
// ==========================================

export async function updateCampaignMedia(

  actor:CommunityActor,

  orgId:bigint,

  campaignId:bigint,

  slotInput:unknown,

  input:unknown

){

  requireDevelopment();

  requireMediaUploadEnabled();

  const slot=slotSchema.parse(slotInput);

  const x=patchSchema.parse(input);

  const mediaId=x.mediaId===null

    ?null

    :BigInt(x.mediaId);

  const before=mediaId===null

    ?null

    :await prepareCampaignMediaAttachment(

      actor,

      orgId,

      campaignId,

      mediaId,

      slot

    );

  if(before){

    if(
      before.campaign.updated_at.toISOString()
      !==x.expectedUpdatedAt
    ){

      throw new CommunityError('CONFLICT');

    }

    // Verify actual storage bytes outside DB transaction.

    await readVerifiedCommunityBytes(
      before.candidate
    );

  }

  return profileTransaction(actor,async(tx,p)=>{

    requireDevelopment();

    requireMediaUploadEnabled();

    const campaign=
      await requireDraftMediaContext(

        tx,

        p.userId,

        orgId,

        campaignId

      );

    if(
      campaign.updated_at.toISOString()
      !==x.expectedUpdatedAt
    ){

      throw new CommunityError('CONFLICT');

    }

    const repo=createMediaReadRepository(tx);

    const old=await tx.campaign_media.findUnique({

      where:{

        campaign_id_sort_order:{

          campaign_id:campaignId,

          sort_order:slot

        }

      },

      select:{
        media_id:true
      }

    });

    if(mediaId!==null){

      const fresh=
        await repo.findOwnedUnattachedCandidate(

          mediaId,

          p.userId,

          'COVER'

        );

      if(
        !before||
        before.userId!==p.userId||
        !fresh||
        !sameMediaAccessSnapshot(
          before.candidate,
          fresh
        )
      ){

        return unavailable();

      }

    }

    if(mediaId===null&&!old){

      throw new CommunityError('CONFLICT');

    }

    // Remove only the relationship.
    // Do not delete physical media files.

    if(old){

      assertOne(

        await tx.$executeRaw`

          DELETE FROM campaign_media

          WHERE campaign_id=${campaignId}

            AND sort_order=${slot}

            AND media_id=${old.media_id}

        `

      );

    }

    if(mediaId!==null){

      assertOne(

        await tx.$executeRaw`

          INSERT INTO campaign_media (

            campaign_id,

            media_id,

            sort_order

          )

          VALUES (

            ${campaignId},

            ${mediaId},

            ${slot}

          )

        `

      );

      const linked=
        await repo.findCampaignMediaCandidate(

          mediaId,

          campaignId,

          p.userId,

          slot

        );

      if(
        !linked||
        !before||
        !sameMediaAccessSnapshot(
          before.candidate,
          linked
        )
      ){

        return unavailable();

      }

    }

    const nextDate=new Date(

      Math.max(

        Date.now(),

        campaign.updated_at.getTime()+1

      )

    );

    assertOne(

      await tx.$executeRaw`

        UPDATE campaigns

        SET updated_at=${nextDate}

        WHERE id=${campaignId}

          AND organization_id=${orgId}

          AND status='PENDING'

          AND updated_at=${campaign.updated_at}

      `

    );

    await auditCampaign(

      tx,

      p.userId,

      orgId,

      campaignId,

      'EDIT'

    );

    return {

      campaignId:String(campaignId),

      mediaId:mediaId?.toString()??null,

      sortOrder:slot,

      updatedAt:nextDate.toISOString()

    };

  });

}

// ==========================================
// AUTHORIZED IMAGE LOOKUP
// ==========================================

async function loadImage(

  actor:CommunityActor,

  orgId:bigint,

  campaignId:bigint,

  slot:number

){

  return profileTransaction(actor,async(tx,p)=>{

    requireDevelopment();

    const campaign=
      await requireDraftMediaContext(

        tx,

        p.userId,

        orgId,

        campaignId

      );

    const link=await tx.campaign_media.findUnique({

      where:{

        campaign_id_sort_order:{

          campaign_id:campaignId,

          sort_order:slot

        }

      },

      select:{
        media_id:true
      }

    });

    if(!link)return null;

    const candidate=
      await createMediaReadRepository(tx)
        .findCampaignMediaCandidate(

          link.media_id,

          campaignId,

          p.userId,

          slot

        );

    if(!candidate){

      return unavailable();

    }

    return {

      candidate,

      userId:p.userId,

      version:campaign.updated_at.toISOString()

    };

  });

}

// ==========================================
// READ PRIVATE IMAGE
// ==========================================

export async function readCampaignMedia(

  actor:CommunityActor,

  orgId:bigint,

  campaignId:bigint,

  slotInput:unknown

){

  requireDevelopment();

  const slot=slotSchema.parse(slotInput);

  const before=await loadImage(

    actor,

    orgId,

    campaignId,

    slot

  );

  if(!before){

    return {

      mediaId:null,

      sortOrder:slot

    };

  }

  const bytes=await readVerifiedCommunityBytes(
    before.candidate
  );

  const after=await loadImage(

    actor,

    orgId,

    campaignId,

    slot

  );

  if(
    !after||
    before.userId!==after.userId||
    before.version!==after.version||
    !sameMediaAccessSnapshot(
      before.candidate,
      after.candidate
    )
  ){

    return unavailable();

  }

  return {

    mediaId:String(after.candidate.facts.id),

    sortOrder:slot,

    mimeType:after.candidate.metadata.mime_type,

    imageBase64:bytes.toString('base64')

  };

}