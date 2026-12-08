import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware} from '../../middlewares/community-http.middleware.js';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {getOwnAdministrationAudit,getAdministrationOperationsStatus} from './administration-operations.service.js';
// Mount at Task 12.8 only after integration acceptance. No write endpoints.
export const adminOperationsRouter=createCommunityRouter(router=>{
  router.get('/admin/audit/administration/own',...communityReadMiddleware('read','required'),async(req,res,next)=>{
    try{res.setHeader('Cache-Control','no-store');res.vary('Authorization');res.json(await getOwnAdministrationAudit(getCommunityActor(req),req.query));}catch(error){next(error);}
  });
  router.get('/admin/operations/status',...communityReadMiddleware('read','required'),async(req,res,next)=>{
    try{res.setHeader('Cache-Control','no-store');res.vary('Authorization');res.json(await getAdministrationOperationsStatus(getCommunityActor(req),req.query));}catch(error){next(error);}
  });
});
