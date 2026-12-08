import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware} from '../../middlewares/community-http.middleware.js';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {getAdminVerificationSummary} from './administration-verification.service.js';
// Explicit registration is deferred to integration; this route has no mutations.
export const adminVerificationSummaryRouter=createCommunityRouter(router=>{
  router.get('/admin/verification/summary',...communityReadMiddleware('read','required'),async(req,res,next)=>{
    try{res.setHeader('Cache-Control','no-store');res.vary('Authorization');res.json(await getAdminVerificationSummary(getCommunityActor(req),req.query));}catch(error){next(error);}
  });
});
