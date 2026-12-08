import {createCommunityRouter} from '../community/community-router.js';
import {communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {getAuthenticatedPrincipal,validatePrincipalAccess} from '../../middlewares/authentication.middleware.js';
import {readBearerToken} from '../auth/session-http.middleware.js';
import {authenticateSession} from '../auth/session.service.js';
import {runtimeConfig,parseGuideBody,createRuntimeGuide} from './nova-runtime.service.js';
export function createNovaRuntimeRouter(){
 const config=runtimeConfig(process.env);
 const guide=config?createRuntimeGuide(config):null;
 return createCommunityRouter(router=>{
  if(!guide)return;
  router.post('/me/nova/runtime-guide',...communityWriteMiddleware('interaction','json'),async(req,res,next)=>{
   try{
    if(!runtimeConfig(process.env)){res.sendStatus(404);return;}
    const p=getAuthenticatedPrincipal(req);validatePrincipalAccess(p);
    if(p.user.roles.includes('ADMIN')||p.permissions.includes('community.moderate')||!p.user.roles.length||!p.user.roles.every(r=>['USER','VOLUNTEER','SPONSOR','COORDINATOR'].includes(r))){res.sendStatus(403);return;}
    const key=parseGuideBody(req.body);if(!key||Object.keys(req.query).length){res.status(400).json({code:'INVALID_GUIDE'});return;}
    const result=await guide(key);
    const fresh=await authenticateSession(readBearerToken(req));validatePrincipalAccess(fresh);
    if(fresh.user.id!==p.user.id||fresh.session.id!==p.session.id||fresh.user.roles.includes('ADMIN')||fresh.permissions.includes('community.moderate')||!fresh.user.roles.length||!fresh.user.roles.every(r=>['USER','VOLUNTEER','SPONSOR','COORDINATOR'].includes(r))){res.sendStatus(403);return;}
    if(!runtimeConfig(process.env)){res.sendStatus(404);return;}
    res.json(result);
   }catch(error){next(error);}
  });
 });
}
