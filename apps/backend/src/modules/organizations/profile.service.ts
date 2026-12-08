import {organizationEvidenceDevelopmentEnabled as orgPresentationDevelopmentEnabled}
 from './organization-http.config.js';
// ORG-FIX.02
import { z } from 'zod';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { buildCommunityPageWindow, finishCommunityPage } from '../community/community-pagination.js';
import { organizationDraftSchema, organizationPageSchema } from './foundation.validator.js';
import { organizationSummaryDto } from './foundation.dto.js';
import { canCreateDraft, canEditDraft } from './profile.policy.js';
import { profileTransaction, selection, lockOrganization, ownerMember, assertArea, assertOne, auditProfile, type OrganizationRow } from './profile.repository.js';

const editSchema = organizationDraftSchema.extend({expectedUpdatedAt:z.iso.datetime({precision:3})});
const dto = (row:OrganizationRow) => ({...organizationSummaryDto(row),description:row.description});

// These functions are deliberately unmounted in 10.3.1.
export function createDraft(actor:CommunityActor,input:unknown) {
  const x=organizationDraftSchema.parse(input);
  return profileTransaction(actor,async(tx,p)=>{
    if(!canCreateDraft(p)) throw new CommunityError('FORBIDDEN');
    const area=BigInt(x.areaId);
    await assertArea(tx,area);
    assertOne(await tx.$executeRaw`INSERT INTO organizations (created_by,name,description,area_id,status)
      VALUES (${p.userId},${x.name},${x.description??null},${area},'PENDING')`);
    const ids=await tx.$queryRaw<{id:string}[]>`SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id`;
    const key=ids[0]?.id;
    if(!key || !/^[1-9][0-9]*$/.test(key)) throw new CommunityError('CONFLICT');
    const id=BigInt(key);
    assertOne(await tx.$executeRaw`INSERT INTO organization_members (organization_id,user_id,member_role,status)
      VALUES (${id},${p.userId},'OWNER','ACTIVE')`);
    await auditProfile(tx,p.userId,id,'CREATE');
    const row=await tx.organizations.findUnique({where:{id},select:selection});
    if(!row) throw new CommunityError('CONFLICT');
    return dto(row);
  });
}
export function editDraft(actor:CommunityActor,id:bigint,input:unknown) {
  const x=editSchema.parse(input);
  return profileTransaction(actor,async(tx,p)=>{
    const org=await lockOrganization(tx,id);
    const member=await ownerMember(tx,id,p.userId);
    // ORG-008.4B
    const latestVerification=
      await tx.organization_verifications.findFirst({
        where:{organization_id:id},
        orderBy:{id:'desc'},
        select:{id:true,status:true}
      });

    const hasVerification=Boolean(latestVerification);
    if(!canEditDraft(p,{id:org.id,createdBy:org.created_by,status:org.status},member,hasVerification,latestVerification?.status??null)) throw new CommunityError('FORBIDDEN');
    if(org.updated_at.toISOString()!==x.expectedUpdatedAt) throw new CommunityError('CONFLICT');
    const area=BigInt(x.areaId);
    await assertArea(tx,area);
    assertOne(await tx.$executeRaw`UPDATE organizations SET name=${x.name},description=${x.description??null},area_id=${area},
      updated_at=GREATEST(CURRENT_TIMESTAMP(3),updated_at+INTERVAL 1000 MICROSECOND)
      WHERE id=${id} AND status=${org.status} AND updated_at=${org.updated_at}`);
    await auditProfile(tx,p.userId,id,'EDIT');
    const row=await tx.organizations.findUnique({where:{id},select:selection});
    if(!row) throw new CommunityError('CONFLICT');
    return dto(row);
  });
}
export function ownDetail(actor:CommunityActor,id:bigint) {
  return profileTransaction(actor,async(tx,p)=>{
    await ownerMember(tx,id,p.userId);
    const row=await tx.organizations.findUnique({where:{id},select:selection});
    if(!row) throw new CommunityError('NOT_FOUND');
    return dto(row);
  });
}
export function ownList(actor:CommunityActor,input:unknown) {
  const q=organizationPageSchema.parse(input),w=buildCommunityPageWindow(q);
  return profileTransaction(actor,async(tx,p)=>{
    const rows=await tx.organizations.findMany({where:{organization_members:{some:{user_id:p.userId,status:'ACTIVE',member_role:'OWNER'}},
      ...(w.beforeId!==null&&{id:{lt:w.beforeId}})},select:selection,orderBy:{id:'desc'},take:w.take});
    const page=finishCommunityPage(rows,q,r=>r.id);
    return {...page,items:page.items.map(dto)};
  });
}


