
// QA-MA-005.6B
import {requireRuntimeAidV2,aidV2ProductionEnabled}
  from './aid-workflow-v2.guard.js';


// QA-MA-005.4
// Staged service. HTTP routes remain disabled.
// Development/test workflow only.

import type {Prisma}
  from '../../generated/prisma/client.js';

import type {CommunityActor}
  from '../community/community.types.js';

import {CommunityError}
  from '../../errors/community.error.js';

import {
  writeSupportRegistration as writeSupport,
  audit
} from '../support/repository.js';

import {
  writeResourceRegistration as transaction,
  record
} from '../resources/repository.js';

import {recordAidNotice}
  from './notice.js';

import {parseAidProfileV2}
  from './aid-registration-v2.policy.js';

import {readResourceItemBalanceV2}
  from './aid-registration-v2.service.js';

import {

  aidReviewV2Schema,

  canReviewTransitionV2,

  planReservationV2,

  type AidReviewDecisionV2,

  type AidReviewRoleV2

} from './aid-review-v2.policy.js';

type Tx=Prisma.TransactionClient;

type Kind='SUPPORT'|'RESOURCE';

function conflict():never{

  throw new CommunityError('CONFLICT');

}

function forbidden():never{

  throw new CommunityError('FORBIDDEN');

}

function notFound():never{

  throw new CommunityError('NOT_FOUND');

}

function requireRuntime(kind:Kind){
          if (process.env.NODE_ENV === "production") {
            if (!aidV2ProductionEnabled()) {
              throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
            }
            return;
          }

  const enabled=kind==='SUPPORT'

    ?process.env.SUPPORT_MANAGEMENT_ENABLED

    :process.env.RESOURCE_MANAGEMENT_ENABLED;

  if(

    !['development','test']
      .includes(process.env.NODE_ENV??'')||

    enabled!=='true'

  ){

    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );

  }

}

function parse(body:unknown){

  const parsed=aidReviewV2Schema.safeParse(body);

  if(!parsed.success){

    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );

  }

  return parsed.data.decision;

}

function assertOne(count:number){

  if(count!==1)conflict();

}

function participantRole(

  actor:bigint,

  owner:bigint,

  applicant:bigint

):AidReviewRoleV2{

  if(owner===applicant)conflict();

  if(actor===owner)return 'OWNER';

  if(actor===applicant)return 'APPLICANT';

  return notFound();

}

function checkTransition(

  role:AidReviewRoleV2,

  status:string,

  decision:AidReviewDecisionV2

){

  if(

    decision!=='CANCELLED'&&
    role!=='OWNER'

  )forbidden();

  if(!canReviewTransitionV2(

    role,status,decision

  ))conflict();

}

async function assertActiveParties(

  tx:Tx,

  owner:bigint,

  applicant:bigint

){

  const count=await tx.users.count({

    where:{

      id:{in:[owner,applicant]},

      status:'ACTIVE',

      deleted_at:null,

      email_verified_at:{not:null}

    }

  });

  if(count!==2)conflict();

  const blocked=await tx.user_blocks.findFirst({

    where:{

      OR:[

        {
          blocker_id:owner,
          blocked_id:applicant
        },

        {
          blocker_id:applicant,
          blocked_id:owner
        }

      ]

    },

    select:{id:true}

  });

  if(blocked)forbidden();

}

async function assertNoLegacyWorkflow(

  tx:Tx,

  kind:Kind,

  id:bigint

){

  const where=kind==='SUPPORT'

    ?{support_pledge_id:id}

    :{resource_request_id:id};

  const agreement=

    await tx.aid_agreements.findFirst({

      where,

      select:{id:true}

    });

  const handover=

    await tx.resource_handovers.findFirst({

      where,

      select:{id:true}

    });

  if(agreement||handover)conflict();

}

function plan(

  total:string,

  reserved:string,

  completed:string,

  requested:string,

  release:boolean

){

  try{

    return planReservationV2(

      total,

      reserved,

      completed,

      requested,

      release

    );

  }catch{

    return conflict();

  }

}

function noticeType(

  decision:AidReviewDecisionV2

){

  switch(decision){

    case 'APPROVED':
      return 'AID_V2_APPROVED' as const;

    case 'REJECTED':
      return 'AID_V2_REJECTED' as const;

    case 'CANCELLED':
      return 'AID_V2_CANCELLED' as const;

  }

}

// ==========================================
// SUPPORT REVIEW
// ==========================================

