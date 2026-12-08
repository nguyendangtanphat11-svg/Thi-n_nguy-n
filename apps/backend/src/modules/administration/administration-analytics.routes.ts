import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware} from '../../middlewares/community-http.middleware.js';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {getAdminAnalytics} from './administration-analytics.service.js';
// Not mounted until Task 12.8 integration and DB acceptance.
export const adminAnalyticsRouter=createCommunityRouter(router=>{
  router.get('/admin/analytics/summary',...communityReadMiddleware('read','required'),async(req,res,next)=>{
    try{res.setHeader('Cache-Control','no-store');res.vary('Authorization');res.json(await getAdminAnalytics(getCommunityActor(req),req.query));}catch(error){next(error);}
  });
});
