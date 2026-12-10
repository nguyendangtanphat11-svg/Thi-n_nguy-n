import type {Router,RequestHandler} from 'express';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {
 communityReadMiddleware,
 communityWriteMiddleware
} from '../../middlewares/community-http.middleware.js';
import {action} from '../organizations/organization.controller.js';
import {locationCategoriesEnabled,publicLocationDirectoryEnabled} from './location-foundation.service.js';

import {
 listPublicationQueue,
 publishVerifiedLocation,
 listPublicLocations,
 getPublicLocation
} from './location-publication.service.js';

const noStore:RequestHandler=(_req,res,next)=>{

 res.setHeader('Cache-Control','private, no-store');

 res.vary('Authorization');

 next();

};

export function mountLocationPublication(
 router:Router
){

 if(locationCategoriesEnabled()){
  router.get(
   '/admin/locations/publication-queue',
   noStore,
   ...communityReadMiddleware('read','required'),
   action(req=>listPublicationQueue(getCommunityActor(req),req.query),{query:true})
  );
  router.post(
   '/admin/locations/:locationId/publish',
   noStore,
   ...communityWriteMiddleware('moderation','json'),
   action(req=>publishVerifiedLocation(getCommunityActor(req),req.params.locationId,req.body))
  );
 }

 if(!publicLocationDirectoryEnabled())return;

 router.get(

  '/locations',

  noStore,

  ...communityReadMiddleware('read','optional'),

  action(req=>listPublicLocations(req.query),{
   query:true
  })

 );

 router.get(

  '/locations/:locationId',

  noStore,

  ...communityReadMiddleware('read','optional'),

  action(req=>getPublicLocation(
   req.params.locationId
  ))

 );

}
