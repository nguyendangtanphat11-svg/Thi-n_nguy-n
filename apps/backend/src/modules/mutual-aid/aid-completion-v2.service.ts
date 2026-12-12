
// QA-MA-005.6B
import {requireRuntimeAidV2,aidV2ProductionEnabled}
  from './aid-workflow-v2.guard.js';


// QA-MA-005.5
// Staged service. No HTTP exposure.
// Simulated development/test workflow only.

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

import {
  recordAidNotice
} from './notice.js';

import {
  readResourceItemBalanceV2
} from './aid-registration-v2.service.js';

import {
  parseAidProfileV2
} from './aid-registration-v2.policy.js';

import {

  aidCompletionV2Schema,

  planCompletionV2,

  isAidFullyCompletedV2,

  type AidCompletionV2Input

} from './aid-completion-v2.policy.js';

type Tx=Prisma.TransactionClient;

type Kind='SUPPORT'|'RESOURCE';

function conflict():never{

  throw new CommunityError('CONFLICT');

}

function notFound():never{

  throw new CommunityError('NOT_FOUND');

}

function forbidden():never{

  throw new CommunityError('FORBIDDEN');

}

function one(count:number){

  if(count!==1)conflict();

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

  const parsed=aidCompletionV2Schema.safeParse(body);

  if(!parsed.success){

    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );

  }

  return parsed.data;

}

function actualFor(

  input:AidCompletionV2Input,

  itemId:bigint

){

  const item=input.items.find(

    row=>row.itemId===String(itemId)

  );

  if(!item)conflict();

  return item.quantity;

}

function plan(

  total:string,

  reserved:string,

  completed:string,

  approved:string,

  actual:string

){

  try{

    return planCompletionV2(

      total,reserved,completed,

      approved,actual

    );

  }catch{

    return conflict();

  }

}

async function assertNoLegacyWorkflow(

  tx:Tx,

  kind:Kind,

  id:bigint

){

  const where=kind==='SUPPORT'

    ?{support_pledge_id:id}

    :{resource_request_id:id};

  if(await tx.aid_agreements.findFirst({

    where,select:{id:true}

  }))conflict();

  if(await tx.resource_handovers.findFirst({

    where,select:{id:true}

  }))conflict();

}

// ==========================================
// SUPPORT COMPLETION
// ==========================================

