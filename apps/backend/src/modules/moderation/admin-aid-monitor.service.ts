import {z} from 'zod';
import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {
  communityIdSchema,
  communityPageQuerySchema
} from '../community/community.validator.js';
import {
  buildCommunityPageWindow,
  finishCommunityPage
} from '../community/community-pagination.js';
import {
  requireModerationTransactionAuthorization
} from './moderation.authorization.js';
import {
  mapInteractionDatabaseError
} from '../interactions/interaction-error.policy.js';

const kinds=z.enum([
  'support-registrations',
  'resource-registrations',
  'volunteers',
  'volunteer-tasks',
  'volunteer-registrations',
  'agreements'
]);

const querySchema=communityPageQuerySchema.extend({
  id:communityIdSchema.optional(),
  status:z.string().trim().min(1).max(30).optional()
});

type MonitorRow={
  id:bigint;
  title:string;
  participant:string;
  reference:string;
  status:string;
  progress:string;
  createdAt:string;
};

export async function listAdminAidMonitor(
  actor:CommunityActor,
  kindInput:unknown,
  input:unknown
){

  if (process.env.NODE_ENV === "production") {
    requireProd032Admin();
  } else {
    if (
      process.env.MODERATION_REVIEW_ENABLED !== "true" ||
      !["development","test"].includes(process.env.NODE_ENV ?? "")
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
  }

  const kind=kinds.parse(kindInput);
  const query=querySchema.parse(input);
  const window=buildCommunityPageWindow(query);

  const conditions={
    AND:[
      ...(window.beforeId===null?[]:[
        {id:{lt:window.beforeId}}
      ]),
      ...(query.id?[{id:BigInt(query.id)}]:[])
    ]
  };

  const pageArgs={
    orderBy:{id:'desc' as const},
    take:window.take
  };

  function finish(rows:MonitorRow[]){
    const page=finishCommunityPage(rows,query,r=>r.id);

    return {
      items:page.items.map(r=>({
        ...r,
        id:String(r.id)
      })),
      nextCursor:page.nextCursor
    };
  }

  try{

    return await getPrismaClient().$transaction(async tx=>{

      await requireModerationTransactionAuthorization(tx,actor);

      let rows:MonitorRow[]=[];

      // =================================
      // SUPPORT REGISTRATIONS
      // =================================

      if(kind==='support-registrations'){

        const status=z.enum([
          'PENDING',
          'APPROVED',
          'REJECTED',
          'IN_PROGRESS',
          'COMPLETED',
          'CANCELLED'
        ]).optional().parse(query.status);

        const data=await tx.support_pledges.findMany({
          where:{
            ...conditions,
            ...(status?{status}:{})
          },
          select:{
            id:true,
            support_request_id:true,
            pledger_id:true,
            status:true,
            created_at:true,
            support_requests:{
              select:{title:true}
            },
            aid_agreements:{
              select:{id:true,status:true}
            }
          },
          ...pageArgs
        });

        rows=data.map(r=>({
          id:r.id,
          title:r.support_requests.title,
          participant:'#'+String(r.pledger_id),
          reference:'SUPPORT #'+String(r.support_request_id),
          status:r.status,
          progress:r.aid_agreements?.status??'NO_AGREEMENT',
          createdAt:r.created_at.toISOString()
        }));
      }

      // =================================
      // RESOURCE REGISTRATIONS
      // =================================

      else if(kind==='resource-registrations'){

        const data=await tx.resource_requests.findMany({
          where:{
            ...conditions,
            ...(query.status?{status:query.status}:{})
          },
          select:{
            id:true,
            resource_id:true,
            requester_id:true,
            quantity:true,
            status:true,
            created_at:true,
            donation_resources:{
              select:{name:true,unit:true}
            },
            aid_agreements:{
              select:{id:true,status:true}
            }
          },
          ...pageArgs
        });

        rows=data.map(r=>({
          id:r.id,
          title:r.donation_resources.name,
          participant:'#'+String(r.requester_id),
          reference:'RESOURCE #'+String(r.resource_id),
          status:r.status,
          progress:r.quantity.toString()+' '+
            r.donation_resources.unit+' | '+
            (r.aid_agreements?.status??'NO_AGREEMENT'),
          createdAt:r.created_at.toISOString()
        }));
      }

      // =================================
      // VOLUNTEER PROFILES
      // =================================

      else if(kind==='volunteers'){

        const data=await tx.volunteer_profiles.findMany({
          where:{
            ...conditions,
            ...(query.status?{status:query.status}:{})
          },
          select:{
            id:true,
            user_id:true,
            status:true,
            created_at:true,
            administrative_areas:{
              select:{name:true}
            },
            _count:{
              select:{
                volunteer_registrations:true,
                volunteer_skills:true
              }
            }
          },
          ...pageArgs
        });

        rows=data.map(r=>({
          id:r.id,
          title:'Tình nguyện viên #'+String(r.id),
          participant:'#'+String(r.user_id),
          reference:r.administrative_areas?.name??'Chưa có khu vực',
          status:r.status,
          progress:r._count.volunteer_registrations+
            ' đăng ký · '+
            r._count.volunteer_skills+' kỹ năng',
          createdAt:r.created_at.toISOString()
        }));
      }

      // =================================
      // VOLUNTEER TASKS
      // =================================

      else if(kind==='volunteer-tasks'){

        const data=await tx.volunteer_tasks.findMany({
          where:{
            ...conditions,
            ...(query.status?{status:query.status}:{})
          },
          select:{
            id:true,
            title:true,
            created_by:true,
            capacity:true,
            status:true,
            created_at:true,
            campaign_id:true,
            support_request_id:true,
            _count:{
              select:{volunteer_registrations:true}
            }
          },
          ...pageArgs
        });

        rows=data.map(r=>({
          id:r.id,
          title:r.title,
          participant:'#'+String(r.created_by),
          reference:r.campaign_id!==null
            ?'CAMPAIGN #'+String(r.campaign_id)
            :r.support_request_id!==null
              ?'SUPPORT #'+String(r.support_request_id)
              :'Nhiệm vụ độc lập',
          status:r.status,
          progress:r._count.volunteer_registrations+
            ' lượt đăng ký · sức chứa '+r.capacity,
          createdAt:r.created_at.toISOString()
        }));
      }

      // =================================
      // VOLUNTEER REGISTRATIONS
      // =================================

      else if(kind==='volunteer-registrations'){

        const data=await tx.volunteer_registrations.findMany({
          where:{
            ...conditions,
            ...(query.status?{status:query.status}:{})
          },
          select:{
            id:true,
            task_id:true,
            status:true,
            created_at:true,
            volunteer_tasks:{
              select:{title:true}
            },
            volunteer_profiles:{
              select:{user_id:true}
            },
            _count:{
              select:{volunteer_task_updates:true}
            }
          },
          ...pageArgs
        });

        rows=data.map(r=>({
          id:r.id,
          title:r.volunteer_tasks.title,
          participant:'#'+String(r.volunteer_profiles.user_id),
          reference:'TASK #'+String(r.task_id),
          status:r.status,
          progress:r._count.volunteer_task_updates+
            ' cập nhật tiến độ',
          createdAt:r.created_at.toISOString()
        }));
      }

      // =================================
      // AGREEMENTS AND COMPLETION
      // =================================

      else{

        const status=z.enum([
          'WAITING',
          'AGREED',
          'CANCELLED'
        ]).optional().parse(query.status);

        const data=await tx.aid_agreements.findMany({
          where:{
            ...conditions,
            ...(status?{status}:{})
          },
          select:{
            id:true,
            owner_id:true,
            applicant_id:true,
            support_pledge_id:true,
            resource_request_id:true,
            owner_confirmed_at:true,
            applicant_confirmed_at:true,
            status:true,
            created_at:true,
            aid_completion_rounds:{
              select:{
                round_no:true,
                status:true
              },
              orderBy:{round_no:'desc'},
              take:1
            }
          },
          ...pageArgs
        });

        rows=data.map(r=>{

          const confirmations=
            Number(r.owner_confirmed_at!==null)+
            Number(r.applicant_confirmed_at!==null);

          const completion=r.aid_completion_rounds[0];

          return {
            id:r.id,
            title:'Thỏa thuận #'+String(r.id),
            participant:
              '#'+String(r.owner_id)+
              ' / #'+String(r.applicant_id),
            reference:r.support_pledge_id!==null
              ?'PLEDGE #'+String(r.support_pledge_id)
              :'RESOURCE REQUEST #'+String(r.resource_request_id),
            status:r.status,
            progress:
              confirmations+'/2 xác nhận · '+
              (completion
                ?'Lần '+completion.round_no+': '+completion.status
                :'Chưa báo cáo kết quả'),
            createdAt:r.created_at.toISOString()
          };
        });
      }

      await requireModerationTransactionAuthorization(tx,actor);

      if (process.env.NODE_ENV === "production") {
        requireProd032Admin();
      }

      return finish(rows);

    },{
      isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable"
    });

  }catch(e){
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
