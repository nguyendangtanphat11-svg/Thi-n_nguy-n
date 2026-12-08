// ORG-SIMPLE.04.2.5

import {z} from 'zod';

import {CommunityError}
  from '../../errors/community.error.js';

import type {CommunityActor}
  from '../community/community.types.js';

import type {Prisma}
  from '../../generated/prisma/client.js';

import type {PrincipalFacts}
  from '../organizations/foundation.types.js';

import {
  profileTransaction,
  assertOne
} from '../organizations/profile.repository.js';

import {latestVerification}
  from '../organizations/verification.repository.js';

import {isCurrentVerification}
  from '../organizations/foundation.policy.js';

import {
  managedContext,
  managedCampaign
} from './campaign.repository.js';

import {campaignIdSchema}
  from './campaign.validator.js';

import {isCampaignCategoryEligible}
  from './campaign.policy.js';

const inputSchema=z.strictObject({
  publishDemo:z.boolean().optional(),
  type:z.enum(['ANNOUNCEMENT','PROGRESS']),
  title:z.string().trim().min(1).max(200),
  body:z.string().trim().min(1).max(2000)
});

const storedSchema=z.strictObject({
  version:z.literal(2),
  kind:z.enum(['DRAFT_ACTIVITY','DEMO_PUBLIC_ACTIVITY']),
  ...inputSchema.shape
});

const querySchema=z.strictObject({
  beforeId:campaignIdSchema.optional()
});

const prefix='{"version":2,"kind":"DRAFT_ACTIVITY",';

async function context(
  tx:Prisma.TransactionClient,
  p:PrincipalFacts,
  orgId:bigint,
  campaignId:bigint,
  local:boolean
){

  if(!local||process.env.NODE_ENV!=='development'){
    throw new CommunityError('FORBIDDEN');
  }

  const c=await managedContext(tx,p,orgId);

  if(
    c.m?.memberRole!=='OWNER'||
    c.m.status!=='ACTIVE'||
    c.row.created_by!==p.userId||
    c.row.status!=='APPROVED'
  ){
    throw new CommunityError('FORBIDDEN');
  }

  const verification=await latestVerification(
    tx,orgId
  );

  if(
    !verification||
    verification.review_note!=='LOCAL_DEVELOPMENT_TEST'||
    !isCurrentVerification({
      status:verification.status,
      reviewedAt:verification.reviewed_at,
      expiresAt:verification.expires_at
    },new Date())
  ){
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

  if(
    row.status!=='PENDING'||
    row.area_id===null||
    row.area_id!==c.row.area_id
  ){
    throw new CommunityError('FORBIDDEN');
  }

  const area=await tx.administrative_areas.findFirst({
    where:{id:row.area_id,is_active:true},
    select:{id:true}
  });

  const category=await tx.campaign_categories.findUnique({
    where:{id:row.category_id},
    select:{name:true,is_active:true}
  });

  if(!area||!isCampaignCategoryEligible(category)){
    throw new CommunityError('FORBIDDEN');
  }

}

export function listActivityDrafts(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  input:unknown,
  local:boolean
){

  const q=querySchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    await context(
      tx,p,orgId,campaignId,local
    );

    const rows=await tx.campaign_updates.findMany({

      where:{
        campaign_id:campaignId,
        author_id:p.userId,
        media_id:null,
        OR:[
  {content:{startsWith:prefix}},
  {content:{startsWith:'{"version":2,"kind":"DEMO_PUBLIC_ACTIVITY",'}}
],
        ...(q.beforeId
          ?{id:{lt:BigInt(q.beforeId)}}
          :{})
      },

      select:{
        id:true,
        content:true,
        created_at:true
      },

      orderBy:{id:'desc'},

      take:21

    });

    const page=rows.slice(0,20);

    const items=page.flatMap(row=>{

      try{

        const entry=storedSchema.parse(
          JSON.parse(row.content)
        );

        return [{
          id:String(row.id),
          type:entry.type,
published:entry.kind==='DEMO_PUBLIC_ACTIVITY',
          title:entry.title,
          body:entry.body,
          createdAt:row.created_at.toISOString()
        }];

      }catch{
        return [];
      }

    });

    return {
      campaignId:String(campaignId),
      items,
      nextCursor:rows.length>20
        ?String(page[page.length-1]!.id)
        :null
    };

  });
}

