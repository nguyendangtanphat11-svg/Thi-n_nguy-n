import {volunteerProductionEnabled} from '../modules/volunteers/production.config.js';
import {publicOrganizationRouter} from '../modules/organizations/public-directory.routes.js';
import {novaHistoryRouter} from '../modules/nova/nova-history.routes.js';
import {novaChatRouter} from '../modules/nova/nova-chat.routes.js';
import { mutualAidReportRouter } from './mutual-aid-report.routes.js';
import {mutualAidAttachmentsRouter} from '../modules/mutual-aid/attachments.routes.js';
import {mutualAidDirectoryRouter} from './mutual-aid-directory.routes.js';
import {createHandoverRouter} from '../modules/handovers/routes.js';
import {createVolunteerRouter} from '../modules/volunteers/routes.js';
import { createResourceRouter } from '../modules/resources/routes.js';
import { createSupportRouter } from '../modules/support/routes.js';
import { Router } from "express";
import { createOrganizationRouter } from "../modules/organizations/organization.routes.js";
import { createOrganizationMembershipRouter } from "../modules/organizations/membership.routes.js";
import { createCampaignRouter } from "../modules/campaigns/campaign.routes.js";
import { createCampaignRegistrationRouter } from "../modules/campaigns/campaign-registration.routes.js";
import { createOrganizationResourceRouter } from "../modules/campaigns/organization-resource.routes.js";
import { createCampaignProgressRouter } from "../modules/campaigns/campaign-progress.routes.js";
import { createOrganizationCoordinationRouter } from "../modules/organizations/coordination.routes.js";
import {
  authRouter,
} from "../modules/auth/auth.routes.js";

import {
  rolesRouter,
} from "../modules/roles/roles.routes.js";

import {
  permissionsRouter,
} from "../modules/permissions/permissions.routes.js";

import {
  userProfileRouter,
} from "../modules/users/user-profile.routes.js";

import { mediaUploadRouter } from "../modules/media/media-upload.routes.js";
import { postCategoryRouter } from "../modules/posts/post-category.routes.js";
import { postRouter } from "../modules/posts/post.routes.js";
import { commentRouter } from "../modules/comments/comment.routes.js";
import { communitySearchRouter } from "../modules/search/community-search.routes.js";
import { moderationRouter } from "../modules/moderation/moderation.routes.js";

// ==================================================
// API V1 ROUTER
// ==================================================

import { communitySocialRouter } from "../modules/community/community-social.routes.js";

import { adminDashboardRouter } from "../modules/admin-dashboard/admin-dashboard.routes.js";

import { adminUsersRouter } from "../modules/admin-users/admin-users.routes.js";

import { notificationRouter } from "../modules/notifications/notification.routes.js";

import { groupRouter } from "../modules/groups/group.routes.js";

import { groupMembershipRouter } from "../modules/groups/group-membership.routes.js";

import { groupRoleRouter } from "../modules/groups/group-role.routes.js";

import { groupPostRouter } from "../modules/groups/group-post.routes.js";
import { groupPostMediaRouter } from "../modules/groups/group-post-media.routes.js";
import { groupPostSocialRouter } from "../modules/groups/group-post-social.routes.js";

import { groupModerationQueueRouter } from "../modules/groups/group-moderation-queue.routes.js";
import { groupModerationPreviewRouter } from "../modules/groups/group-moderation-preview.routes.js";
import { groupModerationApprovalRouter } from "../modules/groups/group-moderation-approval.routes.js";
import { groupModerationDecisionRouter } from "../modules/groups/group-moderation-decision.routes.js";
import { groupCommentModerationRouter } from "../modules/groups/group-comment-moderation.routes.js";
import { groupModerationHistoryRouter } from "../modules/groups/group-moderation-history.routes.js";

import { groupDiscoveryRouter } from "../modules/groups/group-discovery.routes.js";

import { createNovaRuntimeRouter } from "../modules/nova/nova-runtime.routes.js";

import { adminAnalyticsRouter } from "../modules/administration/administration-analytics.routes.js";
import { adminVerificationSummaryRouter } from "../modules/administration/administration-verification.routes.js";
import { adminOperationsRouter } from "../modules/administration/administration-operations.routes.js";

import { createMessagingRuntimeRouter } from "../modules/realtime/messaging-runtime.routes.js";

import { adminRoleRevocationRouter } from "../modules/admin-users/admin-role-revocation.routes.js";

export const apiV1Router = Router();
apiV1Router.use(createMessagingRuntimeRouter());
// Phase 12: read-only endpoints. Service flags and authorization remain authoritative.
if (['development','test'].includes(process.env.NODE_ENV ?? '')) {
  if (process.env.ADMIN_ANALYTICS_ENABLED === 'true') apiV1Router.use(adminAnalyticsRouter);
  if (process.env.ADMIN_VERIFICATION_SUMMARY_ENABLED === 'true') apiV1Router.use(adminVerificationSummaryRouter);
  if (process.env.ADMIN_OWN_AUDIT_ENABLED === 'true' || process.env.ADMIN_OPERATIONS_STATUS_ENABLED === 'true') apiV1Router.use(adminOperationsRouter);
}
apiV1Router.use(createNovaRuntimeRouter());
apiV1Router.use(novaChatRouter);
apiV1Router.use(novaHistoryRouter);
apiV1Router.use(publicOrganizationRouter);