export function completeSupportV2(

  actor:CommunityActor,

  id:bigint,

  body:unknown

){

  requireRuntime('SUPPORT');

  const input=parse(body);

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

    // Same parent lock as registration/review.

    await tx.$queryRaw`

      SELECT id FROM support_requests

      WHERE id=${sourceId}

      FOR UPDATE

    `;

    const source=await tx.support_requests.findUnique({

      where:{id:sourceId},

      select:{

        id:true,

        requester_id:true,

        status:true,

        workflow_version:true

      }

    });

    const pledge=await tx.support_pledges.findFirst({

      where:{

        id,

        support_request_id:sourceId,

        organization_id:null

      },

      select:{

        id:true,

        pledger_id:true,

        status:true,

        message:true

      }

    });

    if(!source||!pledge)notFound();

    if(source.requester_id!==user.userId)
      notFound();

    if(pledge.pledger_id===user.userId)
      conflict();

    if(

      source.workflow_version!==2||

      !['APPROVED','IN_PROGRESS','CLOSED']
        .includes(source.status)||

      pledge.status!=='APPROVED'||

      !parseAidProfileV2(pledge.message)

    )conflict();

    await assertNoLegacyWorkflow(

      tx,'SUPPORT',id

    );

    const lines=await tx.support_pledge_items.findMany({

      where:{

        pledge_id:id,

        support_request_id:sourceId

      },

      orderBy:{request_item_id:'asc'},

      take:51

    });

    if(

      !lines.length||

      lines.length>50||

      lines.length!==input.items.length

    )conflict();

    const now=new Date();

    const results:{

      itemId:string;

      actual:string;

      released:string;

    }[]=[];

    for(const line of lines){

      if(

        line.quantity_completed===null||

        !line.quantity_completed.isZero()

      )conflict();

      const item=

        await tx.support_request_items.findFirst({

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

        actualFor(input,item.id)

      );

      one(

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

            quantity_received:next.completed,

            updated_at:now

          }

        })).count

      );

      one(

        (await tx.support_pledge_items.updateMany({

          where:{

            id:line.id,

            pledge_id:id,

            quantity_completed:'0.000'

          },

          data:{

            quantity_completed:next.actual

          }

        })).count

      );

      results.push({

        itemId:String(item.id),

        actual:next.actual,

        released:next.released

      });

    }

    one(

      (await tx.support_pledges.updateMany({

        where:{

          id,

          support_request_id:sourceId,

          status:'APPROVED'

        },

        data:{

          status:'COMPLETED',

          updated_at:now

        }

      })).count

    );

    const all=await tx.support_request_items.findMany({

      where:{support_request_id:sourceId},

      select:{

        quantity_needed:true,

        quantity_reserved:true,

        quantity_received:true

      }

    });

    const finished=isAidFullyCompletedV2(

      all.map(item=>({

        total:item.quantity_needed.toFixed(3),

        reserved:item.quantity_reserved.toFixed(3),

        completed:item.quantity_received.toFixed(3)

      }))

    );

    if(finished){

      const active=await tx.support_pledges.count({

        where:{

          support_request_id:sourceId,

          status:{

            in:['APPROVED','IN_PROGRESS']

          }

        }

      });

      if(active!==0)conflict();

      // Pending requests never reserved inventory.
      // Reject them when all needs have been met.

      const pending=await tx.support_pledges.findMany({

        where:{

          support_request_id:sourceId,

          status:'PENDING'

        },

        select:{id:true,pledger_id:true}

      });

      for(const entry of pending){

        one(

          (await tx.support_pledges.updateMany({

            where:{

              id:entry.id,

              status:'PENDING'

            },

            data:{

              status:'REJECTED',

              reviewed_by:user.userId,

              reviewed_at:now,

              updated_at:now

            }

          })).count

        );

        await audit(

          tx,user.userId,entry.id,

          'PLEDGE_V2_REJECTED',

          'SUPPORT_PLEDGE'

        );

        await recordAidNotice(

          tx,user.userId,entry.pledger_id,

          'AID_V2_SOURCE_FILLED'

        );

      }

    }

    one(

      (await tx.support_requests.updateMany({

        where:{

          id:sourceId,

          workflow_version:2,

          status:source.status

        },

        data:{

          status:finished

            ?'COMPLETED'

            :source.status,

          updated_at:now

        }

      })).count

    );

    await audit(

      tx,user.userId,id,

      'PLEDGE_V2_COMPLETED',

      'SUPPORT_PLEDGE'

    );

    await recordAidNotice(

      tx,user.userId,pledge.pledger_id,

      'AID_V2_OWNER_COMPLETED'

    );

    return {

      id:String(id),

      sourceId:String(sourceId),

      status:'COMPLETED',

      sourceCompleted:finished,

      confirmedBy:'OWNER',

      workflowVersion:2,

      items:results

    };

  });

}

// ==========================================
// RESOURCE COMPLETION
// ==========================================