// ORG-05.2 — Local test organization presentation.

const presentationSchema=z.strictObject({
  name:z.string().trim().min(1).max(200),
  description:z.string().trim().max(4000),
  expectedUpdatedAt:z.iso.datetime({precision:3})
});

async function presentationContext(
  tx:import('../../generated/prisma/client.js').Prisma.TransactionClient,
  p:import('./foundation.types.js').PrincipalFacts,
  id:bigint
){
  const org=await lockOrganization(tx,id);

  await ownerMember(tx,id,p.userId);

  const v=await tx.organization_verifications.findFirst({
    where:{organization_id:id},
    orderBy:{id:'desc'},
    select:{
      status:true,
      review_note:true,
      reviewed_at:true,
      expires_at:true
    }
  });

  const now=Date.now();

  if(
    // ORG-008.6
    !orgPresentationDevelopmentEnabled(process.env)||
    org.created_by!==p.userId||
    org.status!=='APPROVED'||
    !p.permissions.includes('verification.submit')||
    !v||
    v.status!=='APPROVED'||
    v.review_note!=='LOCAL_DEVELOPMENT_TEST'||
    !v.reviewed_at||
    v.reviewed_at.getTime()>now||
    !v.expires_at||
    v.expires_at.getTime()<=now
  ){
    throw new CommunityError('NOT_FOUND');
  }

  if(org.area_id===null){
    throw new CommunityError('CONFLICT');
  }

  await assertArea(tx,org.area_id);

  return org;
}

export function readOrganizationPresentation(
  actor:CommunityActor,
  id:bigint
){
  return profileTransaction(actor,async(tx,p)=>{
    const org=await presentationContext(tx,p,id);
    return dto(org);
  });
}

export function editOrganizationPresentation(
  actor:CommunityActor,
  id:bigint,
  input:unknown
){
  const x=presentationSchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{
    const org=await presentationContext(tx,p,id);

    // ORG-008.6
    // A presentation edit must not change
    // the organization's verified identity.

    if(x.name!==org.name){
      throw new CommunityError('FORBIDDEN');
    }

    if(org.updated_at.toISOString()!==x.expectedUpdatedAt){
      throw new CommunityError('CONFLICT');
    }

    const nextDate=new Date(Math.max(
      Date.now(),
      org.updated_at.getTime()+1
    ));

    const changed=await tx.organizations.updateMany({
      where:{
        id,
        created_by:p.userId,
        status:'APPROVED',
        updated_at:org.updated_at
      },
      data:{
        name:x.name,
        description:x.description,
        updated_at:nextDate
      }
    });

    assertOne(changed.count);

    await auditProfile(tx,p.userId,id,'EDIT');

    const row=await tx.organizations.findUnique({
      where:{id},
      select:selection
    });

    if(!row)throw new CommunityError('CONFLICT');

    return dto(row);
  });
}


// ORG-UI.03.1 - Delete an unused organization draft

const deleteDraftSchema=z.strictObject({

  expectedUpdatedAt:z.iso.datetime({
    precision:3
  })

});

