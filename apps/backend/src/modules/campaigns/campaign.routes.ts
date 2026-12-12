import { publishProductionCampaign } from "./campaign-publication.service.js";
import {listReportDrafts,createReportDraft} from './campaign-activity-draft.service.js';
// ORG-SIMPLE.04.2.5

import type {
  Request as ActivityRequest
} from 'express';

import {
  listActivityDrafts,
  createActivityDraft
} from './campaign-activity-draft.service.js';

function activityLocalRequest(req:ActivityRequest){

  return [
    '127.0.0.1',
    '::1',
    '::ffff:127.0.0.1'
  ].includes(req.socket.remoteAddress??'')&&
  [
    'localhost',
    '127.0.0.1',
    '::1',
    '[::1]'
  ].includes(req.hostname);

}

import {editCampaignContent} from './campaign-content.service.js';
// ORG-SIMPLE.04.2.2C

import {
  gallerySlotSchema,
  listGallery,
  changeGallery,
  readGalleryImage
} from './campaign-gallery.service.js';

// ORG-FIX.01
import {changeCampaignPublication} from './campaign-publication.service.js';
import {deleteCampaignDraft} from './campaign-delete.service.js';
// ORG-UI.06.3

import {
  listCampaignDraftMedia
} from './campaign-media.repository.js';

import {
  updateCampaignMedia,
  readCampaignMedia
} from './campaign-media.service.js';

import type { RequestHandler } from 'express';
import { campaignEvidenceTestEnabled } from './campaign-evidence-test.policy.js';
import { submitCampaignEvidenceTest, inspectCampaignEvidenceTest, approveCampaignEvidenceTest } from './campaign-evidence-test.service.js';
import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { CommunityError } from '../../errors/community.error.js';
import { actor, id, action } from '../organizations/organization.controller.js';
import { campaignAdminSuspensionEnabled, campaignHttpEnabled } from './campaign-http.config.js';
import { campaignLifecycleSchema } from './campaign-lifecycle.validator.js';
import { campaignVerificationDecisionSchema } from './campaign-verification.validator.js';
import { listCampaignCategories } from './campaign-category.service.js';
import * as drafts from './campaign.service.js';
import * as verification from './campaign-verification.service.js';
import { changeCampaignLifecycle } from './campaign-lifecycle.service.js';

