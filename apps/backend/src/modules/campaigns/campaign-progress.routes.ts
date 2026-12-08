import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware } from '../../middlewares/community-http.middleware.js';
import { actor, id, action } from '../organizations/organization.controller.js';
import { campaignProgressHttpEnabled } from './campaign-progress-http.config.js';
import { listCampaignUpdates, campaignUpdateDetail } from './campaign-update.service.js';
import { listCampaignReports, campaignReportDetail } from './campaign-report.service.js';
import { getCampaignProgressStatistics } from './campaign-progress-statistics.service.js';

export function createCampaignProgressRouter() {
  return createCommunityRouter(router => {
    if (!campaignProgressHttpEnabled(process.env)) return;
    const noStore: import("express").RequestHandler =
      (_req, res, next) => {
        res.setHeader("Cache-Control", "private, no-store");
        res.vary("Authorization");
        next();
      };

    const read = [
      ...communityReadMiddleware("read", "required"),
      noStore,
    ];
    const base = '/me/organizations/:organizationId/campaigns/:campaignId';
    router.get(base + '/updates', ...read, action(req => listCampaignUpdates(actor(req), id(req), id(req, 'campaignId'), req.query), {query: true}));
    router.get(base + '/updates/:updateId', ...read, action(req => campaignUpdateDetail(actor(req), id(req), id(req, 'campaignId'), id(req, 'updateId'))));
    router.get(base + '/reports', ...read, action(req => listCampaignReports(actor(req), id(req), id(req, 'campaignId'), req.query), {query: true}));
    router.get(base + '/reports/:reportId', ...read, action(req => campaignReportDetail(actor(req), id(req), id(req, 'campaignId'), id(req, 'reportId'))));
    router.get(base + '/progress/statistics', ...read, action(req => getCampaignProgressStatistics(actor(req), id(req), id(req, 'campaignId'))));
    // No public, create, edit, delete, media or approval endpoints.
  });
}
