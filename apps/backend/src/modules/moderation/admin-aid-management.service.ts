// FIX-ADMIN-005
import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {communityIdSchema,communityPageQuerySchema} from '../community/community.validator.js';
import {buildCommunityPageWindow,finishCommunityPage} from '../community/community-pagination.js';
import {requireModerationTransactionAuthorization} from './moderation.authorization.js';
import {mapInteractionDatabaseError} from '../interactions/interaction-error.policy.js';

function gate(write=false){
  if(
    process.env.MODERATION_REVIEW_ENABLED!=='true'||
    (write&&process.env.MODERATION_WRITE_ENABLED!=='true')||
    !['development','test'].includes(process.env.NODE_ENV??'')
  ){
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}

const kinds=z.enum(['support','resources']);

const listSchema=communityPageQuerySchema.extend({
  q:z.string().trim().min(1).max(100).optional(),
  status:z.string().trim().min(1).max(30).optional()
});

const manageSchema=z.discriminatedUnion('action',[
  z.strictObject({
    action:z.literal('EDIT'),
    updatedAt:z.string(),
    title:z.string().trim().min(1).max(200),
    description:z.string().trim().min(1).max(10000)
  }),
  z.strictObject({
    action:z.literal('DELETE'),
    updatedAt:z.string(),
    confirmId:communityIdSchema
  })
]);

const supportCounts={
  conversations:true,
  reports:true,
  moderation_logs:true,
  support_assignments:true,
  support_confirmations:true,
  support_pledges:true,
  support_updates:true,
  volunteer_tasks:true
} as const;

const resourceCounts={
  resource_requests:true,
  handover_items:true,
  moderation_logs:true,
  reports:true
} as const;

function hasDependencies(c:Record<string,number>){
  return Object.entries(c).some(([key,n])=>
    !['support_pledges','resource_requests','moderation_logs'].includes(key)&&n>0
  );
}

// PROD-02.12B.3
function requireProductionAidRead(): void {

  if (process.env.NODE_ENV !== "production") {
    gate();
    return;
  }

  if (
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
    process.env.MODERATION_REVIEW_ENABLED !== "true"
  ) {

    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

export async function listAdminAid(
  actor:CommunityActor,
  kindInput:unknown,
  input:unknown
){

  requireProductionAidRead();

  const kind=kinds.parse(kindInput);
  const query=listSchema.parse(input);
  const window=buildCommunityPageWindow(query);

  try{
    return await getPrismaClient().$transaction(async tx=>{

      await requireModerationTransactionAuthorization(tx,actor); requireProductionAidRead();

      const exact=query.q
        ?communityIdSchema.safeParse(query.q)
        :null;

      const base={
        ...(query.status?{status:query.status}:{}),
        ...(window.beforeId===null?{}:{
          id:{lt:window.beforeId}
        })
      };

      if(kind==='support'){

        const rows=await tx.support_requests.findMany({
          where:{
            ...base,
            ...(query.q?{
              OR:[
                {title:{contains:query.q}},
                ...(exact?.success?[
                  {id:BigInt(exact.data)}
                ]:[])
              ]
            }:{})
          },
          select:{
            id:true,
            requester_id:true,
            title:true,
            description:true,
            status:true,
            priority:true,
            updated_at:true,
            support_categories:{
              select:{name:true}
            },
            administrative_areas:{
              select:{name:true}
            },
            _count:{select:supportCounts}
          },
          orderBy:{id:'desc'},
          take:window.take
        });

        const page=finishCommunityPage(rows,query,r=>r.id);

        await requireModerationTransactionAuthorization(tx,actor); requireProductionAidRead();

        return {
          items:page.items.map(r=>({
            id:String(r.id),
            ownerId:String(r.requester_id),
            title:r.title,
            description:r.description,
            status:r.status,
            category:r.support_categories.name,
            area:r.administrative_areas?.name??'',
            registrations:r._count.support_pledges,
            quantity:'',
            updatedAt:r.updated_at.toISOString(),
            canManage:!hasDependencies(r._count)
          })),
          nextCursor:page.nextCursor
        };
      }

      const rows=await tx.donation_resources.findMany({
        where:{
          ...base,
          ...(query.q?{
            OR:[
              {name:{contains:query.q}},
              ...(exact?.success?[
                {id:BigInt(exact.data)}
              ]:[])
            ]
          }:{})
        },
        select:{
          id:true,
          donor_id:true,
          name:true,
          description:true,
          status:true,
          unit:true,
          quantity_total:true,
          quantity_reserved:true,
          quantity_delivered:true,
          updated_at:true,
          resource_categories:{
            select:{name:true}
          },
          administrative_areas:{
            select:{name:true}
          },
          _count:{select:resourceCounts}
        },
        orderBy:{id:'desc'},
        take:window.take
      });

      const page=finishCommunityPage(rows,query,r=>r.id);

      await requireModerationTransactionAuthorization(tx,actor); requireProductionAidRead();

      return {
        items:page.items.map(r=>({
          id:String(r.id),
          ownerId:String(r.donor_id),
          title:r.name,
          description:r.description??'',
          status:r.status,
          category:r.resource_categories.name,
          area:r.administrative_areas?.name??'',
          registrations:r._count.resource_requests,
          quantity:r.quantity_total.toString()+' '+r.unit,
          updatedAt:r.updated_at.toISOString(),
          canManage:
            !hasDependencies(r._count)&&
            r.quantity_reserved.isZero()&&
            r.quantity_delivered.isZero()
        })),
        nextCursor:page.nextCursor
      };

    },{isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable"});

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}

// FIX-ADMIN-006
// FIX-ADMIN-011
export async function manageAdminAid(
  actor:CommunityActor,
  kindInput:unknown,
  idInput:unknown,
  input:unknown
){

  if (process.env.NODE_ENV === "production") {
    requireProd032Admin(true);
  } else {
    gate(true);
  }

  const kind=kinds.parse(kindInput);
  const id=BigInt(communityIdSchema.parse(idInput));
  const body=manageSchema.parse(input);

  if (
    process.env.NODE_ENV === "production" &&
    body.action !== "EDIT"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }

  if(
    body.action==='DELETE'&&
    BigInt(body.confirmId)!==id
  ){
    throw new CommunityError('INVALID_REQUEST_BODY');
  }

  const safeHistory=[
    'CREATE',
    'EDIT',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'REQUEST_CREATE',
    'REQUEST_CANCELLED',
    'REQUEST_REJECTED'
  ];

  try{

    return await getPrismaClient().$transaction(async tx=>{

      const admin=
        await requireModerationTransactionAuthorization(
          tx,actor
        );

      const entity=kind==='support'
        ?'SUPPORT_REQUEST'
        :'RESOURCE';

      if(kind==='support'){

        await tx.$queryRaw`
          SELECT id FROM support_requests
          WHERE id=${id} FOR UPDATE
        `;

        const row=await tx.support_requests.findUnique({
          where:{id},
          select:{updated_at:true}
        });

        if(!row){
          throw new CommunityError('NOT_FOUND');
        }

        if(row.updated_at.toISOString()!==body.updatedAt){
          throw new CommunityError('AID_STALE');
        }

        if(body.action==='EDIT'){

          await tx.support_requests.update({
            where:{id},
            data:{
              title:body.title,
              description:body.description,
              updated_at:new Date(
                Math.max(Date.now(),row.updated_at.getTime()+1)
              )
            }
          });

        }else{

          // Protect reports and their appeal records.

          const reports=await tx.reports.count({
            where:{support_request_id:id}
          });

          const logs=await tx.moderation_logs.count({
            where:{
              support_request_id:id,
              OR:[
                {report_id:{not:null}},
                {appeals:{some:{}}}
              ]
            }
          });

          const appeals=await tx.appeals.count({
            where:{
              audit_logs:{
                is:{entity_type:entity,entity_id:id}
              }
            }
          });

          if(reports||logs||appeals){
            throw new CommunityError('AID_PROTECTED_REPORT');
          }

          // Only terminated registrations may be removed.

          const registrations=await tx.support_pledges.findMany({
            where:{support_request_id:id},
            select:{id:true,status:true}
          });

          if(registrations.some(r=>
            !['PENDING','CANCELLED','REJECTED'].includes(r.status)
          )){
            throw new CommunityError('AID_ACTIVE_REGISTRATION');
          }

          const pledgeIds=registrations.map(r=>r.id);

          const agreementScope={
            support_pledge_id:{in:pledgeIds}
          };

          const protectedAgreements=await tx.aid_agreements.count({
            where:{
              ...agreementScope,
              OR:[
                {status:{not:'CANCELLED'}},
                {agreed_at:{not:null}},
                {owner_confirmed_at:{not:null}},
                {applicant_confirmed_at:{not:null}},
                {aid_completion_rounds:{some:{}}}
              ]
            }
          });

          if(protectedAgreements){
            throw new CommunityError('AID_PROTECTED_AGREEMENT');
          }

          const handovers=await tx.resource_handovers.count({
            where:{support_pledge_id:{in:pledgeIds}}
          });

          const usedItems=await tx.support_request_items.count({
            where:{
              support_request_id:id,
              OR:[
                {quantity_reserved:{not:0}},
                {quantity_received:{not:0}}
              ]
            }
          });

          const fulfilledItems=await tx.support_pledge_items.count({
            where:{
              support_request_id:id,
              OR:[
                {quantity_completed:{gt:0}},
                {handover_items:{some:{}}}
              ]
            }
          });

          const confirmations=await tx.support_confirmations.count({
            where:{support_request_id:id}
          });

          if(
            handovers||
            usedItems||
            fulfilledItems||
            confirmations
          ){
            throw new CommunityError('AID_PROTECTED_TRANSFER');
          }

          const activity=await tx.support_requests.count({
            where:{
              id,
              OR:[
                {conversations:{some:{}}},
                {support_assignments:{some:{}}},
                {support_updates:{some:{}}},
                {volunteer_tasks:{some:{}}}
              ]
            }
          });

          if(activity){
            throw new CommunityError('AID_PROTECTED_ACTIVITY');
          }

          // All checks passed. Delete children first.

          await tx.aid_agreements.deleteMany({
            where:{
              ...agreementScope,
              status:'CANCELLED',
              agreed_at:null,
              owner_confirmed_at:null,
              applicant_confirmed_at:null,
              aid_completion_rounds:{none:{}}
            }
          });

          await tx.support_pledge_items.deleteMany({
            where:{support_request_id:id}
          });

          await tx.support_pledges.deleteMany({
            where:{
              support_request_id:id,
              status:{in:['PENDING','CANCELLED','REJECTED']}
            }
          });

          await tx.aid_social_interactions.deleteMany({
            where:{support_id:id}
          });

          await tx.ai_classifications.deleteMany({
            where:{support_request_id:id}
          });

          await tx.moderation_logs.deleteMany({
            where:{
              support_request_id:id,
              report_id:null,
              appeals:{none:{}}
            }
          });

          await tx.support_request_media.deleteMany({
            where:{support_request_id:id}
          });

          await tx.support_request_items.deleteMany({
            where:{support_request_id:id}
          });

          await tx.support_requests.delete({
            where:{id}
          });
        }

      }else{

        await tx.$queryRaw`
          SELECT id FROM donation_resources
          WHERE id=${id} FOR UPDATE
        `;

        const row=await tx.donation_resources.findUnique({
          where:{id},
          select:{
            updated_at:true,
            quantity_reserved:true,
            quantity_delivered:true
          }
        });

        if(!row){
          throw new CommunityError('NOT_FOUND');
        }

        if(row.updated_at.toISOString()!==body.updatedAt){
          throw new CommunityError('AID_STALE');
        }

        if(body.action==='EDIT'){

          await tx.donation_resources.update({
            where:{id},
            data:{
              name:body.title,
              description:body.description,
              updated_at:new Date(
                Math.max(Date.now(),row.updated_at.getTime()+1)
              )
            }
          });

        }else{

          if(
            !row.quantity_reserved.isZero()||
            !row.quantity_delivered.isZero()
          ){
            throw new CommunityError('AID_PROTECTED_TRANSFER');
          }

          const reports=await tx.reports.count({
            where:{resource_id:id}
          });

          const logs=await tx.moderation_logs.count({
            where:{
              resource_id:id,
              OR:[
                {report_id:{not:null}},
                {appeals:{some:{}}}
              ]
            }
          });

          const appeals=await tx.appeals.count({
            where:{
              audit_logs:{
                is:{entity_type:entity,entity_id:id}
              }
            }
          });

          if(reports||logs||appeals){
            throw new CommunityError('AID_PROTECTED_REPORT');
          }

          const registrations=await tx.resource_requests.findMany({
            where:{resource_id:id},
            select:{id:true,status:true}
          });

          if(registrations.some(r=>
            !['PENDING','CANCELLED','REJECTED'].includes(r.status)
          )){
            throw new CommunityError('AID_ACTIVE_REGISTRATION');
          }

          const requestIds=registrations.map(r=>r.id);

          const agreementScope={
            resource_request_id:{in:requestIds}
          };

          const protectedAgreements=await tx.aid_agreements.count({
            where:{
              ...agreementScope,
              OR:[
                {status:{not:'CANCELLED'}},
                {agreed_at:{not:null}},
                {owner_confirmed_at:{not:null}},
                {applicant_confirmed_at:{not:null}},
                {aid_completion_rounds:{some:{}}}
              ]
            }
          });

          if(protectedAgreements){
            throw new CommunityError('AID_PROTECTED_AGREEMENT');
          }

          const handovers=await tx.resource_handovers.count({
            where:{resource_request_id:{in:requestIds}}
          });

          const handoverItems=await tx.handover_items.count({
            where:{resource_id:id}
          });

          const completedItems=await tx.resource_request_items.count({
            where:{
              resource_id:id,
              quantity_completed:{not:0}
            }
          });

          if(handovers||handoverItems||completedItems){
            throw new CommunityError('AID_PROTECTED_TRANSFER');
          }

          const conversations=await tx.conversations.count({
            where:{resource_request_id:{in:requestIds}}
          });

          if(conversations){
            throw new CommunityError('AID_PROTECTED_ACTIVITY');
          }

          const history=await tx.resource_history.count({
            where:{
              resource_id:id,
              OR:[
                {action:{notIn:safeHistory}},
                {quantity_delta:{not:null}}
              ]
            }
          });

          if(history){
            throw new CommunityError('AID_PROTECTED_HISTORY');
          }

          // All checks passed. Delete children first.

          await tx.aid_agreements.deleteMany({
            where:{
              ...agreementScope,
              status:'CANCELLED',
              agreed_at:null,
              owner_confirmed_at:null,
              applicant_confirmed_at:null,
              aid_completion_rounds:{none:{}}
            }
          });

          await tx.resource_request_items.deleteMany({
            where:{
              resource_id:id,
              request_id:{in:requestIds}
            }
          });

          await tx.resource_requests.deleteMany({
            where:{
              resource_id:id,
              status:{in:['PENDING','CANCELLED','REJECTED']}
            }
          });

          await tx.aid_social_interactions.deleteMany({
            where:{resource_id:id}
          });

          await tx.ai_classifications.deleteMany({
            where:{resource_id:id}
          });

          await tx.moderation_logs.deleteMany({
            where:{
              resource_id:id,
              report_id:null,
              appeals:{none:{}}
            }
          });

          await tx.resource_images.deleteMany({
            where:{resource_id:id}
          });

          await tx.resource_package_items.deleteMany({
            where:{resource_id:id}
          });

          await tx.resource_history.deleteMany({
            where:{resource_id:id}
          });

          await tx.donation_resources.delete({
            where:{id}
          });
        }
      }

      // Metadata only. No copy of deleted content.

      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:entity,
          entity_id:id,
          action:body.action==='DELETE'
            ?'ADMIN_AID_HARD_DELETE'
            :'ADMIN_AID_EDIT'
        }
      });

      await requireModerationTransactionAuthorization(tx,actor);

      if (process.env.NODE_ENV === "production") {
    requireProd032Admin(true);
  } else {
    gate(true);
  }

      return {
        id:String(id),
        status:body.action==='DELETE'
          ?'DELETED'
          :'UPDATED'
      };

    },{
      isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",
      timeout:30000
    });

  }catch(e){

    if(
      e instanceof Error&&
      'code' in e
    ){

      if(e.code==='P2003'){
        throw new CommunityError('AID_FOREIGN_KEY');
      }

      if(e.code==='P2034'){
        throw new CommunityError('AID_RETRY');
      }
    }

    throw mapInteractionDatabaseError(e);
  }
}

// PROD-03.2A
function requireProd032Admin(write = false): void {

  if (
    process.env.NODE_ENV !== "production" ||
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true" ||
    process.env.MODERATION_REVIEW_ENABLED !== "true" ||
    (
      write &&
      process.env.MODERATION_WRITE_ENABLED !== "true"
    )
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}
