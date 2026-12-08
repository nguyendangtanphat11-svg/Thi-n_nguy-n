// ORG-SIMPLE.04.2.2C

import {z} from 'zod';
import type {Prisma} from '../../generated/prisma/client.js';
import type {CommunityActor} from '../community/community.types.js';
import type {PrincipalFacts} from '../organizations/foundation.types.js';

import {CommunityError} from '../../errors/community.error.js';

import {
  profileTransaction,
  ownerMember,
  assertOne
} from '../organizations/profile.repository.js';

import {organizationIdSchema}
  from '../organizations/foundation.validator.js';

import {
  managedContext,
  managedCampaign,
  assertDraftEligible,
  auditCampaign
} from './campaign.repository.js';

import {canEditUnsubmittedCampaign}
  from './campaign-draft.policy.js';

import {createMediaReadRepository}
  from '../media/media.repository.js';

import {requireMediaUploadEnabled}
  from '../media/media-write.config.js';

import {sameMediaAccessSnapshot,sameMediaStorageSnapshot}
  from '../media/media-access.policy.js';

import {readVerifiedCommunityBytes}
  from '../media/media-storage.service.js';

export const gallerySlotSchema=z.string()
  .regex(/^[0-8]$/)
  .transform(Number);

const patchSchema=z.strictObject({
  mediaId:organizationIdSchema.nullable(),
  expectedUpdatedAt:z.iso.datetime({precision:3})
});

async function context(
  tx:Prisma.TransactionClient,
  p:PrincipalFacts,
  orgId:bigint,
  campaignId:bigint
){

  const c=await managedContext(tx,p,orgId);

  await ownerMember(tx,orgId,p.userId);

  if(c.row.created_by!==p.userId||
     c.row.status!=='APPROVED'){
    throw new CommunityError('FORBIDDEN');
  }

  const locked=await tx.$queryRaw<{id:bigint}[]>`
    SELECT id FROM campaigns
    WHERE id=${campaignId}
      AND organization_id=${orgId}
    FOR UPDATE
  `;

  if(locked.length!==1){
    throw new CommunityError('NOT_FOUND');
  }

  const row=await managedCampaign(
    tx,orgId,campaignId
  );

  const verification=
    await tx.campaign_verifications.findFirst({
      where:{campaign_id:campaignId},
      select:{id:true}
    });

  if(
    !canEditUnsubmittedCampaign(
      row.status,Boolean(verification)
    )||
    row.area_id===null
  ){
    throw new CommunityError('FORBIDDEN');
  }

  await assertDraftEligible(tx,p,c,{
    categoryId:String(row.category_id),
    areaId:String(row.area_id),
    startsAt:row.starts_at.toISOString(),
    endsAt:row.ends_at.toISOString()
  });

  return row;
}

async function findSlot(
  tx:Prisma.TransactionClient,
  campaignId:bigint,
  slot:number
){
  return tx.campaign_media.findFirst({
    where:{
      campaign_id:campaignId,
      sort_order:slot
    },
    select:{media_id:true}
  });
}

export function listGallery(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint
){

  return profileTransaction(actor,async(tx,p)=>{

    const row=await context(
      tx,p,orgId,campaignId
    );

    const links=await tx.campaign_media.findMany({
      where:{campaign_id:campaignId},
      select:{sort_order:true},
      orderBy:{sort_order:'asc'},
      take:9
    });

    return {
      campaignId:String(campaignId),
      updatedAt:row.updated_at.toISOString(),
      items:links.map(link=>({
        slot:link.sort_order
      }))
    };
  });
}