export function deleteOrganizationDraft(

  actor:CommunityActor,

  id:bigint,

  input:unknown

){

  const x=deleteDraftSchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    const org=await lockOrganization(tx,id);

    await ownerMember(tx,id,p.userId);

    if(org.created_by!==p.userId){

      throw new CommunityError('FORBIDDEN');

    }

    if(org.status!=='PENDING'){

      throw new CommunityError('CONFLICT');

    }

    if(
      org.updated_at.toISOString()
      !==x.expectedUpdatedAt
    ){

      throw new CommunityError('CONFLICT');

    }

    const members=await tx.organization_members
      .findMany({

        where:{
          organization_id:id
        },

        select:{
          id:true,
          user_id:true,
          status:true,
          member_role:true
        },

        take:2

      });

    const owner=members[0];

    if(
      members.length!==1||
      !owner||
      owner.user_id!==p.userId||
      owner.status!=='ACTIVE'||
      owner.member_role!=='OWNER'
    ){

      throw new CommunityError('CONFLICT');

    }

    // Reject every existing foreign-key dependency,
    // including dependencies introduced by later modules.

    async function assertNoReferences(
      parent:'organizations'|'organization_members',
      parentId:bigint,
      ignoreOwnerMembership:boolean
    ){

      const refs=await tx.$queryRaw<{

        table_name:string;

        column_name:string;

        table_schema:string;

        referenced_column_name:string;

        database_name:string;

      }[]>`

        SELECT
          TABLE_NAME AS table_name,
          COLUMN_NAME AS column_name,
          TABLE_SCHEMA AS table_schema,
          REFERENCED_COLUMN_NAME
            AS referenced_column_name,
          DATABASE() AS database_name
        FROM information_schema.KEY_COLUMN_USAGE
        WHERE
          REFERENCED_TABLE_SCHEMA=DATABASE()
          AND REFERENCED_TABLE_NAME=${parent}

      `;

      if(parent==='organizations'&&!refs.length){

        throw new CommunityError('CONFLICT');

      }

      for(const ref of refs){

        if(
          ref.table_schema!==ref.database_name||
          ref.referenced_column_name!=='id'||
          !/^[a-zA-Z0-9_]+$/.test(ref.table_name)||
          !/^[a-zA-Z0-9_]+$/.test(ref.column_name)
        ){

          throw new CommunityError('CONFLICT');

        }

        if(
          ignoreOwnerMembership&&
          ref.table_name==='organization_members'&&
          ref.column_name==='organization_id'
        ){

          continue;

        }

        // Identifiers are validated above.
        // The ID remains a bound SQL parameter.

        const query=
          'SELECT 1 AS found FROM `'+
          ref.table_name+
          '` WHERE `'+
          ref.column_name+
          '` = ? LIMIT 1';

        const existing=
          await tx.$queryRawUnsafe<
            {found:number}[]
          >(query,parentId);

        if(existing.length){

          throw new CommunityError('CONFLICT');

        }

      }

    }

    await assertNoReferences(
      'organizations',
      id,
      true
    );

    await assertNoReferences(
      'organization_members',
      owner.id,
      false
    );

    // Preserve audit history.

    assertOne(await tx.$executeRaw`

      INSERT INTO audit_logs
        (actor_id,entity_type,entity_id,action)
      VALUES
        (${p.userId},
         'ORGANIZATION',
         ${id},
         'ORGANIZATION_DELETE_DRAFT')

    `);

    assertOne(await tx.$executeRaw`

      DELETE FROM organization_members
      WHERE id=${owner.id}
        AND organization_id=${id}
        AND user_id=${p.userId}
        AND member_role='OWNER'
        AND status='ACTIVE'

    `);

    assertOne(await tx.$executeRaw`

      DELETE FROM organizations
      WHERE id=${id}
        AND created_by=${p.userId}
        AND status='PENDING'
        AND updated_at=${org.updated_at}

    `);

    return {

      organizationId:String(id),

      deleted:true

    };

  });

}


// ORG-UI.03.3 - Archive inactive test organizations

const archiveOrganizationSchema=z.strictObject({

  expectedUpdatedAt:z.iso.datetime({
    precision:3
  })

});

