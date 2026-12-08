import { readAdminSystemOverview } from './admin-dashboard.service.js';
import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware } from '../../middlewares/community-http.middleware.js';
import { getCommunityActor } from '../../middlewares/authentication.middleware.js';
import { communityEmptyBodySchema } from '../community/community.validator.js';
import { listOwnModerationAudit } from '../audit/own-moderation-audit.service.js';
import { readAdminDashboard } from './admin-dashboard.service.js';

export const adminDashboardRouter = createCommunityRouter(router => {

  router.get(
    '/admin/dashboard/overview',
    ...communityReadMiddleware('read','required'),
    async(req,res,next)=>{

      try{

        communityEmptyBodySchema.parse(req.query);

        res.setHeader('Cache-Control','no-store');
        res.vary('Authorization');

        res.json(await readAdminSystemOverview(
          getCommunityActor(req)
        ));

      }catch(e){

        next(e);
      }
    }
  );

  router.get('/admin/audit/own', ...communityReadMiddleware('read','required'), async (req,res,next) => {
    try {
      res.setHeader('Cache-Control','no-store'); res.vary('Authorization');
      res.json(await listOwnModerationAudit(getCommunityActor(req),req.query));
    } catch(e) { next(e); }
  });
  router.get('/admin/dashboard/statistics', ...communityReadMiddleware('read', 'required'), async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store'); res.vary('Authorization');
      communityEmptyBodySchema.parse(req.query);
      res.json(await readAdminDashboard(getCommunityActor(req)));
    } catch (error) { next(error); }
  });
});
