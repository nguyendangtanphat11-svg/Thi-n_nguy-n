import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware } from '../../middlewares/community-http.middleware.js';
import { actor, id, action } from '../organizations/organization.controller.js';
import { organizationResourceHttpEnabled } from './organization-resource-http.config.js';
import { listOrganizationResources, organizationResourceDetail } from './organization-resource.service.js';
import { getOrganizationResourceStatistics } from './organization-resource-statistics.service.js';

export function createOrganizationResourceRouter() {
  return createCommunityRouter(router => {
    if (!organizationResourceHttpEnabled(process.env)) return;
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
    const base = '/me/organizations/:organizationId/resources';
    router.get(base, ...read, action(req => listOrganizationResources(actor(req), id(req), req.query), {query: true}));
    // Static route must precede the parameterized detail route.
    router.get(base + '/statistics', ...read, action(req => getOrganizationResourceStatistics(actor(req), id(req))));
    router.get(base + '/:resourceId', ...read, action(req => organizationResourceDetail(actor(req), id(req), id(req, 'resourceId'))));
    // Deliberately no write, public, sponsor or campaign allocation routes.
  });
}
