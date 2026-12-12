# COMMUNITY CONNECT V2.0 - HANDOFF

Status: PROPOSED / MASTER APPROVAL REQUIRED
Baseline commit: 484cef961e8fd8d91cd09b2a796e74a791ac1654

## Shared ownership

CHAT 01:
- apps/web/src/routes/
- apps/web/src/layouts/
- apps/web/src/components/
- apps/web/src/styles/
- Shared integration of WorkspaceFrame.

CHAT 02:
- Home page content.

CHAT 03:
- Charity marketplace discovery, details and forms.

CHAT 04:
- Mutual aid workflow and personal activities.

CHAT 05:
- Community, groups, profiles and friends.

CHAT 06:
- Organizations and campaigns.

CHAT 07:
- Charity map and location directory.

CHAT 08:
- Nova workspace.

Shared file edits require coordination.
Existing dirty files remain under their current owners.

## Route compatibility contract

The following is the existing route baseline.
Layout changes below the page shell must preserve access policy.

- adminGroupsManagement | /admin/groups | layout=admin | policy=admin
- adminAidSupport | /admin/aid/support | layout=admin | policy=admin
- adminAidResources | /admin/aid/resources | layout=admin | policy=admin
- adminAidActivity | /admin/aid/activity | layout=admin | policy=admin
- adminOrganizationDirectory | /admin/organizations/directory | layout=admin | policy=admin
- adminCampaignDirectory | /admin/campaigns | layout=admin | policy=admin
- adminCatalogManagement | /admin/catalogs | layout=admin | policy=admin
- home | / | layout=plain | policy=public
- login | /login | layout=auth | policy=public
- adminLogin | /admin/login | layout=auth | policy=public
- register | /register | layout=auth | policy=public
- verifyEmail | /verify-email | layout=auth | policy=public
- forgotPassword | /forgot-password | layout=auth | policy=public
- resetPassword | /reset-password | layout=auth | policy=public
- onboarding | /onboarding | layout=auth | policy=self
- feed | /feed | layout=community | policy=public
- groups | /groups | layout=community | policy=self
- groupDetail | /groups/:groupId | layout=community | policy=self
- post | /posts/:postId | layout=community | policy=public
- profile | /profile | layout=community | policy=self
- connections | /connections | layout=community | policy=self
- friends | /friends | layout=community | policy=self
- memberProfile | /profile/:userId | layout=community | policy=self
- search | /search | layout=community | policy=public
- privacy | /settings/privacy | layout=community | policy=self
- messages | /messages | layout=community | policy=message
- conversation | /messages/:conversationId | layout=community | policy=message
- notifications | /notifications | layout=community | policy=self
- volunteers | /mutual-aid/volunteers | layout=community | policy=public
- mutualAid | /mutual-aid | layout=community | policy=public
- newRequest | /support/requests/new | layout=community | policy=self
- request | /support/requests/:requestId | layout=community | policy=public
- newResource | /resources/new | layout=community | policy=self
- resource | /resources/:resourceId | layout=community | policy=public
- registrations | /registrations | layout=community | policy=self
- appointment | /handovers/:handoverId/appointment | layout=community | policy=resource
- handover | /handovers/:handoverId | layout=community | policy=resource
- receipt | /handovers/:handoverId/receipt | layout=community | policy=resource
- history | /history | layout=community | policy=self
- map | /map | layout=community | policy=public
- newIncident | /incidents/new | layout=community | policy=report
- incident | /incidents/:incidentId | layout=community | policy=public
- organizations | /organizations | layout=community | policy=self
- organizationMemberships | /organization-memberships | layout=community | policy=self
- campaigns | /campaigns | layout=community | policy=self
- campaignRegistrations | /campaign-registrations | layout=community | policy=self
- organizationResources | /organization-resources | layout=community | policy=self
- campaignProgress | /campaign-progress | layout=community | policy=self
- organizationDashboard | /organization-dashboard | layout=community | policy=self
- organization | /organizations/:organizationId | layout=community | policy=public
- campaign | /campaigns/:campaignId | layout=community | policy=public
- orgDashboard | /org/:organizationId/dashboard | layout=organization | policy=organization
- nova | /nova | layout=community | policy=self
- admin | /admin | layout=admin | policy=admin
- adminAdvancedPreview | /admin/advanced-preview | layout=admin | policy=admin
- verifications | /admin/verifications | layout=admin | policy=admin
- users | /admin/users | layout=admin | policy=admin
- adminUserDirectory | /admin/users/directory | layout=admin | policy=admin
- adminOrganizations | /admin/organizations | layout=admin | policy=admin
- adminOrganizationReview | /admin/organization-review | layout=admin | policy=admin
- moderation | /admin/moderation | layout=admin | policy=admin
- adminComments | /admin/comments | layout=admin | policy=admin
- adminReports | /admin/reports | layout=admin | policy=admin
- adminRoles | /admin/roles | layout=admin | policy=admin
- adminMedia | /admin/media | layout=admin | policy=admin
- appeals | /admin/appeals | layout=admin | policy=admin
- analytics | /admin/analytics | layout=admin | policy=admin
- campaignAnalytics | /admin/analytics/campaigns | layout=admin | policy=admin
- safetyAnalytics | /admin/analytics/safety | layout=admin | policy=admin
- audit | /admin/audit | layout=admin | policy=admin
- forbidden | /403 | layout=plain | policy=public
- notFound | /404 | layout=plain | policy=public

## Integration rules

- No new router dependency required.
- No route deletion during UI Foundation.
- No API contract change required by CHAT 01 at this stage.
- Organization directory guest access requires separate agreement.
- Nova authentication and capability checks remain authoritative.
- MASTER controls main push and production deployment.
