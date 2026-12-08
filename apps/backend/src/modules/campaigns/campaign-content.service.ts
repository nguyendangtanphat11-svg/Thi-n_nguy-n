// ORG-SIMPLE.04.2.3

import {z} from 'zod';

import {CommunityError}
  from '../../errors/community.error.js';

import type {CommunityActor}
  from '../community/community.types.js';

import {
  profileTransaction,
  assertOne
} from '../organizations/profile.repository.js';

import {organizationIdSchema}
  from '../organizations/foundation.validator.js';

import {latestVerification}
  from '../organizations/verification.repository.js';

import {
  managedContext,
  managedCampaign,
  assertDraftEligible,
  auditCampaign
} from './campaign.repository.js';

const contentSchema=z.strictObject({

  expectedUpdatedAt:z.iso.datetime({
    precision:3
  }),

  title:z.string().trim().min(1).max(200),

  description:z.string().trim().min(1).max(4000),

  goal:z.string().trim().max(4000),

  categoryId:organizationIdSchema,

  startsAt:z.iso.datetime({precision:3}),

  endsAt:z.iso.datetime({precision:3})

}).refine(

  x=>Date.parse(x.endsAt)>Date.parse(x.startsAt),

  {path:['endsAt']}

);

export function editCampaignContent(

  actor:CommunityActor,

  orgId:bigint,

  id:bigint,

  input:unknown,

  localRequest:boolean

){

  const x=contentSchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    const c=await managedContext(tx,p,orgId);

    if(
      c.m?.memberRole!=='OWNER'||
      c.m.status!=='ACTIVE'||
      c.row.created_by!==p.userId||
      c.row.status!=='APPROVED'
    ){
      throw new CommunityError('FORBIDDEN');
    }

    const locked=await tx.$queryRaw<
      {id:bigint}[]
    >`
      SELECT id FROM campaigns
      WHERE id=${id}
        AND organization_id=${orgId}
      FOR UPDATE
    `;

    if(locked.length!==1){
      throw new CommunityError('NOT_FOUND');
    }

    const row=await managedCampaign(
      tx,orgId,id
    );

    if(
      row.status!=='PENDING'||
      row.area_id===null
    ){
      throw new CommunityError('FORBIDDEN');
    }

    if(
      row.updated_at.toISOString()!==
      x.expectedUpdatedAt
    ){
      throw new CommunityError('CONFLICT');
    }

    const verification=
      await tx.campaign_verifications.findMany({

        where:{campaign_id:id},

        select:{
          id:true,
          status:true,
          reviewed_at:true,
          reviewed_by:true
        }

      });

    // Existing submitted demo records only.
    // No official verification is modified.

    if(verification.length){

      const orgVerification=
        await latestVerification(tx,orgId);

      const knownDemo=

        localRequest&&

        process.env.NODE_ENV==='development'&&

        [1n,2n,3n].includes(id)&&

        orgVerification?.review_note===
          'LOCAL_DEVELOPMENT_TEST'&&

        verification.every(v=>
          v.status==='PENDING'&&
          v.reviewed_at===null&&
          v.reviewed_by===null
        );

      if(!knownDemo){
        throw new CommunityError('FORBIDDEN');
      }

      const documents=
        await tx.verification_documents.count({

          where:{

            campaign_verification_id:{
              in:verification.map(v=>v.id)
            }

          }

        });

      if(documents!==0){
        throw new CommunityError('FORBIDDEN');
      }

    }

    const v=await assertDraftEligible(

      tx,p,c,

      {
        categoryId:x.categoryId,

        areaId:String(row.area_id),

        startsAt:x.startsAt,

        endsAt:x.endsAt
      }

    );

    // Only non-financial fields can be written.

    assertOne(
      await tx.$executeRaw`

        UPDATE campaigns

        SET title=${x.title},

            description=${x.description},

            goal=${x.goal||null},

            category_id=${v.categoryId},

            starts_at=${v.startsAt},

            ends_at=${v.endsAt},

            updated_at=GREATEST(
              CURRENT_TIMESTAMP(3),
              updated_at+INTERVAL 1000 MICROSECOND
            )

        WHERE id=${id}

          AND organization_id=${orgId}

          AND status='PENDING'

          AND updated_at=${row.updated_at}

      `
    );

    await auditCampaign(
      tx,p.userId,orgId,id,'EDIT'
    );

    const saved=await managedCampaign(
      tx,orgId,id
    );

    return {

      id:String(saved.id),

      updatedAt:saved.updated_at.toISOString(),

      saved:true

    };

  });

}