export function reviewSupportV2(

  actor:CommunityActor,

  id:bigint,

  body:unknown

){

  requireRuntime('SUPPORT');

  const decision=parse(body);

  return writeSupport(actor,async(tx,user)=>{

    await requireRuntimeAidV2(tx);

    if(user.principal.user.roles.includes('ADMIN'))
      forbidden();

    const seed=await tx.support_pledges.findUnique({

      where:{id},

      select:{support_request_id:true}

    });

    if(!seed)notFound();

    const sourceId=seed.support_request_id;

    // Shared parent lock for all V2 mutations.

    await tx.$queryRaw`

      SELECT id FROM support_requests

      WHERE id=${sourceId}

      FOR UPDATE

    `;

    const pledge=await tx.support_pledges.findFirst({

      where:{

        id,

        support_request_id:sourceId,

        organization_id:null

      },

      select:{

        id:true,

        status:true,

        message:true,

        pledger_id:true

      }

    });

    const source=await tx.support_requests.findUnique({

      where:{id:sourceId},

      select:{

        id:true,

        requester_id:true,

        workflow_version:true,

        status:true,

        category_id:true,

        area_id:true

      }

    });

    if(!pledge||!source)notFound();

    const role=participantRole(

      user.userId,

      source.requester_id,

      pledge.pledger_id

    );

    if(

      role==='APPLICANT'&&

      !user.principal.permissions.includes(
        'support.pledge'
      )

    )forbidden();

    if(source.workflow_version!==2)conflict();

    checkTransition(

      role,

      pledge.status,

      decision

    );

    await assertNoLegacyWorkflow(

      tx,'SUPPORT',id

    );

    const approving=decision==='APPROVED';

    const release=

      decision==='CANCELLED'&&

      pledge.status==='APPROVED';

    if(approving||release){

      if(!['APPROVED','IN_PROGRESS','CLOSED']
        .includes(source.status))conflict();

    }

    if(approving){

      if(!parseAidProfileV2(pledge.message))
        conflict();

      await assertActiveParties(

        tx,

        source.requester_id,

        pledge.pledger_id

      );

      if(source.area_id===null)conflict();

      const category=

        await tx.support_categories.findFirst({

          where:{
            id:source.category_id,
            is_active:true
          },

          select:{id:true}

        });

      const area=

        await tx.administrative_areas.findFirst({

          where:{
            id:source.area_id,
            is_active:true
          },

          select:{id:true}

        });

      if(!category||!area)conflict();

    }

    const lines=await tx.support_pledge_items.findMany({

      where:{
        pledge_id:id,
        support_request_id:sourceId
      },

      orderBy:{
        request_item_id:'asc'
      },

      take:51

    });

    if(!lines.length||lines.length>50)
      conflict();

    const now=new Date();

    for(const line of lines){

      // NULL identifies legacy records.
      // Cancellation after partial completion
      // belongs to the next lifecycle task.

      if(

        line.quantity_completed===null||

        !line.quantity_completed.isZero()

      )conflict();

      if(!approving&&!release)continue;

      const item=await tx.support_request_items.findFirst({

        where:{

          id:line.request_item_id,

          support_request_id:sourceId

        }

      });

      if(!item)conflict();

      const next=plan(

        item.quantity_needed.toFixed(3),

        item.quantity_reserved.toFixed(3),

        item.quantity_received.toFixed(3),

        line.quantity_pledged.toFixed(3),

        release

      );

      assertOne(

        (await tx.support_request_items.updateMany({

          where:{

            id:item.id,

            support_request_id:sourceId,

            quantity_needed:item.quantity_needed,

            quantity_reserved:item.quantity_reserved,

            quantity_received:item.quantity_received

          },

          data:{

            quantity_reserved:next.reserved,

            updated_at:now

          }

        })).count

      );

    }

    assertOne(

      (await tx.support_pledges.updateMany({

        where:{

          id,

          support_request_id:sourceId,

          status:pledge.status

        },

        data:{

          status:decision,

          updated_at:now,

          ...(role==='OWNER'&&{

            reviewed_by:user.userId,

            reviewed_at:now

          })

        }

      })).count

    );

    await audit(

      tx,

      user.userId,

      id,

      'PLEDGE_V2_'+decision,

      'SUPPORT_PLEDGE'

    );

    await recordAidNotice(

      tx,

      user.userId,

      role==='OWNER'

        ?pledge.pledger_id

        :source.requester_id,

      noticeType(decision)

    );

    return {

      id:String(id),

      status:decision,

      workflowVersion:2

    };

  });

}

// ==========================================
// RESOURCE REVIEW
// ==========================================