export async function changeGallery(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  slot:number,
  input:unknown
){

  requireMediaUploadEnabled();

  const x=patchSchema.parse(input);

  const mediaId=x.mediaId===null
    ?null:BigInt(x.mediaId);

  const before=await profileTransaction(
    actor,async(tx,p)=>{

      const row=await context(
        tx,p,orgId,campaignId
      );

      if(row.updated_at.toISOString()!==
         x.expectedUpdatedAt){
        throw new CommunityError('CONFLICT');
      }

      const old=await findSlot(
        tx,campaignId,slot
      );

      const repo=createMediaReadRepository(tx);

      const candidate=mediaId===null?null:
        old?.media_id===mediaId
          ?await repo.findManagedCampaignImageCandidate(
            mediaId,campaignId,p.userId,slot
          )
          :await repo.findOwnedUnattachedCandidate(
            mediaId,p.userId,'COVER'
          );

      if(mediaId!==null&&!candidate){
        throw new CommunityError('MEDIA_UNAVAILABLE');
      }

      return {
        old:old?.media_id??null,
        candidate,
        ownerId:p.userId
      };

    }
  );

  if(before.candidate){
    await readVerifiedCommunityBytes(
      before.candidate
    );
  }

  return profileTransaction(actor,async(tx,p)=>{

    requireMediaUploadEnabled();

    const row=await context(
      tx,p,orgId,campaignId
    );

    const old=await findSlot(
      tx,campaignId,slot
    );

    if(
      p.userId!==before.ownerId||
      row.updated_at.toISOString()!==
        x.expectedUpdatedAt||
      (old?.media_id??null)!==before.old
    ){
      throw new CommunityError('CONFLICT');
    }

    const repo=createMediaReadRepository(tx);

    if(mediaId!==null){

      const fresh=old?.media_id===mediaId
        ?await repo.findManagedCampaignImageCandidate(
          mediaId,campaignId,p.userId,slot
        )
        :await repo.findOwnedUnattachedCandidate(
          mediaId,p.userId,'COVER'
        );

      if(!fresh||!before.candidate||
         !sameMediaAccessSnapshot(
           fresh,before.candidate
         )){
        throw new CommunityError('MEDIA_UNAVAILABLE');
      }
    }

    if(old&&old.media_id!==mediaId){
      assertOne(
        (await tx.campaign_media.deleteMany({
          where:{
            campaign_id:campaignId,
            sort_order:slot,
            media_id:old.media_id
          }
        })).count
      );
    }

    if(mediaId!==null){

      if(old?.media_id!==mediaId){

        await tx.campaign_media.create({
          data:{
            campaign_id:campaignId,
            media_id:mediaId,
            sort_order:slot
          }
        });

      }

      const linked=await repo
        .findManagedCampaignImageCandidate(
          mediaId,campaignId,p.userId,slot
        );

      if(!linked||!before.candidate||
         !sameMediaAccessSnapshot(
           linked,before.candidate
         )){
        throw new CommunityError('MEDIA_UNAVAILABLE');
      }

      // FIX-ORG-016-DIRECT
      // The owner explicitly attaches this image
      // to the campaign's public gallery.

      if(
        linked.facts.status==='PENDING'&&
        linked.facts.visibility==='PRIVATE'
      ){

        const published=await tx.media_files.updateMany({

          where:{
            id:mediaId,
            uploaded_by:p.userId,
            storage_key:linked.storage.key,
            deleted_at:null,

            status:'PENDING',
            visibility:'PRIVATE',

            mime_type:{
              in:['image/jpeg','image/png']
            },

            campaign_media:{
              is:{
                campaign_id:campaignId,
                sort_order:slot
              }
            },

            verification_documents:{none:{}},
            message_attachments:{none:{}},
            handover_media:{none:{}},
            post_media:{none:{}}

          },

          data:{
            status:'APPROVED',
            visibility:'PUBLIC'
          }

        });

        assertOne(published.count);

      }

      const publicImage=
        await repo.findPublicCampaignImageCandidate(
          mediaId,campaignId,slot
        );

      if(
        !publicImage||
        !sameMediaStorageSnapshot(
          linked,publicImage
        )
      ){

        throw new CommunityError('MEDIA_UNAVAILABLE');

      }
    }

    const version=new Date(Math.max(
      Date.now(),
      row.updated_at.getTime()+1
    ));

    assertOne(
      (await tx.campaigns.updateMany({
        where:{
          id:campaignId,
          organization_id:orgId,
          status:'PENDING',
          updated_at:row.updated_at
        },
        data:{updated_at:version}
      })).count
    );

    await auditCampaign(
      tx,p.userId,orgId,campaignId,'EDIT'
    );

    return {
      campaignId:String(campaignId),
      slot,
      mediaId:mediaId?.toString()??null,
      updatedAt:version.toISOString()
    };
  });
}

async function privateCandidate(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  slot:number
){

  return profileTransaction(actor,async(tx,p)=>{

    await context(tx,p,orgId,campaignId);

    const link=await findSlot(
      tx,campaignId,slot
    );

    if(!link){
      throw new CommunityError('NOT_FOUND');
    }

    const candidate=await createMediaReadRepository(tx)
      .findManagedCampaignImageCandidate(
        link.media_id,campaignId,p.userId,slot
      );

    if(!candidate){
      throw new CommunityError('NOT_FOUND');
    }

    return candidate;
  });
}

export async function readGalleryImage(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  slot:number
){

  const before=await privateCandidate(
    actor,orgId,campaignId,slot
  );

  const bytes=await readVerifiedCommunityBytes(before);

  const after=await privateCandidate(
    actor,orgId,campaignId,slot
  );

  if(!sameMediaAccessSnapshot(before,after)){
    throw new CommunityError('NOT_FOUND');
  }

  return {
    mediaId:String(after.facts.id),
    mimeType:after.metadata.mime_type,
    visibility:after.facts.visibility,
    status:after.facts.status,
    imageBase64:bytes.toString('base64')
  };
}