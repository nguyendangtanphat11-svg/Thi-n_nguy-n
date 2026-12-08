// PROD-02.12B.5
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

  (_req,res,next)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.vary('Authorization');
    next();
  },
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
  (_req,res,next)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.vary('Authorization');
    next();
  },
  ...communityReadMiddleware('read','required'),
  action(req=>listEligibleLocationOrganizations(
   getCommunityActor(req),
   req.params.suggestionId,
   req.query
  ),{query:true})
 );

 router.post(

  root+'/:suggestionId/verify',

  (_req,res,next)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.vary('Authorization');
    next();
  },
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