export function createCampaignRouter() {
  return createCommunityRouter(router => {
    function mountCampaignOrganizations(read: RequestHandler[]) {
      const path = '/me/campaign-organizations';
      router.get(path, ...read, action(req => drafts.listCampaignOrganizations(actor(req), req.query), {query:true}));
      router.get(path+'/:organizationId', ...read, action(req => drafts.campaignOrganizationDetail(actor(req), id(req))));
    }
    // PROD-02.8D
    if (process.env.NODE_ENV === "production") {

      if (
        process.env.PROD_CAMPAIGN_API_ENABLED !== "true" ||
        process.env.PROD_ORGANIZATION_TRANSACTION_ENABLED !== "true" ||
        process.env.PROD_ORGANIZATION_API_ENABLED !== "true" ||
        process.env.CAMPAIGN_MANAGEMENT_ENABLED !== "true"
      ) return;

      const read = communityReadMiddleware("read", "required");
      const write = communityWriteMiddleware("profileWrite", "json");
      mountCampaignOrganizations(read);

      const own = "/me/organizations/:organizationId/campaigns";
      const detail = own + "/:campaignId";

      const noStore: RequestHandler = (_req, res, next) => {
        res.setHeader("Cache-Control", "private, no-store");
        res.vary("Authorization");
        next();
      };

      router.get(
        "/me/campaign-categories",
        ...read,
        noStore,
        action(
          req => listCampaignCategories(actor(req), req.query),
          { query: true }
        )
      );

      router.get(
        own,
        ...read,
        noStore,
        action(
          req => drafts.listManagedCampaigns(
            actor(req), id(req), req.query
          ),
          { query: true }
        )
      );

      router.post(
        own,
        ...write,
        noStore,
        action(
          req => drafts.createCampaignDraft(
            actor(req), id(req), req.body
          ),
          { created: true }
        )
      );

      router.get(
        detail,
        ...read,
        noStore,
        action(req =>
          drafts.managedCampaignDetail(
            actor(req), id(req), id(req, "campaignId")
          )
        )
      );

      router.patch(
        detail,
        ...write,
        noStore,
        action(req =>
          editCampaignContent(
            actor(req),
            id(req),
            id(req, "campaignId"),
            req.body,
            false
          )
        )
      );

      router.get(
        detail + "/gallery",
        ...read,
        noStore,
        action(req =>
          listGallery(
            actor(req), id(req), id(req, "campaignId")
          )
        )
      );

      router.get(
        detail + "/gallery/:slot",
        ...read,
        noStore,
        action(req =>
          readGalleryImage(
            actor(req),
            id(req),
            id(req, "campaignId"),
            gallerySlotSchema.parse(req.params.slot)
          )
        )
      );

      if (process.env.PROD_CAMPAIGN_GALLERY_ENABLED === "true") {

        router.patch(
          detail + "/gallery/:slot",
          ...write,
          noStore,
          action(req =>
            changeGallery(
              actor(req),
              id(req),
              id(req, "campaignId"),
              gallerySlotSchema.parse(req.params.slot),
              req.body
            )
          )
        );
      }

      if (process.env.PROD_CAMPAIGN_PUBLISH_ENABLED === "true") {

        router.post(
          detail + "/publication",
          ...write,
          noStore,
          action(req =>
            publishProductionCampaign(
              actor(req),
              id(req),
              id(req, "campaignId"),
              req.body
            )
          )
        );
      }

      // PROD-03.2C.3
      // Keep the existing production router and reuse
      // authorized campaign services.

      const managementWriteGate:RequestHandler=(_req,_res,next)=>{

        if(
          process.env.NODE_ENV!=="production" ||
          process.env.PROD_ORGANIZATION_TRANSACTION_ENABLED!=="true" ||
          process.env.PROD_ORGANIZATION_API_ENABLED!=="true" ||
          process.env.CAMPAIGN_MANAGEMENT_ENABLED!=="true" ||
          process.env.PROD_CAMPAIGN_API_ENABLED!=="true"
        ){
          next(new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE"));
          return;
        }

        next();
      };

      // Existing management UI needs official history
      // when determining available draft actions.

      router.get(
        detail + "/verifications",
        ...read,
        noStore,
        action(
          req=>verification.managedCampaignVerificationHistory(
            actor(req),
            id(req),
            id(req,"campaignId"),
            req.query
          ),
          {query:true}
        )
      );

      // Hard delete only unsubmitted drafts.
      // Existing dependency and FK safeguards remain.

      if(process.env.PROD_CAMPAIGN_DRAFT_DELETE_ENABLED==="true"){

        router.post(
          detail + "/delete-draft",
          ...write,
          noStore,
          managementWriteGate,
          action(req=>{

            if(process.env.PROD_CAMPAIGN_DRAFT_DELETE_ENABLED!=="true"){
              throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
            }

            return deleteCampaignDraft(
              actor(req),
              id(req),
              id(req,"campaignId"),
              req.body
            );
          })
        );
      }

      // Lifecycle remains independently controlled until
      // contribution and enrollment dependencies are reviewed.

      if(process.env.PROD_CAMPAIGN_LIFECYCLE_ENABLED==="true"){

        router.post(
          detail + "/lifecycle",
          ...write,
          noStore,
          managementWriteGate,
          action(async req=>{

            if(process.env.PROD_CAMPAIGN_LIFECYCLE_ENABLED!=="true"){
              throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
            }

            const body=campaignLifecycleSchema.parse(req.body);

            if(body.action!=="CANCEL"&&body.action!=="COMPLETE"){
              throw new CommunityError("FORBIDDEN");
            }

            return changeCampaignLifecycle(
              actor(req),
              id(req),
              id(req,"campaignId"),
              body
            );
          })
        );
      }

      // Suspension is violation handling, not mandatory
      // campaign approval. Existing ADMIN MFA and
      // verification.review policy remain enforced.

      if(campaignAdminSuspensionEnabled(process.env)){

        const moderate=communityWriteMiddleware(
          "moderation",
          "json"
        );

        router.post(
          "/admin/campaigns/review/:organizationId/:campaignId/suspend",
          ...moderate,
          noStore,
          managementWriteGate,
          action(async req=>{

            if(!campaignAdminSuspensionEnabled(process.env)){
              throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
            }

            const body=campaignLifecycleSchema.parse(req.body);

            if(body.action!=="SUSPEND"){
              throw new CommunityError("FORBIDDEN");
            }

            return changeCampaignLifecycle(
              actor(req),
              id(req),
              id(req,"campaignId"),
              body
            );
          })
        );
      }

      // Never expose development-only demo publication,
      // test evidence, or simulated approval here.

      return;
    }

    if (!campaignHttpEnabled(process.env)) return;
    const read = communityReadMiddleware('read', 'required');
    mountCampaignOrganizations(read);
    const write = communityWriteMiddleware('profileWrite', 'json');
    const moderate = communityWriteMiddleware('moderation', 'json');
    const own = '/me/organizations/:organizationId/campaigns';
    const detail = own + '/:campaignId';

    router.get(
      detail+'/report-drafts',
      ...read,
      (_req,res,next)=>{
        res.setHeader('Cache-Control','no-store');
        next();
      },
      action(req=>listReportDrafts(
        actor(req),
        id(req),
        id(req,'campaignId'),
        req.query,
        activityLocalRequest(req)
      ),{query:true})
    );

    router.post(
      detail+'/report-drafts',
      ...write,
      action(req=>createReportDraft(
        actor(req),
        id(req),
        id(req,'campaignId'),
        req.body,
        activityLocalRequest(req)
      ),{created:true})
    );

    router.get(
      detail+'/activity-drafts',
      ...read,
      (_req,res,next)=>{
        res.setHeader('Cache-Control','no-store');
        next();
      },
      action(req=>listActivityDrafts(
        actor(req),
        id(req),
        id(req,'campaignId'),
        req.query,
        activityLocalRequest(req)
      ),{query:true})
    );

    router.post(
      detail+'/activity-drafts',
      ...write,
      action(req=>createActivityDraft(
        actor(req),
        id(req),
        id(req,'campaignId'),
        req.body,
        activityLocalRequest(req)
      ),{created:true})
    );


    router.post(
      detail+'/publication',
      ...write,
      action(req=>changeCampaignPublication(
        actor(req),
        id(req),
        id(req,'campaignId'),
        req.body
      ))
    );


    router.post(

      detail+'/delete-draft',

      ...write,

      action(req=>deleteCampaignDraft(

        actor(req),

        id(req),

        id(req,'campaignId'),

        req.body

      ))

    );

    // Campaign media development endpoints.

    if(process.env.NODE_ENV==='development'){

      const mediaNoStore:RequestHandler=
        (_req,res,next)=>{

          res.setHeader(
            'Cache-Control',
            'private, no-store'
          );

          res.vary('Authorization');

          next();

        };

      router.get(

        detail+'/media',

        mediaNoStore,

        ...read,

        action(req=>listCampaignDraftMedia(

          actor(req),

          id(req),

          id(req,'campaignId')

        ))

      );

      router.get(

        detail+'/media/:slot',

        mediaNoStore,

        ...read,

        action(req=>readCampaignMedia(

          actor(req),

          id(req),

          id(req,'campaignId'),

          req.params.slot

        ))

      );

      router.patch(

        detail+'/media/:slot',

        mediaNoStore,

        ...write,

        action(req=>updateCampaignMedia(

          actor(req),

          id(req),

          id(req,'campaignId'),

          req.params.slot,

          req.body

        ))

      );

    }
    const admin = '/admin/campaigns/review';
    const adminDetail = admin + '/:organizationId/:campaignId';
    router.get('/me/campaign-categories', ...read, action(req => listCampaignCategories(actor(req), req.query), {query:true}));
    router.get(own, ...read, action(req => drafts.listManagedCampaigns(actor(req), id(req), req.query), {query:true}));
    router.post(own, ...write, action(req => drafts.createCampaignDraft(actor(req), id(req), req.body), {created:true}));
    router.get(detail, ...read, action(req => drafts.managedCampaignDetail(actor(req), id(req), id(req,'campaignId'))));

    router.get(
      detail+'/gallery',
      ...read,
      (_req,res,next)=>{
        res.setHeader('Cache-Control','no-store');
        next();
      },
      action(req=>listGallery(
        actor(req),
        id(req),
        id(req,'campaignId')
      ))
    );

    router.get(
      detail+'/gallery/:slot',
      ...read,
      (_req,res,next)=>{
        res.setHeader('Cache-Control','no-store');
        next();
      },
      action(req=>readGalleryImage(
        actor(req),
        id(req),
        id(req,'campaignId'),
        gallerySlotSchema.parse(req.params.slot)
      ))
    );

    router.patch(
      detail+'/gallery/:slot',
      ...write,
      action(req=>changeGallery(
        actor(req),
        id(req),
        id(req,'campaignId'),
        gallerySlotSchema.parse(req.params.slot),
        req.body
      ))
    );
    router.patch(

      detail,

      ...write,

      action(req=>editCampaignContent(

        actor(req),

        id(req),

        id(req,'campaignId'),

        req.body,

        ['127.0.0.1','::1','::ffff:127.0.0.1']
          .includes(req.socket.remoteAddress??'')&&

        ['localhost','127.0.0.1','::1','[::1]']
          .includes(req.hostname)

      ))

    );
    router.get(detail + '/verifications', ...read, action(req => verification.managedCampaignVerificationHistory(actor(req), id(req), id(req,'campaignId'), req.query), {query:true}));
    router.post(detail + '/verifications', ...write, action(req => verification.submitCampaignVerification(actor(req), id(req), id(req,'campaignId'), req.body), {created:true}));
    router.post(detail + '/lifecycle', ...write, action(async req => {
      const body = campaignLifecycleSchema.parse(req.body);
      if (body.action !== 'CANCEL' && body.action !== 'COMPLETE') throw new CommunityError('FORBIDDEN');
      return changeCampaignLifecycle(actor(req), id(req), id(req,'campaignId'), body);
    }));
    router.get(admin + '/queue', ...read, action(req => verification.campaignReviewQueue(actor(req), req.query), {query:true}));
    router.get(adminDetail + '/:verificationId', ...read, action(req => verification.campaignReviewDetail(actor(req), id(req), id(req,'campaignId'), id(req,'verificationId'))));
    router.post(adminDetail + '/decision', ...moderate, action(req => verification.rejectCampaignVerification(actor(req), id(req), id(req,'campaignId'), campaignVerificationDecisionSchema.parse(req.body))));
    router.post(adminDetail + '/suspend', ...moderate, action(async req => {
      const body = campaignLifecycleSchema.parse(req.body);
      if (body.action !== 'SUSPEND') throw new CommunityError('FORBIDDEN');
      return changeCampaignLifecycle(actor(req), id(req), id(req,'campaignId'), body);
    }));
    if (campaignEvidenceTestEnabled(process.env)) {
      const noStore: RequestHandler = (_req,res,next) => { res.setHeader('Cache-Control','no-store'); next(); };
      router.post(detail + '/verifications/test-evidence', noStore, ...write, action(req => submitCampaignEvidenceTest(actor(req), id(req), id(req,'campaignId'), req.body), {created:true}));
      router.post(adminDetail + '/:verificationId/test-evidence/inspect', noStore, ...moderate, action(req => inspectCampaignEvidenceTest(actor(req), id(req), id(req,'campaignId'), id(req,'verificationId'), req.body)));
      router.post(adminDetail + '/test-approve', noStore, ...moderate, action(req => approveCampaignEvidenceTest(actor(req), id(req), id(req,'campaignId'), req.body)));
    }
    // No public directory, production approval, activation, or enrollment route.
  });
}
