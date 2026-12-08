import {
  managedContext,
  managedCampaign
} from "./campaign.repository.js";

import { canDraftCampaign } from "../organizations/foundation.policy.js";
import { latestVerification } from "../organizations/verification.repository.js";
import { isCampaignCategoryEligible } from "./campaign.policy.js";
import { readCampaignContribution } from "./campaign-contribution.repository.js";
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

// PROD-02.8D
const productionPublishSchema = z.strictObject({
  action: z.literal("PUBLISH"),
  expectedUpdatedAt: z.iso.datetime({ precision: 3 }),
});

export function publishProductionCampaign(
  actor: CommunityActor,
  orgId: bigint,
  campaignId: bigint,
  input: unknown
) {

  const x = productionPublishSchema.parse(input);

  function requireEnabled() {

    if (
      process.env.NODE_ENV !== "production" ||
      process.env.PROD_ORGANIZATION_TRANSACTION_ENABLED !== "true" ||
      process.env.PROD_ORGANIZATION_API_ENABLED !== "true" ||
      process.env.CAMPAIGN_MANAGEMENT_ENABLED !== "true" ||
      process.env.PROD_CAMPAIGN_API_ENABLED !== "true" ||
      process.env.PROD_CAMPAIGN_PUBLISH_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
  }

  requireEnabled();

  return profileTransaction(actor, async (tx, p) => {

    requireEnabled();

    const c = await managedContext(tx, p, orgId);
    const org = c.row;
    const ov = await latestVerification(tx, orgId);
    const now = new Date();

    if (
      p.roles.includes("ADMIN") ||
      !p.permissions.includes("verification.submit") ||
      !ov ||
      ov.review_note !== "PRODUCTION_INDEPENDENT_REVIEW" ||
      !canDraftCampaign(
        p, c.o, c.m,
        {
          status: ov.status,
          reviewedAt: ov.reviewed_at,
          expiresAt: ov.expires_at
        },
        now
      )
    ) {
      throw new CommunityError("FORBIDDEN");
    }

    const locked = await tx.$queryRaw<{ id: bigint }[]>`
      SELECT id FROM campaigns
      WHERE id=${campaignId}
        AND organization_id=${orgId}
      FOR UPDATE
    `;

    if (locked.length !== 1) {
      throw new CommunityError("NOT_FOUND");
    }

    const row = await managedCampaign(tx, orgId, campaignId);

    if (
      row.status !== "PENDING" ||
      row.updated_at.toISOString() !== x.expectedUpdatedAt ||
      row.area_id === null ||
      row.area_id !== org.area_id ||
      row.ends_at <= now ||
      row.ends_at <= row.starts_at
    ) {
      throw new CommunityError("CONFLICT");
    }

    const prior = await tx.campaign_verifications.findFirst({
      where: { campaign_id: campaignId },
      select: { id: true },
    });

    // Do not convert an existing demo/review record.
    if (prior) {
      throw new CommunityError("CONFLICT");
    }

    const area = await tx.administrative_areas.findFirst({
      where: { id: row.area_id, is_active: true },
      select: { id: true },
    });

    const category = await tx.campaign_categories.findUnique({
      where: { id: row.category_id },
      select: { name: true, is_active: true },
    });

    const contribution = await readCampaignContribution(
      tx, orgId, campaignId
    );

    if (
      !area ||
      !isCampaignCategoryEligible(category) ||
      !contribution ||
      !row.title.trim() ||
      !row.description.trim()
    ) {
      throw new CommunityError("CONFLICT");
    }

    const expiry = new Date(
      Math.min(
        row.ends_at.getTime(),
        ov.expires_at?.getTime() ?? row.ends_at.getTime()
      )
    );

    if (expiry <= now || expiry <= row.starts_at) {
      throw new CommunityError("CONFLICT");
    }

    // Automated policy decision, not a human ADMIN review.
    // reviewed_by remains null; publisher is recorded in audit.

    assertOne(await tx.$executeRaw`
      INSERT INTO campaign_verifications
        (
          campaign_id,
          status,
          reviewed_by,
          reviewed_at,
          expires_at,
          review_note
        )
      VALUES
        (
          ${campaignId},
          'APPROVED',
          NULL,
          ${now},
          ${expiry},
          'ORGANIZATION_DIRECT_PRODUCTION'
        )
    `);

    const version = new Date(
      Math.max(
        now.getTime(),
        row.updated_at.getTime() + 1
      )
    );

    assertOne(await tx.$executeRaw`
      UPDATE campaigns
      SET status='ACTIVE', updated_at=${version}
      WHERE id=${campaignId}
        AND organization_id=${orgId}
        AND status='PENDING'
        AND updated_at=${row.updated_at}
    `);

    const details = JSON.stringify({
      organizationId: String(orgId),
      publicationMode: "ORGANIZATION_DIRECT",
      simulation: false,
      automaticPolicyApproval: true,
    });

    assertOne(await tx.$executeRaw`
      INSERT INTO audit_logs
        (actor_id, entity_type, entity_id, action, details)
      VALUES
        (
          ${p.userId},
          'CAMPAIGN',
          ${campaignId},
          'CAMPAIGN_PRODUCTION_PUBLISH',
          ${details}
        )
    `);

    requireEnabled();

    return {
      campaignId: String(campaignId),
      version: version.toISOString(),
      published: true,
      simulation: false,
      phase: row.starts_at > now ? "UPCOMING" : "RUNNING",
    };
  });
}
