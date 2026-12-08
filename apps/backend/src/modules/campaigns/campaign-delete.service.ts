// ORG-UI.06.7.1 - Delete unsubmitted campaign

import {z} from 'zod';

import type {
  CommunityActor
} from '../community/community.types.js';

import {
  CommunityError
} from '../../errors/community.error.js';

import {
  profileTransaction,
  lockOrganization,
  ownerMember,
  assertOne
} from '../organizations/profile.repository.js';

const schema=z.strictObject({
  expectedUpdatedAt:z.iso.datetime({
    precision:3
  })
});

export function deleteCampaignDraft(

  actor:CommunityActor,

  orgId:bigint,

  campaignId:bigint,

  input:unknown

){

  const x=schema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    const org=await lockOrganization(tx,orgId);

    await ownerMember(tx,orgId,p.userId);

    if(org.created_by!==p.userId){
      throw new CommunityError('FORBIDDEN');
    }

    if(
      !p.permissions.includes('verification.submit')||
      !['PENDING','APPROVED','REJECTED'].includes(org.status)
    ){
      throw new CommunityError('FORBIDDEN');
    }

    const rows=await tx.$queryRaw<
      {id:bigint;status:string;updated_at:Date}[]
    >`

      SELECT id,status,updated_at

      FROM campaigns

      WHERE id=${campaignId}
        AND organization_id=${orgId}

      FOR UPDATE

    `;

    const campaign=rows[0];

    if(!campaign){
      throw new CommunityError('NOT_FOUND');
    }

    if(
      campaign.status!=='PENDING'||
      campaign.updated_at.toISOString()!==
        x.expectedUpdatedAt
    ){
      throw new CommunityError('CONFLICT');
    }

    // Do not delete campaigns with business history.

    const history=await tx.$queryRaw<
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

        (SELECT COUNT(*) FROM campaign_verifications
         WHERE campaign_id=${campaignId})

        +

        (SELECT COUNT(*) FROM volunteer_tasks
         WHERE campaign_id=${campaignId})

      ) AS total

    `;

    if(
      history.length!==1||
      BigInt(history[0]!.total)!==0n
    ){
      throw new CommunityError('CONFLICT');
    }

    // Fail closed if an unexpected dependency exists.

    const refs=await tx.$queryRaw<
      {
        table_name:string;
        column_name:string;
        delete_rule:string
      }[]
    >`

      SELECT

        k.TABLE_NAME AS table_name,

        k.COLUMN_NAME AS column_name,

        r.DELETE_RULE AS delete_rule

      FROM information_schema.KEY_COLUMN_USAGE k

      JOIN information_schema.REFERENTIAL_CONSTRAINTS r

        ON r.CONSTRAINT_SCHEMA=k.CONSTRAINT_SCHEMA

        AND r.CONSTRAINT_NAME=k.CONSTRAINT_NAME

        AND r.TABLE_NAME=k.TABLE_NAME

      WHERE k.REFERENCED_TABLE_SCHEMA=DATABASE()

        AND k.REFERENCED_TABLE_NAME='campaigns'

    `;

    const expected=new Set([

      'campaign_members',

      'campaign_reports',

      'campaign_updates',

      'campaign_verifications',

      'volunteer_tasks',

      'campaign_media',

      'campaign_contribution_config'

    ]);

    if(

      refs.length!==expected.size||

      new Set(refs.map(r=>r.table_name)).size
        !==expected.size||

      refs.some(r=>

        !expected.has(r.table_name)||

        r.column_name!=='campaign_id'||

        !['RESTRICT','NO ACTION'].includes(
          r.delete_rule
        )

      )

    ){

      throw new CommunityError('CONFLICT');

    }

    // Only unlink draft media.
    // Never delete media_files or physical bytes.

    await tx.$executeRaw`

      DELETE FROM campaign_media

      WHERE campaign_id=${campaignId}

    `;

    await tx.$executeRaw`

      DELETE FROM campaign_contribution_config

      WHERE campaign_id=${campaignId}

    `;

    // Preserve the audit record.

    const details=JSON.stringify({

      organizationId:String(orgId),

      previousStatus:campaign.status

    });

    assertOne(await tx.$executeRaw`

      INSERT INTO audit_logs

      (actor_id,entity_type,entity_id,action,details)

      VALUES (

        ${p.userId},

        'CAMPAIGN',

        ${campaignId},

        'CAMPAIGN_DELETE_DRAFT',

        ${details}

      )

    `);

    assertOne(await tx.$executeRaw`

      DELETE FROM campaigns

      WHERE id=${campaignId}

        AND organization_id=${orgId}

        AND status='PENDING'

        AND updated_at=${campaign.updated_at}

    `);

    return {

      campaignId:String(campaignId),

      organizationId:String(orgId),

      deleted:true

    };

  });

}