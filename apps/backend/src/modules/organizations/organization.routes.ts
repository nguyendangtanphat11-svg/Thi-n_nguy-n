import { approveOrganizationProduction } from "./organization-evidence-http.js";
import { organizationProductionApprovalEnabled } from "./organization-http.config.js";
import {approveOrganizationDevelopment} from './organization-evidence-http.js';
import {organizationDevelopmentApprovalEnabled} from './organization-http.config.js';

// ORG-008.4A

import {
  readFollowStatus,
  followOrganization,
  unfollowOrganization
} from './organization-follow.service.js';

import {
  brandingSlotSchema,
  readOrganizationBranding,
  updateOrganizationBranding
} from './organization-branding.service.js';

import { z } from 'zod';
import type { RequestHandler } from 'express';
import { createCommunityRouter } from '../community/community-router.js';
import { communityReadMiddleware, communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { actor, id, action } from './organization.controller.js';
import {
  organizationBrandingCapabilities, organizationHttpEnabled, organizationPendingClosureEnabled,
  organizationProductionApiEnabled, organizationTestApprovalEnabled,
} from './organization-http.config.js';
import * as profile from './profile.service.js';
import * as verification from './verification.service.js';
import * as review from './verification-review.service.js';
import { organizationEvidenceHttpEnabled, submitOrganizationEvidence, organizationEvidenceInspectionEnabled, inspectOrganizationEvidence, approveOrganizationTestEvidence } from './organization-evidence-http.js';
import { organizationIdSchema } from './foundation.validator.js';

const rejection = z.strictObject({
  verificationId: organizationIdSchema,
  expectedUpdatedAt: z.iso.datetime({precision:3}),
  decision: z.literal('REJECTED'),
  reason: z.enum(['INSUFFICIENT_EVIDENCE','INCONSISTENT_INFORMATION','OUT_OF_SCOPE']),
});

export function createOrganizationRouter() {
  return createCommunityRouter(router => {
    const noStore: RequestHandler = (_req, res, next) => {
      res.setHeader("Cache-Control", "private, no-store");
      res.vary("Authorization");
      next();
    };

    if(organizationPendingClosureEnabled(process.env)){
      router.post('/me/organizations/:organizationId/close-pending',
        ...communityWriteMiddleware('profileWrite','json'),
        noStore,
        action(req=>profile.closePendingOrganization(actor(req),id(req),req.body))
      );
    }

    function mountOwnerBranding(read: RequestHandler[], write: RequestHandler[]) {
      const capabilities = organizationBrandingCapabilities();
      const path = '/me/organizations/:organizationId/branding/:slot';
      router.get('/me/organizations/branding-capability', ...read, noStore,
        action(async () => organizationBrandingCapabilities()));

      if (capabilities.read) {
        router.get(path, ...read, noStore, action(req =>
          readOrganizationBranding(actor(req), id(req), brandingSlotSchema.parse(req.params.slot))));
      }

      if (capabilities.write || process.env.NODE_ENV !== 'production') {
        router.patch(path, ...write, noStore, action(req =>
          updateOrganizationBranding(actor(req), id(req), brandingSlotSchema.parse(req.params.slot), req.body)));
      }
    }

    // PROD-02.8B
    if (process.env.NODE_ENV === "production" || !organizationHttpEnabled(process.env)) {

      if (!organizationProductionApiEnabled(process.env)) {
        return;
      }

      const productionRead =
        communityReadMiddleware("read", "required");

      const productionWrite =
        communityWriteMiddleware("profileWrite", "none");

      const productionJson = communityWriteMiddleware("profileWrite", "json");
      mountOwnerBranding(productionRead, productionJson);

      const followPath =
        "/organizations/:organizationId/follow";

      router.get(
        "/me/organizations",
        ...productionRead,
        noStore,
        action(
          req => profile.ownList(actor(req), req.query),
          { query: true }
        )
      );

      router.get(
        "/me/organizations/:organizationId",
        ...productionRead,
        noStore,
        action(req =>
          profile.ownDetail(actor(req), id(req))
        )
      );

      router.get(
        followPath + "-status",
        ...productionRead,
        noStore,
        action(req =>
          readFollowStatus(actor(req), id(req))
        )
      );

      if (
        process.env.PROD_ORGANIZATION_FOLLOW_ENABLED === "true"
      ) {

        router.put(
          followPath,
          ...productionWrite,
          noStore,
          action(req =>
            followOrganization(actor(req), id(req))
          )
        );

        router.delete(
          followPath,
          ...productionWrite,
          noStore,
          action(req =>
            unfollowOrganization(actor(req), id(req))
          )
        );
      }

      // PROD-02.8C
      const organizationRoot = "/me/organizations";
      const organizationDetail =
        organizationRoot + "/:organizationId";

      const verificationPath =
        organizationDetail + "/verifications";

      const reviewRoot =
        "/admin/organizations/review";

      // Organization draft management.
      if (
        process.env.PROD_ORGANIZATION_DRAFT_ENABLED === "true"
      ) {

        router.post(
          organizationRoot,
          ...productionJson,
          noStore,
          action(
            req => profile.createDraft(
              actor(req),
              req.body
            ),
            { created: true }
          )
        );

        router.patch(
          organizationDetail,
          ...productionJson,
          noStore,
          action(req =>
            profile.editDraft(
              actor(req),
              id(req),
              req.body
            )
          )
        );
      }

      // Owner verification history.
      router.get(
        verificationPath,
        ...productionRead,
        noStore,
        action(req =>
          verification.ownOrganizationVerificationHistory(
            actor(req),
            id(req)
          )
        )
      );

      // Submission remains independently gated.
      if (
        process.env.PROD_ORGANIZATION_SUBMIT_ENABLED === "true" &&
        process.env.PROD_ORGANIZATION_DRAFT_ENABLED === "true"
      ) {

        router.post(
          verificationPath,
          ...productionJson,
          noStore,
          action(
            req =>
              verification.submitOrganizationVerification(
                actor(req),
                id(req),
                req.body
              ),
            { created: true }
          )
        );
      }

      // Administrative queue: existing service must
      // enforce reviewer permission and MFA.
      if (
        process.env.PROD_ORGANIZATION_REVIEW_READ_ENABLED === "true"
      ) {

        router.get(
          reviewRoot + "/queue",
          ...productionRead,
          noStore,
          action(
            req =>
              review.pendingOrganizationReviewQueue(
                actor(req),
                req.query
              ),
            { query: true }
          )
        );

        router.get(
          reviewRoot + "/:organizationId/:verificationId",
          ...productionRead,
          noStore,
          action(req =>
            review.pendingOrganizationReviewDetail(
              actor(req),
              id(req),
              id(req, "verificationId")
            )
          )
        );
      }

      // PROD-02.8D: authenticated evidence and human review.

      const productionModerate =
        communityWriteMiddleware("moderation", "json");

      if (organizationEvidenceHttpEnabled(process.env)) {

        router.post(
          verificationPath + "/evidence",
          ...productionJson,
          noStore,
          action(
            req => submitOrganizationEvidence(
              actor(req), id(req), req.body
            ),
            { created: true }
          )
        );
      }

      if (organizationEvidenceInspectionEnabled(process.env)) {

        router.post(
          reviewRoot + "/:organizationId/:verificationId/evidence/inspect",
          ...productionModerate,
          noStore,
          action(req =>
            inspectOrganizationEvidence(
              actor(req),
              id(req),
              id(req, "verificationId"),
              req.body
            )
          )
        );
      }

      if (
        process.env.PROD_ORGANIZATION_REVIEW_READ_ENABLED === "true" &&
        organizationProductionApprovalEnabled(process.env)
      ) {

        router.post(
          reviewRoot + "/:organizationId/approve",
          ...productionModerate,
          noStore,
          action(req =>
            approveOrganizationProduction(
              actor(req), id(req), req.body
            )
          )
        );

        router.post(
          reviewRoot + "/:organizationId/decision",
          ...productionModerate,
          noStore,
          action(req =>
            verification.reviewOrganizationVerification(
              actor(req), id(req), rejection.parse(req.body)
            )
          )
        );
      }

      // Never mount local-only or synthetic approval routes.

      return;
    }
    const read = communityReadMiddleware('read', 'required');
    const write = communityWriteMiddleware('profileWrite', 'json');
    const moderate = communityWriteMiddleware('moderation', 'json');
    const own = '/me/organizations';
    const detail = own + '/:organizationId';
    mountOwnerBranding(read, write);

    // ORG-UI.06.7.2

    router.post(

      detail+'/archive-unused',

      ...write,

      action(req=>

        profile.archiveUnusedOrganization(

          actor(req),

          id(req),

          req.body

        )

      )

    );

    const admin = '/admin/organizations/review';


    // ORG-05.3
    const followPath='/organizations/:organizationId/follow';
    const followWrite=communityWriteMiddleware(
      'profileWrite','none'
    );

    const followNoStore:RequestHandler=(_req,res,next)=>{
      res.setHeader('Cache-Control','no-store');
      res.vary('Authorization');
      next();
    };

    router.get(
      followPath+'-status',
      ...read,
      followNoStore,
      action(req=>readFollowStatus(actor(req),id(req)))
    );

    router.put(
      followPath,
      ...followWrite,
      followNoStore,
      action(req=>followOrganization(actor(req),id(req)))
    );

    router.delete(
      followPath,
      ...followWrite,
      followNoStore,
      action(req=>unfollowOrganization(actor(req),id(req)))
    );


    // ORG-05.2
    router.get(
      detail+'/presentation',
      ...read,
      action(req=>profile.readOrganizationPresentation(
        actor(req),id(req)
      ))
    );

    router.patch(
      detail+'/presentation',
      ...write,
      action(req=>profile.editOrganizationPresentation(
        actor(req),id(req),req.body
      ))
    );


    router.get(own, ...read, action(req => profile.ownList(actor(req), req.query), {query:true}));
    router.post(own, ...write, action(req => profile.createDraft(actor(req), req.body), {created:true}));
    router.get(detail, ...read, action(req => profile.ownDetail(actor(req), id(req))));

    // ORG-UI.03.3 - Archive local test organization

    router.post(
      detail+'/archive',
      ...write,
      action(req=>profile.archiveOrganization(
        actor(req),
        id(req),
        req.body
      ))
    );

    // ORG-UI.03.1 - Owner draft deletion
    router.post(
      detail+'/delete-draft',
      ...write,
      action(req=>profile.deleteOrganizationDraft(
        actor(req),
        id(req),
        req.body
      ))
    );
    router.patch(detail, ...write, action(req => profile.editDraft(actor(req), id(req), req.body)));
    router.get(detail + '/verifications', ...read, action(req => verification.ownOrganizationVerificationHistory(actor(req), id(req))));
    router.post(detail + '/verifications', ...write, action(req => verification.submitOrganizationVerification(actor(req), id(req), req.body), {created:true}));
    router.get(admin + '/queue', ...read, action(req => review.pendingOrganizationReviewQueue(actor(req), req.query), {query:true}));
    router.get(admin + '/:organizationId/:verificationId', ...read, action(req => review.pendingOrganizationReviewDetail(actor(req), id(req), id(req,'verificationId'))));
    router.post(admin + '/:organizationId/decision', ...moderate, action(req => verification.reviewOrganizationVerification(actor(req), id(req), rejection.parse(req.body))));
    if (organizationEvidenceHttpEnabled(process.env)) {
      router.post(detail + '/verifications/evidence', ...write, action(req => submitOrganizationEvidence(actor(req), id(req), req.body), {created:true}));
    }
    if (organizationEvidenceInspectionEnabled(process.env)) {
      const noStore:RequestHandler=(_req,res,next)=>{res.setHeader('Cache-Control','no-store');res.setHeader('Pragma','no-cache');next();};
      router.post(admin + '/:organizationId/:verificationId/evidence/inspect', noStore, ...moderate,
        action(req => inspectOrganizationEvidence(actor(req), id(req), id(req,'verificationId'), req.body)));
      if(organizationDevelopmentApprovalEnabled(process.env)){

        router.post(

          admin+'/:organizationId/approve-development',

          noStore,

          ...moderate,

          action(req=>approveOrganizationDevelopment(
            actor(req),
            id(req),
            req.body
          ))

        );

      }

      if (organizationTestApprovalEnabled(process.env)) {
        router.post(admin + '/:organizationId/test-approve', noStore, ...moderate,
          action(req => approveOrganizationTestEvidence(actor(req), id(req), req.body)));
      }
    }
    // No general approval, public directory, evidence download or revocation route.
  });
}
