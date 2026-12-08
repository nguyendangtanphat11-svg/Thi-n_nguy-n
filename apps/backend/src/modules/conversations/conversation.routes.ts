// 11.3.5 — intentionally NOT mounted in api-v1.routes.ts.
// Do not use this factory until an isolated Prisma adapter and independently
// reviewed synthetic fixture evidence source exist. No default provider.
import type { RequestHandler } from 'express';
import { getAuthenticatedPrincipal } from '../../middlewares/authentication.middleware.js';
import { requirePermission } from '../../middlewares/authorization.middleware.js';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { createCommunityRouter } from '../community/community-router.js';
import { bindConversationHttpServices, conversationHttpEnabled, conversationHttpRoutes, conversationUnavailable, executeConversationHttp, type ConversationRunners } from './conversation-http.controller.js';

type Principal=ReturnType<typeof getAuthenticatedPrincipal>;
// Each runner must capture this exact principal, revalidate the real session
// in its own Serializable Prisma transaction and obtain independent evidence.
export type ConversationTestRunnerFactory=(principal:Principal)=>ConversationRunners;
export function createConversationTestRouter(bindRunners:ConversationTestRunnerFactory){
  if(!conversationHttpEnabled()||typeof bindRunners!=='function')throw new Error('Conversation test router disabled');
  return createCommunityRouter(router=>{
    for(const route of conversationHttpRoutes){
      const gate:RequestHandler=(_req,res,next)=>{
        res.setHeader('Cache-Control','no-store');res.vary('Authorization');
        if(!conversationHttpEnabled(route.operation)){const r=conversationUnavailable();res.status(r.status).json(r.body);return;}
        next();
      };
      // Reuse bounded existing test budgets; no changes to global limiter config.
      const boundary=route.method==='get'?communityReadMiddleware('read'):communityWriteMiddleware('interaction',route.body);
      const handle:RequestHandler=async(req,res)=>{
        const principal=getAuthenticatedPrincipal(req);
        const result=await executeConversationHttp(route.operation,{userId:principal.user.id,roles:principal.user.roles,permissions:principal.permissions},{params:req.params,query:req.query,body:req.body},()=>bindConversationHttpServices(bindRunners(principal)));
        if(result.status===204){res.status(204).end();return;}
        res.status(result.status).json(result.body);
      };
      router[route.method](route.path,gate,...boundary,requirePermission('message.use'),handle);
    }
  });
}
