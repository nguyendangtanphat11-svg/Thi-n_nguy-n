import { getPrismaClient } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CommunityActor } from '../community/community.types.js';
import { CommunityError } from '../../errors/community.error.js';
import { requireModerationTransactionAuthorization } from '../moderation/moderation.authorization.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';
import { dashboardWindows } from './dashboard-window.js';

// Match current Community moderation boundary. Never count organization content,
// private messages, other report kinds, or the moderator's own content.
function gate() {
  if (process.env.MODERATION_REVIEW_ENABLED !== 'true' || !['development', 'test'].includes(process.env.NODE_ENV ?? '')) {
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}
export async function readAdminDashboard(actor: CommunityActor) {

  // FIX-PROD-02.12A.1
  function requireDashboardReadEnabled() {

    if (process.env.NODE_ENV === "production") {

      if (
        process.env.PROD_ADMIN_DASHBOARD_ENABLED !== "true"
      ) {

        throw new CommunityError(
          "COMMUNITY_SERVICE_UNAVAILABLE"
        );
      }

      return;
    }

    gate();
  }
  requireDashboardReadEnabled();
  try {
    return await getPrismaClient().$transaction(async tx => {
      const moderator = await requireModerationTransactionAuthorization(tx, actor);
      const canReadUsers = actor.kind === 'AUTHENTICATED' && actor.principal.permissions.includes('role.manage');
      const now = new Date();
      const posts: Prisma.postsWhereInput = {
        organization_id: null, group_id: null, deleted_at: null, author_id: { not: moderator },
        users: { is: { status: 'ACTIVE', deleted_at: null } },
      };
      const comments: Prisma.commentsWhereInput = {
        deleted_at: null, author_id: { not: moderator }, users: { is: { status: 'ACTIVE', deleted_at: null } },
        posts: { is: { organization_id: null, group_id: null, deleted_at: null, status: 'APPROVED', post_categories: { is: { is_active: true } } } },
      };
      const reports: Prisma.reportsWhereInput = {
        support_request_id: null, resource_id: null, campaign_id: null, reporter_id: { not: moderator }, status: 'PENDING',
        OR: [
          { post_id: { not: null }, comment_id: null, posts: { is: { organization_id: null, group_id: null, author_id: { not: moderator } } } },
          { post_id: null, comment_id: { not: null }, comments: { is: { author_id: { not: moderator }, posts: { is: { organization_id: null, group_id: null, author_id: { not: moderator } } } } } },
        ],
      };
      const users: Prisma.usersWhereInput = { deleted_at: null };
      const [postCount, commentCount, pendingPosts, pendingComments, pendingReports, userCount, activeUsers] = await Promise.all([
        tx.posts.count({ where: posts }), tx.comments.count({ where: comments }),
        tx.posts.count({ where: { ...posts, status: 'PENDING' } }), tx.comments.count({ where: { ...comments, status: 'PENDING' } }),
        tx.reports.count({ where: reports }),
        canReadUsers ? tx.users.count({ where: users }) : Promise.resolve(null),
        canReadUsers ? tx.users.count({ where: { ...users, status: 'ACTIVE' } }) : Promise.resolve(null),
      ]);
      const days = await Promise.all(dashboardWindows(now).map(async ({ day, from, to }) => {
        const created_at = { gte: from, lt: to };
        const [p, c, u] = await Promise.all([
          tx.posts.count({ where: { ...posts, created_at } }), tx.comments.count({ where: { ...comments, created_at } }),
          canReadUsers ? tx.users.count({ where: { ...users, created_at } }) : Promise.resolve(null),
        ]);
        return { day, posts: p, comments: c, users: u };
      }));
      await requireModerationTransactionAuthorization(tx, actor);
      requireDashboardReadEnabled();
      return { generatedAt: now.toISOString(), timezone: 'UTC', totals: { posts: postCount, comments: commentCount, pendingPosts, pendingComments, pendingReports, users: userCount, activeUsers }, days };
    }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable", timeout: 15000 });
  } catch (error) { throw mapInteractionDatabaseError(error); }
}


// ADMIN-03.2 - Aggregate system overview.
// No private messages, addresses or financial details.

export async function readAdminSystemOverview(
  actor:CommunityActor
){

  gate();

  try{

    return await getPrismaClient().$transaction(async tx=>{

      const admin=
        await requireModerationTransactionAuthorization(
          tx,actor
        );

      const canReadUsers=
        actor.kind==='AUTHENTICATED'&&
        actor.principal.permissions.includes('role.manage');

      const canReviewOrganizations=
        actor.kind==='AUTHENTICATED'&&
        actor.principal.permissions.includes('verification.review');

      const now=new Date();

      const posts:Prisma.postsWhereInput={
        deleted_at:null,
        organization_id:null
      };

      // Match the existing personal community report scope.
      const reportScope:Prisma.reportsWhereInput={
        support_request_id:null,
        resource_id:null,
        campaign_id:null,
        reporter_id:{not:admin},
        status:'PENDING',
        OR:[
          {
            post_id:{not:null},
            comment_id:null,
            posts:{
              is:{
                organization_id:null,
                group_id:null,
                author_id:{not:admin}
              }
            }
          },
          {
            post_id:null,
            comment_id:{not:null},
            comments:{
              is:{
                author_id:{not:admin},
                posts:{
                  is:{
                    organization_id:null,
                    group_id:null,
                    author_id:{not:admin}
                  }
                }
              }
            }
          }
        ]
      };

      const [
        users,
        activeUsers,
        postCount,
        groups,
        organizations,
        campaigns,
        supportRequests,
        resources,
        volunteers,
        supportRegistrations,
        resourceRegistrations,
        agreements,
        agreed,
        pendingOrganizations,
        pendingReports
      ]=await Promise.all([

        canReadUsers
          ?tx.users.count({
            where:{deleted_at:null}
          })
          :Promise.resolve(null),

        canReadUsers
          ?tx.users.count({
            where:{
              deleted_at:null,
              status:'ACTIVE'
            }
          })
          :Promise.resolve(null),

        tx.posts.count({where:posts}),

        tx.community_groups.count({
          where:{deleted_at:null}
        }),

        tx.organizations.count(),

        tx.campaigns.count(),

        tx.support_requests.count(),

        tx.donation_resources.count(),

        tx.volunteer_profiles.count(),

        tx.support_pledges.count(),

        tx.resource_requests.count(),

        tx.aid_agreements.count(),

        tx.aid_agreements.count({
          where:{status:'AGREED'}
        }),

        canReviewOrganizations
          ?tx.organization_verifications.count({
            where:{status:'PENDING'}
          })
          :Promise.resolve(null),

        tx.reports.count({
          where:reportScope
        })

      ]);

      // Reuse existing seven-day UTC windows.

      const activity=await Promise.all(
        dashboardWindows(now).map(
          async({day,from,to})=>{

            const created_at={
              gte:from,
              lt:to
            };

            const [p,s,r]=await Promise.all([

              tx.posts.count({
                where:{
                  ...posts,
                  created_at
                }
              }),

              tx.support_requests.count({
                where:{created_at}
              }),

              tx.donation_resources.count({
                where:{created_at}
              })

            ]);

            return {
              day,
              posts:p,
              support:s,
              resources:r
            };
          }
        )
      );

      await requireModerationTransactionAuthorization(
        tx,actor
      );

      gate();

      return {

        generatedAt:now.toISOString(),

        totals:{
          users,
          activeUsers,
          posts:postCount,
          groups,
          organizations,
          campaigns,
          supportRequests,
          resources,
          volunteers,
          supportRegistrations,
          resourceRegistrations,
          agreements,
          agreed,
          pendingOrganizations,
          pendingReports
        },

        activity

      };

    },{
      isolationLevel:'Serializable',
      timeout:15000
    });

  }catch(e){

    throw mapInteractionDatabaseError(e);
  }
}