export function archiveOrganization(

  actor:CommunityActor,

  id:bigint,

  input:unknown

){

  const x=archiveOrganizationSchema.parse(input);

  return profileTransaction(actor,async(tx,p)=>{

    if(process.env.NODE_ENV!=='development'){

      throw new CommunityError('FORBIDDEN');

    }

    const org=await lockOrganization(tx,id);

    await ownerMember(tx,id,p.userId);

    if(org.created_by!==p.userId){

      throw new CommunityError('FORBIDDEN');

    }

    if(org.status!=='APPROVED'){

      throw new CommunityError('CONFLICT');

    }

    if(
      org.updated_at.toISOString()
      !==x.expectedUpdatedAt
    ){

      throw new CommunityError('CONFLICT');

    }

    const latest=await tx.organization_verifications
      .findFirst({

        where:{
          organization_id:id
        },

        orderBy:{
          id:'desc'
        },

        select:{
          status:true,
          review_note:true
        }

      });

    if(
      latest?.status!=='APPROVED'||
      latest.review_note!=='LOCAL_DEVELOPMENT_TEST'
    ){

      throw new CommunityError('FORBIDDEN');

    }

    // Preserve historical records.
    // Reject organizations with unfinished obligations.

    const blocked=await tx.organizations.findFirst({

      where:{

        id,

        OR:[

          {
            organization_members:{
              some:{
                user_id:{
                  not:p.userId
                },
                status:{
                  in:['ACTIVE','PENDING']
                }
              }
            }
          },

          {
            organization_verifications:{
              some:{
                status:'PENDING'
              }
            }
          },

          {
            campaigns:{
              some:{
                OR:[

                  {
                    status:{
                      notIn:[
                        'COMPLETED',
                        'CANCELLED',
                        'REJECTED'
                      ]
                    }
                  },

                  {
                    campaign_members:{
                      some:{
                        status:{
                          in:['PENDING','APPROVED']
                        }
                      }
                    }
                  },

                  {
                    campaign_verifications:{
                      some:{
                        status:'PENDING'
                      }
                    }
                  },

                  {
                    volunteer_tasks:{
                      some:{}
                    }
                  }

                ]
              }
            }
          },

          {
            donation_resources:{
              some:{}
            }
          },

          {
            volunteer_tasks:{
              some:{}
            }
          },

          {
            locations:{
              some:{}
            }
          },

          {
            posts:{
              some:{}
            }
          },

          {
            support_assignments:{
              some:{}
            }
          },

          {
            support_pledges:{
              some:{}
            }
          }

        ]

      },

      select:{
        id:true
      }

    });

    if(blocked){

      throw new CommunityError('CONFLICT');

    }

    assertOne(await tx.$executeRaw`

      UPDATE organizations
      SET
        status='ARCHIVED',
        updated_at=GREATEST(
          UTC_TIMESTAMP(3),
          updated_at+INTERVAL 1000 MICROSECOND
        )
      WHERE id=${id}
        AND created_by=${p.userId}
        AND status='APPROVED'
        AND updated_at=${org.updated_at}

    `);

    assertOne(await tx.$executeRaw`

      INSERT INTO audit_logs
        (actor_id,entity_type,entity_id,action)
      VALUES
        (${p.userId},
         'ORGANIZATION',
         ${id},
         'ORGANIZATION_ARCHIVE')

    `);

    return {

      organizationId:String(id),

      status:'ARCHIVED' as const

    };

  });

}


// ORG-UI.06.7.2 - Archive unused organization

const archiveUnusedSchema=z.strictObject({

  expectedUpdatedAt:z.iso.datetime({
    precision:3
  })

});

