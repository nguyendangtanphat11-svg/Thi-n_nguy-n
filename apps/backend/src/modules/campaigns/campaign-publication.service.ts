// ORG-FIX.01

import {z} from 'zod';

import type {CommunityActor}
  from '../community/community.types.js';

import {CommunityError}
  from '../../errors/community.error.js';

import {
  profileTransaction,
  lockOrganization,
  ownerMember,
  assertOne
} from '../organizations/profile.repository.js';

const schema=z.strictObject({
  action:z.enum(['PUBLISH_DEMO','WITHDRAW']),
  expectedUpdatedAt:z.iso.datetime({precision:3})
});

export function changeCampaignPublication(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  input:unknown
){

  const x=schema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    const org=await lockOrganization(tx,orgId);

    await ownerMember(tx,orgId,p.userId);

    if(
      org.created_by!==p.userId||
      !p.permissions.includes('verification.submit')
    ){
      throw new CommunityError('FORBIDDEN');
    }

    const rows=await tx.$queryRaw<
      {
        id:bigint;
        status:string;
        updated_at:Date;
        ends_at:Date;
        area_id:bigint|null;
        category_id:bigint
      }[]
    >`
      SELECT id,status,updated_at,ends_at,
             area_id,category_id
      FROM campaigns
      WHERE id=${campaignId}
        AND organization_id=${orgId}
      FOR UPDATE
    `;

    const c=rows[0];

    if(!c){
      throw new CommunityError('NOT_FOUND');
    }

    if(
      !['PENDING','APPROVED'].includes(c.status)||
      c.updated_at.toISOString()!==x.expectedUpdatedAt
    ){
      throw new CommunityError('CONFLICT');
    }

    if(x.action==='PUBLISH_DEMO'){

      if(
        process.env.NODE_ENV!=='development'||
        org.status!=='APPROVED'||
        c.area_id===null||
        c.area_id!==org.area_id||
        c.ends_at.getTime()<=Date.now()
      ){
        throw new CommunityError('FORBIDDEN');
      }

      const category=await tx.campaign_categories.findFirst({
        where:{id:c.category_id,is_active:true},
        select:{id:true}
      });

      const area=await tx.administrative_areas.findFirst({
        where:{id:c.area_id,is_active:true},
        select:{id:true}
      });

      if(!category||!area){
        throw new CommunityError('CONFLICT');
      }

      // Record a demo publication, not a verification.
      // Keep the real campaign status unchanged.

      const details=JSON.stringify({
        version:c.updated_at.toISOString(),
        organizationId:String(orgId)
      });

      assertOne(await tx.$executeRaw`
        INSERT INTO audit_logs
        (actor_id,entity_type,entity_id,action,details)
        VALUES (
          ${p.userId},
          'CAMPAIGN',
          ${campaignId},
          'CAMPAIGN_DEMO_PUBLISH',
          ${details}
        )
      `);

      return {
        campaignId:String(campaignId),
        published:true,
        demo:true
      };

    }

    // Withdraw without deleting verification history.

    const dependencies=await tx.$queryRaw<
      {total:bigint}[]
    >`
      SELECT (
        (SELECT COUNT(*) FROM campaign_members
         WHERE campaign_id=${campaignId})
        +
        (SELECT COUNT(*) FROM campaign_reports
         WHERE campaign_id=${campaignId})
        +
        (SELECT COUNT(*) FROM campaign_updates
         WHERE campaign_id=${campaignId})
        +
        (SELECT COUNT(*) FROM volunteer_tasks
         WHERE campaign_id=${campaignId})
      ) AS total
    `;

    if(
      dependencies.length!==1||
      BigInt(dependencies[0]!.total)!==0n
    ){
      throw new CommunityError('CONFLICT');
    }

    assertOne(await tx.$executeRaw`
      UPDATE campaigns
      SET status='CANCELLED',
          updated_at=GREATEST(
            CURRENT_TIMESTAMP(3),
            updated_at+INTERVAL 1000 MICROSECOND
          )
      WHERE id=${campaignId}
        AND organization_id=${orgId}
        AND status=${c.status}
        AND updated_at=${c.updated_at}
    `);

    assertOne(await tx.$executeRaw`
      INSERT INTO audit_logs
      (actor_id,entity_type,entity_id,action)
      VALUES (
        ${p.userId},
        'CAMPAIGN',
        ${campaignId},
        'CAMPAIGN_WITHDRAW'
      )
    `);

    return {
      campaignId:String(campaignId),
      status:'CANCELLED'
    };

  });

}