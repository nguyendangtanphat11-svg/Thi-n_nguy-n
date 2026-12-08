import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware } from '../../middlewares/community-http.middleware.js';
import { actor, id, action } from './organization.controller.js';
import { organizationCoordinationHttpEnabled } from './coordination-http.config.js';
import { getOrganizationCoordinationSummary } from './coordination.service.js';
import { listCoordinationCampaigns, listCoordinationVolunteerTasks } from './coordination-activity.service.js';
import { getOrganizationCoordinationDashboard } from './coordination-dashboard.service.js';

export function createOrganizationCoordinationRouter() {
  return createCommunityRouter(router => {
    if (!organizationCoordinationHttpEnabled(process.env)) return;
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
    const base = '/me/organizations/:organizationId/coordination';
    router.get(base + '/summary', ...read, action(req => getOrganizationCoordinationSummary(actor(req), id(req))));
    router.get(base + '/campaigns', ...read, action(req => listCoordinationCampaigns(actor(req), id(req), req.query), { query: true }));
    router.get(base + '/volunteer-tasks', ...read, action(req => listCoordinationVolunteerTasks(actor(req), id(req), req.query), { query: true }));
    router.get(base + '/dashboard', ...read, action(req => getOrganizationCoordinationDashboard(actor(req), id(req))));
    // No mutations, public routes, identity disclosure or direct assignments.
  });
}