// ==================================================
// AUTHENTICATION MODULE
// ==================================================

apiV1Router.use("/auth", authRouter);

// ==================================================
// ROLES MODULE
// ==================================================

apiV1Router.use(rolesRouter);

// ==================================================
// PERMISSIONS MODULE
// ==================================================

apiV1Router.use(permissionsRouter);

// ==================================================
// USERS MODULE — TASK 8.3.8
// ==================================================

apiV1Router.use(userProfileRouter);

// MEDIA UPLOAD — TASK 8.4.6 (explicit development opt-in)
apiV1Router.use(mediaUploadRouter);

// POST CATEGORIES — TASK 8.5.1 (read only)
apiV1Router.use(postCategoryRouter);

// POSTS — TASK 8.5.4 (write feature flag + fail-closed action policy)
apiV1Router.use(postRouter);

// COMMENTS — TASK 8.6.4 (fail-closed write authorization)
apiV1Router.use(commentRouter);
apiV1Router.use(communitySearchRouter);

// D09: authenticated moderation endpoints; service flags default to disabled.
apiV1Router.use(moderationRouter);

apiV1Router.use(communitySocialRouter);
apiV1Router.use(adminDashboardRouter);

// PROD-02.12A.2
if (
  process.env.NODE_ENV === "production" &&
  process.env.PROD_ADMIN_DASHBOARD_ENABLED === "true" &&
  process.env.PROD_ADMIN_ANALYTICS_ENABLED === "true" &&
  process.env.ADMIN_ANALYTICS_ENABLED === "true"
) {

  apiV1Router.use(adminAnalyticsRouter);
}

apiV1Router.use(adminUsersRouter);

// PROD-02.12B.1D
if (
  process.env.NODE_ENV === "production" &&
  process.env.PROD_ADMIN_ACCOUNT_WRITE_ENABLED === "true" &&
  process.env.ADMIN_ROLE_REVOCATION_ENABLED === "true"
) {
  apiV1Router.use(adminRoleRevocationRouter);
}

apiV1Router.use(notificationRouter);

apiV1Router.use(groupDiscoveryRouter);
apiV1Router.use(groupRouter);

apiV1Router.use(groupMembershipRouter);

apiV1Router.use(groupRoleRouter);

apiV1Router.use(groupPostRouter);
apiV1Router.use(groupPostMediaRouter);
apiV1Router.use(groupPostSocialRouter);

apiV1Router.use(groupModerationQueueRouter);
apiV1Router.use(groupModerationPreviewRouter);
apiV1Router.use(groupModerationApprovalRouter);
apiV1Router.use(groupModerationDecisionRouter);
apiV1Router.use(groupCommentModerationRouter);
apiV1Router.use(groupModerationHistoryRouter);

// Default closed until the configured database has been accepted.
if (process.env.SUPPORT_MANAGEMENT_ENABLED === 'true') apiV1Router.use(createSupportRouter());

// PROD-02.9A
if (
  process.env.RESOURCE_MANAGEMENT_ENABLED === "true" &&
  (
    process.env.NODE_ENV !== "production" ||
    (
      process.env.PROD_RESOURCE_READ_ENABLED === "true" &&
      process.env.PROD_COMMUNITY_READ_ENABLED === "true"
    )
  )
) {
  apiV1Router.use(createResourceRouter());
}

if (
  volunteerProductionEnabled() ||
  (
    ['development','test'].includes(
      process.env.NODE_ENV ?? 'development'
    ) &&
    process.env.VOLUNTEER_MANAGEMENT_ENABLED === 'true'
  )
) {
  apiV1Router.use(createVolunteerRouter());
}

if (['development','test'].includes(process.env.NODE_ENV??'development') && process.env.HANDOVER_MANAGEMENT_ENABLED==='true') apiV1Router.use(createHandoverRouter());

apiV1Router.use(mutualAidDirectoryRouter);
apiV1Router.use(mutualAidReportRouter);

// Owner-scoped attachment routes; availability is safe even when disabled.
apiV1Router.use(mutualAidAttachmentsRouter);
apiV1Router.use(createOrganizationRouter());
apiV1Router.use(createOrganizationMembershipRouter());
apiV1Router.use(createCampaignRouter());
apiV1Router.use(createCampaignRegistrationRouter());
apiV1Router.use(createOrganizationResourceRouter());
apiV1Router.use(createCampaignProgressRouter());
apiV1Router.use(createOrganizationCoordinationRouter());
