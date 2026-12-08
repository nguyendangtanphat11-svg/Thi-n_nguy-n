// Unmounted test router. Existing middleware, no new dependencies.
import type { RequestHandler } from 'express';
import { getAuthenticatedPrincipal } from '../../middlewares/authentication.middleware.js';
import { requirePermission } from '../../middlewares/authorization.middleware.js';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { createCommunityRouter } from '../community/community-router.js';
import { bindMessageServices, executeMessageHttp, messageHttpRoutes, messageHttpEnabled, messageUnavailable, type MessageRunners } from './message-http.controller.js';
export type MessageTestRunnerFactory=(principal:ReturnType<typeof getAuthenticatedPrincipal>)=>MessageRunners;
export function createMessageTestRouter(factory:MessageTestRunnerFactory){
 if(!messageHttpEnabled()||typeof factory!=='function')throw Error('Message test router disabled');
 return createCommunityRouter(router=>{for(const route of messageHttpRoutes){
 const gate:RequestHandler=(_req,res,next)=>{res.setHeader('Cache-Control','no-store');res.vary('Authorization');if(!messageHttpEnabled(route.op)){const r=messageUnavailable();res.status(r.status).json(r.body);return;}next();};
 const boundary=route.group==='read'?communityReadMiddleware('read'):communityWriteMiddleware(route.group,'json');
 const handle:RequestHandler=async(req,res)=>{const p=getAuthenticatedPrincipal(req);const r=await executeMessageHttp(route.op,{userId:p.user.id,roles:p.user.roles,permissions:p.permissions},{params:req.params,query:req.query,body:req.body},()=>bindMessageServices(factory(p)));res.status(r.status).json(r.body);};
 router[route.method](route.path,gate,...boundary,requirePermission(route.permission),handle);
 }});
}
