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
 createLocationSuggestion,
 listOwnLocationSuggestions
} from './location-suggestion.service.js';

export function mountLocationSuggestions(
 router:Router
){

 if(!locationCategoriesEnabled())return;

 const path='/me/location-suggestions';

 router.get(

  path,

  ...communityReadMiddleware(
   'read','required'
  ),

  action(req=>
   listOwnLocationSuggestions(
    getCommunityActor(req),
    req.query
   ),
   {query:true}
  )

 );

 router.post(

  path,

  ...communityWriteMiddleware(
   'postWrite','json'
  ),

  action(req=>
   createLocationSuggestion(
    getCommunityActor(req),
    req.body
   ),
   {created:true}
  )

 );

}