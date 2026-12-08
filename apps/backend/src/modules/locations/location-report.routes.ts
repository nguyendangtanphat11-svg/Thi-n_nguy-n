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
 createLocationReport,
 listOwnLocationReports,
 listLocationReportQueue,
 decideLocationReport
} from './location-report.service.js';

export function mountLocationReports(
 router:Router
){

 if(!locationCategoriesEnabled())return;

 router.post(

  '/locations/:locationId/reports',

  ...communityWriteMiddleware(
   'interaction','json'
  ),

  action(req=>createLocationReport(

   getCommunityActor(req),

   req.params.locationId,

   req.body

  ),{created:true})

 );

 router.get(

  '/me/location-reports',

  ...communityReadMiddleware(
   'read','required'
  ),

  action(req=>listOwnLocationReports(

   getCommunityActor(req),

   req.query

  ),{query:true})

 );

 router.get(

  '/admin/location-reports/queue',

  ...communityReadMiddleware(
   'read','required'
  ),

  action(req=>listLocationReportQueue(

   getCommunityActor(req),

   req.query

  ),{query:true})

 );

 router.post(

  '/admin/location-reports/:reportId/decision',

  ...communityWriteMiddleware(
   'moderation','json'
  ),

  action(req=>decideLocationReport(

   getCommunityActor(req),

   req.params.reportId,

   req.body

  ))

 );

}