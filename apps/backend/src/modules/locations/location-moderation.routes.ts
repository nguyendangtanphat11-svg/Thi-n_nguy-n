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
 listLocationReviewQueue,
 getLocationReviewDetail,
 decideLocationSuggestion
} from './location-moderation.service.js';

export function mountLocationModeration(
 router:Router
){

 if(!locationCategoriesEnabled())return;

 const root='/admin/location-suggestions';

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
   listLocationReviewQueue(
    getCommunityActor(req),
    req.query
   ),
   {query:true}
  )

 );

 router.get(

  root+'/:suggestionId',

  (_req,res,next)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.vary('Authorization');
    next();
  },
  ...communityReadMiddleware(
   'read','required'
  ),

  action(req=>
   getLocationReviewDetail(
    getCommunityActor(req),
    req.params.suggestionId
   )
  )

 );

 router.post(

  root+'/:suggestionId/decision',

  (_req,res,next)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.vary('Authorization');
    next();
  },
  ...communityWriteMiddleware(
   'moderation','json'
  ),

  action(req=>
   decideLocationSuggestion(
    getCommunityActor(req),
    req.params.suggestionId,
    req.body
   )
  )

 );

}