export function createActivityDraft(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  input:unknown,
  local:boolean
){

  const x=inputSchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    await context(
      tx,p,orgId,campaignId,local
    );

    const content=JSON.stringify({
      version:2,
      kind:x.publishDemo?'DEMO_PUBLIC_ACTIVITY':'DRAFT_ACTIVITY',
      ...x
    });

    const row=await tx.campaign_updates.create({

      data:{
        campaign_id:campaignId,
        author_id:p.userId,
        content
      },

      select:{id:true}

    });

    const details=JSON.stringify({
      organizationId:String(orgId),
      updateId:String(row.id),
      draft:x.publishDemo!==true
    });

    assertOne(await tx.$executeRaw`
      INSERT INTO audit_logs
      (actor_id,entity_type,entity_id,action,details)
      VALUES (
        ${p.userId},
        'CAMPAIGN',
        ${campaignId},
        'CAMPAIGN_ACTIVITY_DRAFT_CREATE',
        ${details}
      )
    `);

    return {
      id:String(row.id),
      campaignId:String(campaignId),
      saved:true
    };

  });
}

// ORG-SIMPLE.04.2.6

const reportInputSchema=z.strictObject({
  publishDemo:z.boolean().optional(),
  type:z.literal('REPORT'),
  title:z.string().trim().min(1).max(200),
  body:z.string().trim().min(1).max(2000)
});

const reportStoredSchema=z.strictObject({
  version:z.literal(2),
  kind:z.enum(['DRAFT_REPORT','DEMO_PUBLIC_REPORT']),
  ...reportInputSchema.shape
});

export function listReportDrafts(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  input:unknown,
  local:boolean
){

  const q=querySchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    await context(tx,p,orgId,campaignId,local);

    const rows=await tx.campaign_reports.findMany({

      where:{
        campaign_id:campaignId,
        author_id:p.userId,
        media_id:null,
        OR:[
  {content:{startsWith:'{"version":2,"kind":"DRAFT_REPORT",'}},
  {content:{startsWith:'{"version":2,"kind":"DEMO_PUBLIC_REPORT",'}}
],
        ...(q.beforeId
          ?{id:{lt:BigInt(q.beforeId)}}
          :{})
      },

      select:{
        id:true,
        content:true,
        created_at:true
      },

      orderBy:{id:'desc'},
      take:21

    });

    const page=rows.slice(0,20);

    return {

      campaignId:String(campaignId),

      items:page.flatMap(row=>{

        try{

          const x=reportStoredSchema.parse(
            JSON.parse(row.content)
          );

          return [{
            id:String(row.id),
            type:x.type,
published:x.kind==='DEMO_PUBLIC_REPORT',
            title:x.title,
            body:x.body,
            createdAt:row.created_at.toISOString()
          }];

        }catch{
          return [];
        }

      }),

      nextCursor:rows.length>20
        ?String(page[page.length-1]!.id)
        :null

    };

  });
}

export function createReportDraft(
  actor:CommunityActor,
  orgId:bigint,
  campaignId:bigint,
  input:unknown,
  local:boolean
){

  const x=reportInputSchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    await context(tx,p,orgId,campaignId,local);

    const row=await tx.campaign_reports.create({

      data:{
        campaign_id:campaignId,
        author_id:p.userId,
        content:JSON.stringify({
          version:2,
          kind:x.publishDemo?'DEMO_PUBLIC_REPORT':'DRAFT_REPORT',
          ...x
        })
      },

      select:{id:true}

    });

    const details=JSON.stringify({
      organizationId:String(orgId),
      reportId:String(row.id),
      draft:x.publishDemo!==true
    });

    assertOne(await tx.$executeRaw`
      INSERT INTO audit_logs
      (actor_id,entity_type,entity_id,action,details)
      VALUES (
        ${p.userId},
        'CAMPAIGN',
        ${campaignId},
        'CAMPAIGN_REPORT_DRAFT_CREATE',
        ${details}
      )
    `);

    return {
      id:String(row.id),
      campaignId:String(campaignId),
      saved:true
    };

  });
}