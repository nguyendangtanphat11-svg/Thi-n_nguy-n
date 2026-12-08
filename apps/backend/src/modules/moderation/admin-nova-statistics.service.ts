import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import {
  requireModerationTransactionAuthorization
} from './moderation.authorization.js';

function gate(){

  if(
    process.env.MODERATION_REVIEW_ENABLED!=='true'||
    !['development','test'].includes(
      process.env.NODE_ENV??''
    )
  ){
    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );
  }

}

type Metric={
  id:string;
  label:string;
  total:number;
  detailLabel?:string;
  detail?:number;
};

export async function readAdminNovaStatistics(
  actor:CommunityActor
){

  gate();

  return getPrismaClient().$transaction(

    async tx=>{

      const admin=
        await requireModerationTransactionAuthorization(
          tx,actor
        );

      const canReadUsers=
        actor.kind==='AUTHENTICATED'&&
        actor.principal.permissions.includes('role.manage');

      const metrics:Metric[]=[];

      // ACCOUNT STATISTICS
      // Keep existing role.manage boundary.

      if(canReadUsers){

        metrics.push({
          id:'users',
          label:'Người dùng',
          total:await tx.users.count({
            where:{deleted_at:null}
          }),
          detailLabel:'Đang hoạt động',
          detail:await tx.users.count({
            where:{
              deleted_at:null,
              status:'ACTIVE'
            }
          })
        });

      }

      // COMMUNITY STATISTICS

      metrics.push({

        id:'posts',
        label:'Bài viết cộng đồng',

        total:await tx.posts.count({
          where:{deleted_at:null}
        }),

        detailLabel:'Đã đăng',

        detail:await tx.posts.count({
          where:{
            deleted_at:null,
            status:'APPROVED'
          }
        })

      });

      metrics.push({

        id:'groups',
        label:'Nhóm cộng đồng',

        total:await tx.community_groups.count({
          where:{deleted_at:null}
        }),

        detailLabel:'Đang hoạt động',

        detail:await tx.community_groups.count({
          where:{
            deleted_at:null,
            status:'ACTIVE'
          }
        })

      });

      // ORGANIZATIONS AND CAMPAIGNS

      metrics.push({

        id:'organizations',
        label:'Tổ chức',

        total:await tx.organizations.count(),

        detailLabel:'Đã duyệt',

        detail:await tx.organizations.count({
          where:{status:'APPROVED'}
        })

      });

      metrics.push({

        id:'campaigns',
        label:'Chiến dịch thiện nguyện',

        total:await tx.campaigns.count()

      });

      // MUTUAL AID

      metrics.push({

        id:'support',
        label:'Yêu cầu hỗ trợ',

        total:await tx.support_requests.count(),

        detailLabel:'Trạng thái APPROVED',

        detail:await tx.support_requests.count({
          where:{status:'APPROVED'}
        })

      });

      metrics.push({

        id:'resources',
        label:'Vật phẩm cho tặng',

        total:await tx.donation_resources.count(),

        detailLabel:'Đang khả dụng',

        detail:await tx.donation_resources.count({
          where:{status:'AVAILABLE'}
        })

      });

      metrics.push({

        id:'supportRegistrations',
        label:'Đăng ký hỗ trợ',

        total:await tx.support_pledges.count(),

        detailLabel:'Đã hoàn thành',

        detail:await tx.support_pledges.count({
          where:{status:'COMPLETED'}
        })

      });

      metrics.push({

        id:'resourceRegistrations',
        label:'Đăng ký nhận vật phẩm',

        total:await tx.resource_requests.count()

      });

      // VOLUNTEER STATISTICS

      metrics.push({

        id:'volunteers',
        label:'Hồ sơ tình nguyện viên',

        total:await tx.volunteer_profiles.count()

      });

      metrics.push({

        id:'volunteerRegistrations',
        label:'Đăng ký tình nguyện',

        total:await tx.volunteer_registrations.count()

      });

      // Personal community report scope only.
      // Never read report contents or private messages.

      metrics.push({

        id:'reports',
        label:'Báo cáo bài viết cá nhân chờ xử lý',

        total:await tx.reports.count({

          where:{
            status:'PENDING',

            reporter_id:{not:admin},

            support_request_id:null,
            resource_id:null,
            campaign_id:null,
            comment_id:null,

            posts:{
              is:{
                organization_id:null,
                group_id:null,
                deleted_at:null,
                author_id:{not:admin}
              }
            }

          }

        })

      });

      await requireModerationTransactionAuthorization(
        tx,actor
      );

      gate();

      return {
        source:'MYSQL',
        generatedAt:new Date().toISOString(),
        metrics
      };

    },

    {
      isolationLevel:'Serializable',
      timeout:15000
    }

  );

}