import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { getCommunityActor } from '../../middlewares/authentication.middleware.js';
import { communityEmptyBodySchema } from '../community/community.validator.js';
import { readAdminRoleRevocationCandidates, revokeAdminUserRole } from './admin-role-revocation.service.js';
// Register only after workspace typecheck and integration acceptance. Default off in service.
export const adminRoleRevocationRouter = createCommunityRouter(router => {
  router.get('/admin/users/:userId/role-revocations',...communityReadMiddleware('read','required'),async(req,res,next)=>{
    try { res.setHeader('Cache-Control','no-store'); res.vary('Authorization'); communityEmptyBodySchema.parse(req.query);
      res.json(await readAdminRoleRevocationCandidates(getCommunityActor(req),req.params.userId)); } catch(error) { next(error); }
  });
  router.post('/admin/users/:userId/role-revocations',...communityWriteMiddleware('moderation','json'),async(req,res,next)=>{
    try { res.setHeader('Cache-Control','no-store'); res.vary('Authorization'); communityEmptyBodySchema.parse(req.query);
      res.json(await revokeAdminUserRole(getCommunityActor(req),req.params.userId,req.body)); } catch(error) { next(error); }
  });
});