export function reviewResourceV2(

  actor:CommunityActor,

  id:bigint,

  body:unknown

){

  requireRuntime('RESOURCE');

  const decision=parse(body);

  return transaction(actor,async(tx,user)=>{

    await requireRuntimeAidV2(tx);

    if(user.principal.user.roles.includes('ADMIN'))
      forbidden();

    const seed=await tx.resource_requests.findUnique({

      where:{id},

      select:{resource_id:true}

    });

    if(!seed)notFound();

    const sourceId=seed.resource_id;

    await tx.$queryRaw`

      SELECT id FROM donation_resources

      WHERE id=${sourceId}

      FOR UPDATE

    `;

    const source=await tx.donation_resources.findFirst({

      where:{

        id:sourceId,

        organization_id:null,

        sponsor_id:null

      },

      select:{

        id:true,

        donor_id:true,

        workflow_version:true,

        status:true,

        available_until:true,

        category_id:true,

        area_id:true

      }

    });

    const registration=

      await tx.resource_requests.findFirst({

        where:{

          id,

          resource_id:sourceId

        },

        select:{

          id:true,

          requester_id:true,

          status:true,

          message:true

        }

      });

    if(!source||!registration)notFound();

    const role=participantRole(

      user.userId,

      source.donor_id,

      registration.requester_id

    );

    if(source.workflow_version!==2)conflict();

    checkTransition(

      role,

      registration.status,

      decision

    );

    await assertNoLegacyWorkflow(

      tx,'RESOURCE',id

    );

    const approving=decision==='APPROVED';

    const release=

      decision==='CANCELLED'&&

      registration.status==='APPROVED';

    if(approving||release){

      if(!['AVAILABLE','RESERVED','IN_PROGRESS','CLOSED']
        .includes(source.status))conflict();

    }

    if(approving){

      if(

        source.available_until!==null&&

        source.available_until<=new Date()

      )conflict();

      if(!parseAidProfileV2(registration.message))
        conflict();

      await assertActiveParties(

        tx,

        source.donor_id,

        registration.requester_id

      );

      if(source.area_id===null)conflict();

      const category=

        await tx.resource_categories.findFirst({

          where:{
            id:source.category_id,
            is_active:true
          },

          select:{id:true}

        });

      const area=

        await tx.administrative_areas.findFirst({

          where:{
            id:source.area_id,
            is_active:true
          },

          select:{id:true}

        });

      if(!category||!area)conflict();

    }

    // Refuse mixed V1/V2 inventory.

    const legacy=await tx.$queryRaw<{id:bigint}[]>`

      SELECT r.id

      FROM resource_requests r

      WHERE r.resource_id=${sourceId}

        AND r.status IN (

          'PENDING',

          'APPROVED',

          'IN_PROGRESS',

          'COMPLETED'

        )

        AND NOT EXISTS (

          SELECT 1

          FROM resource_request_items i

          WHERE i.request_id=r.id

            AND i.resource_id=r.resource_id

        )

      LIMIT 1

    `;

    if(legacy.length)conflict();

    const lines=await tx.$queryRaw<{

      itemId:bigint;

      requested:string;

      completed:string;

      total:string;

    }[]>`

      SELECT

        i.package_item_id AS itemId,

        CAST(i.quantity_requested AS CHAR)

          AS requested,

        CAST(i.quantity_completed AS CHAR)

          AS completed,

        CAST(p.quantity AS CHAR)

          AS total

      FROM resource_request_items i

      INNER JOIN resource_package_items p

        ON p.id=i.package_item_id

        AND p.resource_id=i.resource_id

      WHERE i.request_id=${id}

        AND i.resource_id=${sourceId}

      ORDER BY i.package_item_id

      LIMIT 51

    `;

    if(!lines.length||lines.length>50)
      conflict();

    for(const line of lines){

      if(line.completed!=='0.000')
        conflict();

      if(!approving&&!release)continue;

      const balance=

        await readResourceItemBalanceV2(

          tx,

          sourceId,

          line.itemId,

          line.total

        );

      // Validate projected inventory.
      // The actual reservation is derived
      // from APPROVED registration item rows.

      plan(

        balance.total,

        balance.reserved,

        balance.completed,

        line.requested,

        release

      );

    }

    const now=new Date();

    assertOne(

      (await tx.resource_requests.updateMany({

        where:{

          id,

          resource_id:sourceId,

          status:registration.status

        },

        data:{

          status:decision,

          updated_at:now

        }

      })).count

    );

    // Never add incompatible units to
    // donation_resources.quantity_reserved.

    await record(

      tx,

      user.userId,

      sourceId,

      'REQUEST_V2_'+decision,

      id

    );

    await recordAidNotice(

      tx,

      user.userId,

      role==='OWNER'

        ?registration.requester_id

        :source.donor_id,

      noticeType(decision)

    );

    return {

      id:String(id),

      status:decision,

      workflowVersion:2

    };

  });

}
