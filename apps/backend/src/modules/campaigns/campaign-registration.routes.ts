import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { CommunityError } from '../../errors/community.error.js';
import { actor, id, action } from '../organizations/organization.controller.js';
import { campaignRegistrationHttpEnabled } from './campaign-registration-http.config.js';
import { campaignRegistrationDecisionSchema } from './campaign-registration.validator.js';
import {campaignEnrollmentEnabled} from './campaign-registration.policy.js';
import { listOwnCampaignRegistrations, ownCampaignRegistrationDetail, cancelCampaignRegistration, requestCampaignRegistration, getCampaignEnrollmentSummary } from './campaign-registration.service.js';
import { listManagedCampaignRegistrations, managedCampaignRegistrationDetail, reviewCampaignRegistration } from './campaign-registration-review.service.js';

export function createCampaignRegistrationRouter() {
  return createCommunityRouter(router => {
    if (!campaignRegistrationHttpEnabled(process.env)) return;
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
    const write = [
      ...communityWriteMiddleware("profileWrite", "json"),
      noStore,
    ];
    const own = '/me/campaign-registrations';
    const ownDetail = own + '/:campaignId';
    const managed = '/me/organizations/:organizationId/campaigns/:campaignId/registrations';
    const detail = managed + '/:registrationId';
    router.get(own, ...read, action(req => listOwnCampaignRegistrations(actor(req), req.query), {query: true}));
    router.get(ownDetail, ...read, action(req => ownCampaignRegistrationDetail(actor(req), id(req, 'campaignId'))));
    router.post(ownDetail + '/cancel', ...write, action(req => cancelCampaignRegistration(actor(req), id(req, 'campaignId'), req.body)));
    router.get(managed, ...read, action(req => listManagedCampaignRegistrations(actor(req), id(req), id(req, 'campaignId'), req.query), {query: true}));
    router.get(detail, ...read, action(req => managedCampaignRegistrationDetail(actor(req), id(req), id(req, 'campaignId'), id(req, 'registrationId'))));
    router.post(detail + '/decision', ...write, action(async req => {
      const body = campaignRegistrationDecisionSchema.parse(req.body);
      if (body.action === 'APPROVE' && !campaignEnrollmentEnabled()) throw new CommunityError('FORBIDDEN');
      return reviewCampaignRegistration(actor(req), id(req), id(req, 'campaignId'), id(req, 'registrationId'), body);
    }));
    if(campaignEnrollmentEnabled()){

      router.get(
        ownDetail+'/enrollment',
        ...read,
        action(req=>getCampaignEnrollmentSummary(
          actor(req),
          id(req,'campaignId')
        ))
      );

      router.post(
        ownDetail+'/enrollment',
        ...write,
        action(req=>requestCampaignRegistration(
          actor(req),
          id(req,'campaignId'),
          req.body
        ),{created:true})
      );

    }
  });
}
