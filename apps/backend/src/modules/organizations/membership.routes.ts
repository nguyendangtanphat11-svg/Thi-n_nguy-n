import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {actor,id,action} from './organization.controller.js';
import {membershipHttpEnabled,membershipManagementEnabled} from './membership-http.config.js';
import {listManagedMembers,decideMember,leaveOrganization} from './membership.service.js';
import {ownMembershipList,ownMembershipDetail,requestMembership} from './membership-registration.service.js';

export function createOrganizationMembershipRouter(){
 return createCommunityRouter(router=>{
  if(!membershipHttpEnabled(process.env))return;
    const noStore: import('express').RequestHandler =
      (_req,res,next)=>{
        res.setHeader('Cache-Control','private, no-store');
        res.vary('Authorization');
        next();
      };

    const read = [
      noStore,
      ...communityReadMiddleware('read','required')
    ];
    const bodyless = [
      noStore,
      ...communityWriteMiddleware('profileWrite','none')
    ];
  const own='/me/organization-memberships';
  const org='/me/organizations/:organizationId';
  router.get(own,...read,action(req=>ownMembershipList(actor(req),req.query),{query:true}));
  router.get(own+'/:organizationId',...read,action(req=>ownMembershipDetail(actor(req),id(req))));
  router.post(own+'/:organizationId/leave',...bodyless,action(req=>leaveOrganization(actor(req),id(req))));
  // Keep exit available even when enrollment is disabled. All management and
  // recruitment routes stay absent until both existing policy gates are open.
  if(!membershipManagementEnabled())return;
    const decision = [
      noStore,
      ...communityWriteMiddleware('profileWrite','json')
    ];
  router.post(own+'/:organizationId/request',...bodyless,action(req=>requestMembership(actor(req),id(req)),{created:true}));
  router.get(org+'/members',...read,action(req=>listManagedMembers(actor(req),id(req),req.query),{query:true}));
  router.post(org+'/members/:membershipId/decision',...decision,action(req=>decideMember(actor(req),id(req),id(req,'membershipId'),req.body)));
 });
}