export function completeResourceV2(

  actor:CommunityActor,

  id:bigint,

  body:unknown

){

  requireRuntime('RESOURCE');

  const input=parse(body);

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

        status:true,

        workflow_version:true

      }

    });

    const registration=

      await tx.resource_requests.findFirst({

        where:{id,resource_id:sourceId},

        select:{

          id:true,

          requester_id:true,

          status:true,

          message:true

        }

      });

    if(!source||!registration)notFound();

    if(source.donor_id!==user.userId)
      notFound();

    if(registration.requester_id===user.userId)
      conflict();

    if(

      source.workflow_version!==2||

      !['AVAILABLE','RESERVED','IN_PROGRESS','CLOSED']
        .includes(source.status)||

      registration.status!=='APPROVED'||

      !parseAidProfileV2(registration.message)

    )conflict();

    await assertNoLegacyWorkflow(

      tx,'RESOURCE',id

    );

    const legacy=await tx.$queryRaw<{id:bigint}[]>`

      SELECT r.id

      FROM resource_requests r

      WHERE r.resource_id=${sourceId}

        AND r.status IN (

          'PENDING','APPROVED',

          'IN_PROGRESS','COMPLETED'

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

      id:bigint;

      itemId:bigint;

      requested:string;

      completed:string;

      total:string;

    }[]>`

      SELECT

        i.id,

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

    if(

      !lines.length||

      lines.length>50||

      lines.length!==input.items.length

    )conflict();

    const now=new Date();

    const results:{

      itemId:string;

      actual:string;

      released:string;

    }[]=[];

    // Calculate all item results before writing.

    for(const line of lines){

      if(line.completed!=='0.000')
        conflict();

      const balance=await readResourceItemBalanceV2(

        tx,

        sourceId,

        line.itemId,

        line.total

      );

      const next=plan(

        balance.total,

        balance.reserved,

        balance.completed,

        line.requested,

        actualFor(input,line.itemId)

      );

      results.push({

        itemId:String(line.itemId),

        actual:next.actual,

        released:next.released

      });

    }

    for(const line of lines){

      const result=results.find(

        row=>row.itemId===String(line.itemId)

      );

      if(!result)conflict();

      one(await tx.$executeRaw`

        UPDATE resource_request_items

        SET quantity_completed=${result.actual},

            updated_at=${now}

        WHERE id=${line.id}

          AND request_id=${id}

          AND resource_id=${sourceId}

          AND quantity_completed=0.000

      `);

    }

    one(

      (await tx.resource_requests.updateMany({

        where:{

          id,

          resource_id:sourceId,

          status:'APPROVED'

        },

        data:{

          status:'COMPLETED',

          updated_at:now

        }

      })).count

    );

    const items=await tx.resource_package_items.findMany({

      where:{resource_id:sourceId},

      select:{id:true,quantity:true}

    });

    const balances=[];

    for(const item of items){

      balances.push(

        await readResourceItemBalanceV2(

          tx,

          sourceId,

          item.id,

          item.quantity.toFixed(3)

        )

      );

    }

    const finished=isAidFullyCompletedV2(

      balances

    );

    if(finished){

      const active=await tx.resource_requests.count({

        where:{

          resource_id:sourceId,

          status:{

            in:['APPROVED','IN_PROGRESS']

          }

        }

      });

      if(active!==0)conflict();

      const pending=await tx.resource_requests.findMany({

        where:{

          resource_id:sourceId,

          status:'PENDING'

        },

        select:{id:true,requester_id:true}

      });

      for(const entry of pending){

        one(

          (await tx.resource_requests.updateMany({

            where:{

              id:entry.id,

              status:'PENDING'

            },

            data:{

              status:'REJECTED',

              updated_at:now

            }

          })).count

        );

        await record(

          tx,user.userId,sourceId,

          'REQUEST_V2_REJECTED',

          entry.id

        );

        await recordAidNotice(

          tx,user.userId,entry.requester_id,

          'AID_V2_SOURCE_FILLED'

        );

      }

    }

    // Parent quantities are compatibility fields.
    // Never aggregate incompatible item units.

    one(

      (await tx.donation_resources.updateMany({

        where:{

          id:sourceId,

          workflow_version:2,

          status:source.status

        },

        data:{

          status:finished

            ?'COMPLETED'

            :source.status,

          updated_at:now

        }

      })).count

    );

    await record(

      tx,user.userId,sourceId,

      'REQUEST_V2_COMPLETED',

      id

    );

    await recordAidNotice(

      tx,user.userId,registration.requester_id,

      'AID_V2_OWNER_COMPLETED'

    );

    return {

      id:String(id),

      sourceId:String(sourceId),

      status:'COMPLETED',

      sourceCompleted:finished,

      confirmedBy:'OWNER',

      workflowVersion:2,

      items:results

    };

  });

}
