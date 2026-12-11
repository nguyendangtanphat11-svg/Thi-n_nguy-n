import {volunteerProductionEnabled} from '../modules/volunteers/production.config.js';
import {mountLocationReports} from '../modules/locations/location-report.routes.js';
import {mountLocationPublication} from '../modules/locations/location-publication.routes.js';
import {mountLocationVerification} from '../modules/locations/location-verification.routes.js';
import {mountLocationModeration} from '../modules/locations/location-moderation.routes.js';
import {mountLocationSuggestions} from '../modules/locations/location-suggestion.routes.js';
import {
 locationCategoriesEnabled,
 publicLocationDirectoryEnabled,
 listLocationCategories
} from '../modules/locations/location-foundation.service.js';

import {aidReportsEnabled} from './mutual-aid-report.routes.js';
import {directPublishEnabled} from '../modules/support/direct-publish.policy.js';
import {getPrismaClient} from '../config/prisma.js';
import {createCommunityRouter} from '../modules/community/community-router.js';
import {communityReadMiddleware} from '../middlewares/community-http.middleware.js';
import {action} from '../modules/resources/controller.js';
import {resourceDirectPublishEnabled,resourceMultiItemConfigured} from '../modules/resources/policy.js';
import {resourceItemsTableExists} from '../modules/resources/repository.js';

export const mutualAidDirectoryRouter=createCommunityRouter(router=>{

 mountLocationSuggestions(router);
 mountLocationModeration(router);
 mountLocationVerification(router);
 mountLocationPublication(router);
 mountLocationReports(router);

 if(publicLocationDirectoryEnabled()){

  router.get(
   '/location-categories',
   ...communityReadMiddleware('read','optional'),
   action(async()=>listLocationCategories())
  );

 }
 router.get('/mutual-aid/availability',...communityReadMiddleware('read','optional'),action(async()=>{
  const nonProduction=process.env.NODE_ENV!=='production';
  const developmentOrTest=['development','test'].includes(process.env.NODE_ENV??'development');
  const support=process.env.SUPPORT_MANAGEMENT_ENABLED==='true';
  // PROD-02.9A
  const resource =
    process.env.RESOURCE_MANAGEMENT_ENABLED === "true" &&
    (
      nonProduction ||
      (
        process.env.PROD_RESOURCE_READ_ENABLED === "true" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true"
      )
    );
  const resourceDirectPublish=resource&&resourceDirectPublishEnabled();
  const resourceWrite=resource&&(nonProduction||resourceDirectPublish);
  const resourceMultiItem=resourceWrite&&resourceMultiItemConfigured()&&await resourceItemsTableExists(getPrismaClient());
  return {support,publicLocationCategories:publicLocationDirectoryEnabled(),locationCommunityWrite:locationCategoriesEnabled(),wholePackageForNewPosts:process.env.MUTUAL_AID_WHOLE_PACKAGE_ENABLED==='true',resourceMultiItem,publicOrganizations:process.env.ORGANIZATION_PUBLIC_DIRECTORY_ENABLED==='true',aidReports:aidReportsEnabled(),supportDirectPublish:support&&directPublishEnabled(),
   resource,resourceWrite,resourceDirectPublish,
   volunteer:(process.env.NODE_ENV === 'production' ? volunteerProductionEnabled() : (developmentOrTest&&process.env.VOLUNTEER_MANAGEMENT_ENABLED==='true')),
   handover:developmentOrTest&&process.env.HANDOVER_MANAGEMENT_ENABLED==='true'};
 }));
 // PROD-02.11B
 router.get(
  '/mutual-aid/areas',

  (_req, res, next) => {

   res.setHeader(
    'Cache-Control',
    'private, no-store'
   );

   res.vary('Authorization');

   next();
  },

  ...communityReadMiddleware('read','optional'),

  action(async()=>{
  const rows=await getPrismaClient().administrative_areas.findMany({where:{is_active:true},
   select:{id:true,name:true},orderBy:{id:'asc'},take:500});
  const publicRows = process.env.NODE_ENV === 'production'
   ? rows.filter(row => !/\bDEV\b/i.test(row.name))
   : rows;

  return publicRows.map(row => ({
   id: String(row.id),
   name: row.name
  }));
 }));
});
