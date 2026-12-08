import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {action,actor,id} from '../resources/controller.js';
import * as service from './service.js';

export function createHandoverRouter(){
 return createCommunityRouter(router=>{
  const read=communityReadMiddleware('read','required'),write=communityWriteMiddleware('postWrite','json');
  const empty=communityWriteMiddleware('postWrite','none'),root='/handovers/:handoverId';
  const key=(req:Parameters<typeof id>[0])=>id(req,'handoverId');
  router.get('/me/handovers',...read,action(req=>service.list(actor(req),req.query),{query:true}));
  router.get('/handovers/coordinator/list',...read,action(req=>service.list(actor(req),req.query,true),{query:true}));
  router.post('/handovers',...write,action(req=>service.create(actor(req),req.body),{created:true}));
  router.get(root,...read,action(req=>service.detail(actor(req),key(req))));
  router.get(root+'/items',...read,action(async req=>(await service.detail(actor(req),key(req)) as Awaited<ReturnType<typeof service.detail>> & {items:unknown}).items));
  router.get(root+'/confirmations',...read,action(async req=>(await service.detail(actor(req),key(req)) as Awaited<ReturnType<typeof service.detail>> & {confirmations:unknown}).confirmations));
  router.get(root+'/receipt',...read,action(req=>service.detail(actor(req),key(req),'receipt')));
  router.get(root+'/history',...read,action(req=>service.detail(actor(req),key(req),'history')));
  router.get(root+'/appointments',...read,action(req=>service.detail(actor(req),key(req),'appointments')));
  router.post(root+'/cancel',...empty,action(req=>service.cancel(actor(req),key(req))));
  router.post(root+'/confirmations',...write,action(req=>service.confirm(actor(req),key(req),req.body)));
 });
}