export function archiveUnusedOrganization(

  actor:CommunityActor,

  orgId:bigint,

  input:unknown

){

  const x=archiveUnusedSchema.parse(input);

  console.info('[ORG_ARCHIVE_DEBUG] REQUEST_STARTED');

  return profileTransaction(actor,async(tx,p)=>{

    const org=await lockOrganization(tx,orgId);

    await ownerMember(tx,orgId,p.userId);

    if(
      org.created_by!==p.userId||
      !p.permissions.includes('verification.submit')
    ){

      throw new CommunityError('FORBIDDEN');

    }

    if(
      org.status!=='APPROVED'||
      org.updated_at.toISOString()!==
        x.expectedUpdatedAt
    ){

      console.warn(
  '[ORG_ARCHIVE_DEBUG] STATUS_OR_VERSION_CONFLICT',
  {
    status:org.status,
    versionMatches:
      org.updated_at.toISOString()===x.expectedUpdatedAt
  }
);
throw new CommunityError('CONFLICT');

    }

    // Preserve membership history.
    // Only unused organizations qualify.

    // QA-ORG-007-FIX
    // Preserve historical memberships.
    // Only unresolved memberships block archive.

    const activeMemberCount=
      await tx.organization_members.count({

        where:{

          organization_id:orgId,

          user_id:{
            not:p.userId
          },

          status:{
            notIn:['LEFT','REMOVED','REJECTED']
          }

        }

      });

    if(activeMemberCount!==0){

      console.warn('[ORG_ARCHIVE_DEBUG] MEMBER_CONFLICT');
throw new CommunityError('CONFLICT');

    }

    const pendingReview=
      await tx.organization_verifications.findFirst({

        where:{

          organization_id:orgId,

          status:'PENDING'

        },

        select:{id:true}

      });

    if(pendingReview){

      console.warn('[ORG_ARCHIVE_DEBUG] PENDING_ORGANIZATION_VERIFICATION');
throw new CommunityError('CONFLICT');

    }

    // Inspect inbound foreign keys.
    // No dependent data is deleted.


    // ORG-FIX.02
    // Cancel unused campaigns atomically.
    // Preserve verification and historical records.

    const campaignRows=await tx.$queryRaw<
      {
        id:bigint;
        status:string;
        updated_at:Date
      }[]
    >`

      SELECT id,status,updated_at
      FROM campaigns
      WHERE organization_id=${orgId}
      ORDER BY id
      FOR UPDATE

    `;

    const cancellable:typeof campaignRows=[];

    for(const campaign of campaignRows){

      const terminal=[
        'CANCELLED',
        'COMPLETED',
        'REJECTED'
      ].includes(campaign.status);

      const unused=[
        'PENDING',
        'APPROVED'
      ].includes(campaign.status);

      if(!terminal&&!unused){

        console.warn('[ORG_ARCHIVE_DEBUG] CAMPAIGN_STATUS_CONFLICT');
throw new CommunityError('CONFLICT');

      }

      const registrations=await tx.campaign_members.count({

        where:{
          campaign_id:campaign.id,
          ...(terminal?{
            status:{in:['PENDING','APPROVED']}
          }:{})
        }

      });

      const tasks=await tx.volunteer_tasks.count({

        where:{
          campaign_id:campaign.id
        }

      });

      if(registrations||tasks){

        console.warn('[ORG_ARCHIVE_DEBUG] CAMPAIGN_REGISTRATIONS_OR_TASKS');
throw new CommunityError('CONFLICT');

      }

      if(unused){

        const reports=await tx.campaign_reports.count({

          where:{
            campaign_id:campaign.id
          }

        });

        const updates=await tx.campaign_updates.count({

          where:{
            campaign_id:campaign.id
          }

        });

        if(reports||updates){

          console.warn('[ORG_ARCHIVE_DEBUG] CAMPAIGN_REPORTS_OR_UPDATES');
throw new CommunityError('CONFLICT');

        }

        cancellable.push(campaign);

      }

    }

    // Check newer campaign relations as well.

    const campaignRefs=await tx.$queryRaw<
      {
        table_name:string;
        column_name:string;
        table_schema:string;
        referenced_column:string;
        database_name:string
      }[]
    >`

      SELECT
        TABLE_NAME AS table_name,
        COLUMN_NAME AS column_name,
        TABLE_SCHEMA AS table_schema,
        REFERENCED_COLUMN_NAME AS referenced_column,
        DATABASE() AS database_name

      FROM information_schema.KEY_COLUMN_USAGE

      WHERE BINARY REFERENCED_TABLE_SCHEMA=
            BINARY DATABASE()

        AND REFERENCED_TABLE_NAME='campaigns'

    `;

    if(!campaignRefs.length){

      console.warn('[ORG_ARCHIVE_DEBUG] CAMPAIGN_FOREIGN_KEYS_MISSING');
throw new CommunityError('CONFLICT');

    }

    for(const campaign of cancellable){

      for(const ref of campaignRefs){

        if(
          ref.table_schema!==ref.database_name||
          ref.referenced_column!=='id'||
          !/^[a-zA-Z0-9_]+$/.test(ref.table_name)||
          !/^[a-zA-Z0-9_]+$/.test(ref.column_name)
        ){

          console.warn('[ORG_ARCHIVE_DEBUG] CAMPAIGN_FOREIGN_KEY_INVALID');
throw new CommunityError('CONFLICT');

        }

        // Retain configuration, media and verification.

        if(
          ref.column_name==='campaign_id'&&
          [
            'campaign_media',
            'campaign_contribution_config',
            'campaign_verifications'
          ].includes(ref.table_name)
        )continue;

        const existing=await tx.$queryRawUnsafe<unknown[]>(

          'SELECT 1 FROM `'+ref.table_name+

          '` WHERE `'+ref.column_name+

          '` = ? LIMIT 1',

          campaign.id

        );

        if(existing.length){

          console.warn(
  '[ORG_ARCHIVE_DEBUG] CAMPAIGN_REFERENCE_EXISTS',
  {
    table:ref.table_name,
    column:ref.column_name
  }
);
throw new CommunityError('CONFLICT');

        }

      }

    }

    const database=await tx.$queryRaw<
      {db:string}[]
    >`SELECT DATABASE() AS db`;

    const refs=await tx.$queryRaw<
      {
        table_schema:string;
        table_name:string;
        column_name:string;
        referenced_column:string
      }[]
    >`

      SELECT

        TABLE_SCHEMA AS table_schema,

        TABLE_NAME AS table_name,

        COLUMN_NAME AS column_name,

        REFERENCED_COLUMN_NAME AS referenced_column

      FROM information_schema.KEY_COLUMN_USAGE

      WHERE BINARY REFERENCED_TABLE_SCHEMA=
            BINARY DATABASE()

        AND REFERENCED_TABLE_NAME='organizations'

    `;

    const required=[

      'organization_members',

      'organization_verifications',

      'organization_followers',

      'campaigns',

      'donation_resources',

      'volunteer_tasks'

    ];

    if(
      database.length!==1||
      required.some(name=>
        !refs.some(r=>r.table_name===name)
      )
    ){

      console.warn(
  '[ORG_ARCHIVE_DEBUG] ORGANIZATION_FOREIGN_KEYS_MISSING',
  {
    missing:required.filter(
      name=>!refs.some(r=>r.table_name===name)
    )
  }
);
throw new CommunityError('CONFLICT');

    }

    for(const ref of refs){

      if(

        ref.table_schema!==database[0]!.db||

        ref.referenced_column!=='id'||

        !/^[a-zA-Z0-9_]+$/.test(
          ref.table_name
        )||

        !/^[a-zA-Z0-9_]+$/.test(
          ref.column_name
        )

      ){

        console.warn('[ORG_ARCHIVE_DEBUG] ORGANIZATION_FOREIGN_KEY_INVALID');
throw new CommunityError('CONFLICT');

      }

      if(

        ref.table_name==='organization_members'||

        ref.table_name==='organization_verifications'||
        (
          ref.table_name==='organization_followers'&&
          ref.column_name==='organization_id'
        )||
        (
          ref.table_name==='campaigns'&&
          ref.column_name==='organization_id'
        )||
        (
          // QA-ORG-007.3
          // Preserve existing organization posts.
          ref.table_name==='posts'&&
          ref.column_name==='organization_id'
        )

      )continue;

      // Identifiers are validated above.
      // Organization ID remains parameterized.

      const sql=

        'SELECT 1 FROM `'+ref.table_name+

        '` WHERE `'+ref.column_name+

        '` = ? LIMIT 1';

      const existing=
        await tx.$queryRawUnsafe<unknown[]>(

          sql,

          orgId

        );

      if(existing.length){

        console.warn(
  '[ORG_ARCHIVE_DEBUG] ORGANIZATION_REFERENCE_EXISTS',
  {
    table:ref.table_name,
    column:ref.column_name
  }
);
throw new CommunityError('CONFLICT');

      }

    }


    for(const campaign of cancellable){

console.info('[ORG_ARCHIVE_DEBUG] WRITE_STEP_1');
      assertOne(await tx.$executeRaw`

        UPDATE campaigns

        SET status='CANCELLED',

            updated_at=GREATEST(
              CURRENT_TIMESTAMP(3),
              updated_at+INTERVAL 1000 MICROSECOND
            )

        WHERE id=${campaign.id}

          AND organization_id=${orgId}

          AND status=${campaign.status}

          AND updated_at=${campaign.updated_at}

      `);

console.info('[ORG_ARCHIVE_DEBUG] WRITE_STEP_2');
      assertOne(await tx.$executeRaw`

        INSERT INTO audit_logs

        (actor_id,entity_type,entity_id,action)

        VALUES (

          ${p.userId},

          'CAMPAIGN',

          ${campaign.id},

          'CAMPAIGN_ORGANIZATION_ARCHIVE'

        )

      `);

    }

    const nextDate=new Date(

      Math.max(

        Date.now(),

        org.updated_at.getTime()+1

      )

    );

console.info('[ORG_ARCHIVE_DEBUG] WRITE_STEP_3');
    assertOne(await tx.$executeRaw`

      UPDATE organizations

      SET status='ARCHIVED',

          updated_at=${nextDate}

      WHERE id=${orgId}

        AND status='APPROVED'

        AND updated_at=${org.updated_at}

    `);

console.info('[ORG_ARCHIVE_DEBUG] WRITE_STEP_4');
    assertOne(await tx.$executeRaw`

      INSERT INTO audit_logs

      (actor_id,entity_type,entity_id,action)

      VALUES (

        ${p.userId},

        'ORGANIZATION',

        ${orgId},

        'ORGANIZATION_ARCHIVE'

      )

    `);

    return {

      organizationId:String(orgId),

      status:'ARCHIVED',

      updatedAt:nextDate.toISOString()

    };

  });

}
