import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { getCommunityActor } from '../../middlewares/authentication.middleware.js';
import { inviteAdminUser } from './admin-user-invite.service.js';
import { listAdminUsers, readAdminUser } from './admin-users.service.js';
import { manageAdminAccount } from './admin-account-action.service.js';
import { communityEmptyBodySchema } from '../community/community.validator.js';
export const adminUsersRouter = createCommunityRouter(router => {
  router.get('/admin/users/list', ...communityReadMiddleware('read', 'required'), async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store'); res.vary('Authorization');
      res.json(await listAdminUsers(getCommunityActor(req), req.query));
    } catch (error) { next(error); }
  });
  router.get('/admin/users/:userId/detail', ...communityReadMiddleware('read','required'), async (req,res,next)=>{
    try {communityEmptyBodySchema.parse(req.query);res.setHeader('Cache-Control','no-store');res.vary('Authorization');res.json(await readAdminUser(getCommunityActor(req),req.params.userId));}catch(error){next(error);}
  });
  router.post('/admin/users/invite', ...communityWriteMiddleware('moderation','json'), async (req,res,next)=>{
    try {communityEmptyBodySchema.parse(req.query);res.setHeader('Cache-Control','no-store');res.status(201).json(await inviteAdminUser(getCommunityActor(req),req.body));}catch(error){next(error);}
  });
  router.post('/admin/users/:userId/manage', ...communityWriteMiddleware('moderation', 'json'), async (req,res,next) => {
    try { communityEmptyBodySchema.parse(req.query); res.json(await manageAdminAccount(getCommunityActor(req), req.params.userId, req.body)); } catch(error) { next(error); }
  });
});
