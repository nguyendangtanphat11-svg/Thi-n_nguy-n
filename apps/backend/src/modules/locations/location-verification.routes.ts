import type {Router} from 'express';
import {
 getCommunityActor
} from '../../middlewares/authentication.middleware.js';
import {
 communityReadMiddleware,
 communityWriteMiddleware
} from '../../middlewares/community-http.middleware.js';
import {
 action
} from '../organizations/organization.controller.js';
import {
 locationCategoriesEnabled
} from './location-foundation.service.js';
import {
 listLocationVerificationQueue,
 listEligibleLocationOrganizations,
 verifyApprovedLocation
} from './location-verification.service.js';

export function mountLocationVerification(
 router:Router
){

 if(!locationCategoriesEnabled())return;

 const root='/admin/location-verifications';

 router.get(

  root+'/queue',

  ...communityReadMiddleware(
   'read','required'
  ),

  action(req=>
   listLocationVerificationQueue(
    getCommunityActor(req),
    req.query
   ),
   {query:true}
  )

 );

 router.get(
  root+'/:suggestionId/organizations',
  ...communityReadMiddleware('read','required'),
  action(req=>listEligibleLocationOrganizations(
   getCommunityActor(req),
   req.params.suggestionId,
   req.query
  ),{query:true})
 );

 router.post(

  root+'/:suggestionId/verify',

  ...communityWriteMiddleware(
   'moderation','json'
  ),

  action(req=>
   verifyApprovedLocation(
    getCommunityActor(req),
    req.params.suggestionId,
    req.body
   ),
   {created:true}
  )

 );

}