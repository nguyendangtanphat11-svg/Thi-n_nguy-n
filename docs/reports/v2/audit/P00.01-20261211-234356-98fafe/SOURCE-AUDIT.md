# SOURCE AUDIT - COMMUNITY CONNECT V2.0

- Owner: CHAT 01
- Phase: 00
- Task: P00.01
- Run: 20261211-234356-98fafe
- Time: 2026-12-11 23:43:56 +07:00
- Branch: main
- Commit: 484cef961e8fd8d91cd09b2a796e74a791ac1654
- Working tree before audit: DIRTY
- Status: STATIC EVIDENCE / REVIEW REQUIRED

## Git working tree
- Existing status entries: 2
- No existing source changes were reverted.
- No staging, commit, reset, checkout or push.

## Installed tool availability
- git: True
- node: True
- npm.cmd: True
- mysql: False
- npx.cmd: True
- pnpm.cmd: False
- docker: False
- vercel: False
- gh: False

PowerShell: 5.1.26100.9818

## File inventory summary
- Git-discovered paths: 1371
- Eligible paths: 1371
- Sensitive/generated exclusions: 0

## Top-level directory distribution
- [root]: 6
- apps: 1325
- docs: 10
- packages: 30

## Complete eligible path inventory
~~~text
.gitignore
apps/backend/.password-reset-cleanup.mts
apps/backend/.password-reset-grants.mts
apps/backend/package.json
apps/backend/prisma/schema.prisma
apps/backend/prisma7.config.ts
apps/backend/src/app.ts
apps/backend/src/config/allowed-origins.ts
apps/backend/src/config/auth.ts
apps/backend/src/config/cors.ts
apps/backend/src/config/database.ts
apps/backend/src/config/env.ts
apps/backend/src/config/mfa.ts
apps/backend/src/config/prisma.ts
apps/backend/src/config/storage.ts
apps/backend/src/config/trusted-proxy.ts
apps/backend/src/constants/api.ts
apps/backend/src/constants/permissions.ts
apps/backend/src/constants/roles.ts
apps/backend/src/errors/auth.error.ts
apps/backend/src/errors/community.error.ts
apps/backend/src/errors/http-error.ts
apps/backend/src/integrations/ai/.gitkeep
apps/backend/src/integrations/email/email.service.ts
apps/backend/src/integrations/maps/.gitkeep
apps/backend/src/integrations/storage/.gitkeep
apps/backend/src/middlewares/authentication.middleware.ts
apps/backend/src/middlewares/authorization.middleware.ts
apps/backend/src/middlewares/community-error-handler.ts
apps/backend/src/middlewares/community-http.middleware.ts
apps/backend/src/middlewares/community-rate-limit.middleware.ts
apps/backend/src/middlewares/error-handler.ts
apps/backend/src/middlewares/not-found.ts
apps/backend/src/middlewares/rate-limit.middleware.ts
apps/backend/src/middlewares/security-headers.ts
apps/backend/src/modules/admin/.gitkeep
apps/backend/src/modules/admin-dashboard/admin-dashboard.routes.ts
apps/backend/src/modules/admin-dashboard/admin-dashboard.service.ts
apps/backend/src/modules/admin-dashboard/dashboard-window.ts
apps/backend/src/modules/administration/administration.policy.ts
apps/backend/src/modules/administration/administration-analytics.core.ts
apps/backend/src/modules/administration/administration-analytics.routes.ts
apps/backend/src/modules/administration/administration-analytics.service.ts
apps/backend/src/modules/administration/administration-audit.dto.ts
apps/backend/src/modules/administration/administration-operations.core.ts
apps/backend/src/modules/administration/administration-operations.routes.ts
apps/backend/src/modules/administration/administration-operations.service.ts
apps/backend/src/modules/administration/administration-verification.core.ts
apps/backend/src/modules/administration/administration-verification.routes.ts
apps/backend/src/modules/administration/administration-verification.service.ts
apps/backend/src/modules/admin-users/account-action.policy.ts
apps/backend/src/modules/admin-users/admin-account-action.service.ts
apps/backend/src/modules/admin-users/admin-role-revocation.core.ts
apps/backend/src/modules/admin-users/admin-role-revocation.routes.ts
apps/backend/src/modules/admin-users/admin-role-revocation.service.ts
apps/backend/src/modules/admin-users/admin-user-invite.service.ts
apps/backend/src/modules/admin-users/admin-users.routes.ts
apps/backend/src/modules/admin-users/admin-users.service.ts
apps/backend/src/modules/advanced/advanced.constants.ts
apps/backend/src/modules/advanced/advanced.contracts.ts
apps/backend/src/modules/advanced/advanced.dto.ts
apps/backend/src/modules/advanced/advanced.types.ts
apps/backend/src/modules/advanced/advanced.validator.ts
apps/backend/src/modules/advanced/advanced-access.policy.ts
apps/backend/src/modules/advanced/advanced-validation.rules.ts
apps/backend/src/modules/analytics/.gitkeep
apps/backend/src/modules/appeals/.gitkeep
apps/backend/src/modules/appeals/appeal-fixture.service.ts
apps/backend/src/modules/audit/.gitkeep
apps/backend/src/modules/audit/own-moderation-audit.service.ts
apps/backend/src/modules/audit/rbac-audit.service.ts
apps/backend/src/modules/auth/.gitkeep
apps/backend/src/modules/auth/access-policy.ts
apps/backend/src/modules/auth/account-rate-limit.service.ts
apps/backend/src/modules/auth/auth.constants.ts
apps/backend/src/modules/auth/auth.controller.ts
apps/backend/src/modules/auth/auth.dto.ts
apps/backend/src/modules/auth/auth.repository.ts
apps/backend/src/modules/auth/auth.routes.ts
apps/backend/src/modules/auth/auth.service.ts
apps/backend/src/modules/auth/auth.types.ts
apps/backend/src/modules/auth/auth.validator.ts
apps/backend/src/modules/auth/login.repository.ts
apps/backend/src/modules/auth/login.service.ts
apps/backend/src/modules/auth/mfa/admin-provision.controller.ts
apps/backend/src/modules/auth/mfa/mfa.constants.ts
apps/backend/src/modules/auth/mfa/mfa.controller.ts
apps/backend/src/modules/auth/mfa/mfa.repository.ts
apps/backend/src/modules/auth/mfa/mfa.routes.ts
apps/backend/src/modules/auth/mfa/mfa.types.ts
apps/backend/src/modules/auth/mfa/mfa-bootstrap.service.ts
apps/backend/src/modules/auth/mfa/mfa-crypto.service.ts
apps/backend/src/modules/auth/mfa/mfa-email.config.ts
apps/backend/src/modules/auth/mfa/mfa-enrollment.service.ts
apps/backend/src/modules/auth/mfa/mfa-login.dto.ts
apps/backend/src/modules/auth/mfa/mfa-login.service.ts
apps/backend/src/modules/auth/mfa/mfa-login.validator.ts
apps/backend/src/modules/auth/mfa/mfa-password.service.ts
apps/backend/src/modules/auth/mfa/mfa-recovery.dto.ts
apps/backend/src/modules/auth/mfa/mfa-recovery.service.ts
apps/backend/src/modules/auth/mfa/mfa-recovery.validator.ts
apps/backend/src/modules/auth/mfa/mfa-session.service.ts
apps/backend/src/modules/auth/mfa/mfa-session-assurance.ts
apps/backend/src/modules/auth/mfa/mfa-totp.service.ts
apps/backend/src/modules/auth/password.service.ts
apps/backend/src/modules/auth/password-reset.controller.ts
apps/backend/src/modules/auth/password-reset.repository.ts
apps/backend/src/modules/auth/password-reset.service.ts
apps/backend/src/modules/auth/password-reset.validator.ts
apps/backend/src/modules/auth/session.controller.ts
apps/backend/src/modules/auth/session.repository.ts
apps/backend/src/modules/auth/session.service.ts
apps/backend/src/modules/auth/session-http.middleware.ts
apps/backend/src/modules/auth/session-logout.repository.ts
apps/backend/src/modules/auth/session-management.controller.ts
apps/backend/src/modules/auth/session-management.dto.ts
apps/backend/src/modules/auth/session-management.repository.ts
apps/backend/src/modules/auth/session-management.service.ts
apps/backend/src/modules/auth/session-management.validator.ts
apps/backend/src/modules/auth/token.service.ts
apps/backend/src/modules/blocks/block.authorization.ts
apps/backend/src/modules/blocks/block.repository.ts
apps/backend/src/modules/blocks/block.service.ts
apps/backend/src/modules/blocks/block-error.policy.ts
apps/backend/src/modules/blocks/block-write.config.ts
apps/backend/src/modules/campaigns/.gitkeep
apps/backend/src/modules/campaigns/campaign.constants.ts
apps/backend/src/modules/campaigns/campaign.dto.ts
apps/backend/src/modules/campaigns/campaign.policy.ts
apps/backend/src/modules/campaigns/campaign.repository.ts
apps/backend/src/modules/campaigns/campaign.routes.ts
apps/backend/src/modules/campaigns/campaign.service.ts
apps/backend/src/modules/campaigns/campaign.validator.ts
apps/backend/src/modules/campaigns/campaign-activity-draft.service.ts
apps/backend/src/modules/campaigns/campaign-category.service.ts
apps/backend/src/modules/campaigns/campaign-content.service.ts
apps/backend/src/modules/campaigns/campaign-contribution.policy.ts
apps/backend/src/modules/campaigns/campaign-contribution.repository.ts
apps/backend/src/modules/campaigns/campaign-delete.service.ts
apps/backend/src/modules/campaigns/campaign-draft.policy.ts
apps/backend/src/modules/campaigns/campaign-draft.validator.ts
apps/backend/src/modules/campaigns/campaign-evidence-test.policy.ts
apps/backend/src/modules/campaigns/campaign-evidence-test.service.ts
apps/backend/src/modules/campaigns/campaign-gallery.service.ts
apps/backend/src/modules/campaigns/campaign-http.config.ts
apps/backend/src/modules/campaigns/campaign-lifecycle.policy.ts
apps/backend/src/modules/campaigns/campaign-lifecycle.service.ts
apps/backend/src/modules/campaigns/campaign-lifecycle.validator.ts
apps/backend/src/modules/campaigns/campaign-media.repository.ts
apps/backend/src/modules/campaigns/campaign-media.service.ts
apps/backend/src/modules/campaigns/campaign-progress.dto.ts
apps/backend/src/modules/campaigns/campaign-progress.policy.ts
apps/backend/src/modules/campaigns/campaign-progress.routes.ts
apps/backend/src/modules/campaigns/campaign-progress.validator.ts
apps/backend/src/modules/campaigns/campaign-progress-http.config.ts
apps/backend/src/modules/campaigns/campaign-progress-statistics.dto.ts
apps/backend/src/modules/campaigns/campaign-progress-statistics.service.ts
apps/backend/src/modules/campaigns/campaign-publication.service.ts
apps/backend/src/modules/campaigns/campaign-registration.dto.ts
apps/backend/src/modules/campaigns/campaign-registration.policy.ts
apps/backend/src/modules/campaigns/campaign-registration.repository.ts
apps/backend/src/modules/campaigns/campaign-registration.routes.ts
apps/backend/src/modules/campaigns/campaign-registration.service.ts
apps/backend/src/modules/campaigns/campaign-registration.validator.ts
apps/backend/src/modules/campaigns/campaign-registration-http.config.ts
apps/backend/src/modules/campaigns/campaign-registration-review.repository.ts
apps/backend/src/modules/campaigns/campaign-registration-review.service.ts
apps/backend/src/modules/campaigns/campaign-report.repository.ts
apps/backend/src/modules/campaigns/campaign-report.service.ts
apps/backend/src/modules/campaigns/campaign-update.repository.ts
apps/backend/src/modules/campaigns/campaign-update.service.ts
apps/backend/src/modules/campaigns/campaign-verification.policy.ts
apps/backend/src/modules/campaigns/campaign-verification.repository.ts
apps/backend/src/modules/campaigns/campaign-verification.service.ts
apps/backend/src/modules/campaigns/campaign-verification.validator.ts
apps/backend/src/modules/campaigns/organization-resource.dto.ts
apps/backend/src/modules/campaigns/organization-resource.policy.ts
apps/backend/src/modules/campaigns/organization-resource.repository.ts
apps/backend/src/modules/campaigns/organization-resource.routes.ts
apps/backend/src/modules/campaigns/organization-resource.service.ts
apps/backend/src/modules/campaigns/organization-resource.validator.ts
apps/backend/src/modules/campaigns/organization-resource-http.config.ts
apps/backend/src/modules/campaigns/organization-resource-statistics.dto.ts
apps/backend/src/modules/campaigns/organization-resource-statistics.service.ts
apps/backend/src/modules/comments/comment.authorization.ts
apps/backend/src/modules/comments/comment.dto.ts
apps/backend/src/modules/comments/comment.repository.ts
apps/backend/src/modules/comments/comment.routes.ts
apps/backend/src/modules/comments/comment.service.ts
apps/backend/src/modules/comments/comment.types.ts
apps/backend/src/modules/comments/comment.validator.ts
apps/backend/src/modules/comments/comment-create.controller.ts
apps/backend/src/modules/comments/comment-create.service.ts
apps/backend/src/modules/comments/comment-delete.controller.ts
apps/backend/src/modules/comments/comment-delete.service.ts
apps/backend/src/modules/comments/comment-error.policy.ts
apps/backend/src/modules/comments/comment-list.controller.ts
apps/backend/src/modules/comments/comment-list.service.ts
apps/backend/src/modules/comments/comment-list-query.ts
apps/backend/src/modules/comments/comment-management.service.ts
apps/backend/src/modules/comments/comment-reply.controller.ts
apps/backend/src/modules/comments/comment-reply.service.ts
apps/backend/src/modules/comments/comment-repository.types.ts
apps/backend/src/modules/comments/comment-update.controller.ts
apps/backend/src/modules/comments/comment-update.service.ts
apps/backend/src/modules/community/.gitkeep
apps/backend/src/modules/community/community.constants.ts
apps/backend/src/modules/community/community.dto.ts
apps/backend/src/modules/community/community.types.ts
apps/backend/src/modules/community/community.validator.ts
apps/backend/src/modules/community/community-access.policy.ts
apps/backend/src/modules/community/community-action.constants.ts
apps/backend/src/modules/community/community-action.policy.ts
apps/backend/src/modules/community/community-action-session.repository.ts
apps/backend/src/modules/community/community-pagination.ts
apps/backend/src/modules/community/community-router.ts
apps/backend/src/modules/community/community-social.routes.ts
apps/backend/src/modules/conversations/conversation.repository.ts
apps/backend/src/modules/conversations/conversation.routes.ts
apps/backend/src/modules/conversations/conversation-create.service.ts
apps/backend/src/modules/conversations/conversation-http.controller.ts
apps/backend/src/modules/conversations/conversation-lifecycle.service.ts
apps/backend/src/modules/conversations/conversation-prisma-test.adapter.ts
apps/backend/src/modules/conversations/conversation-query.service.ts
apps/backend/src/modules/coordinators/.gitkeep
apps/backend/src/modules/friends/friendship.dto.ts
apps/backend/src/modules/friends/friendship.policy.ts
apps/backend/src/modules/friends/friendship.repository.ts
apps/backend/src/modules/friends/friendship.routes.ts
apps/backend/src/modules/friends/friendship.service.ts
apps/backend/src/modules/friends/friendship.validator.ts
apps/backend/src/modules/friends/friendship-block.ts
apps/backend/src/modules/friends/friendship-list.policy.ts
apps/backend/src/modules/friends/friendship-list.service.ts
apps/backend/src/modules/groups/group.authorization.ts
apps/backend/src/modules/groups/group.dto.ts
apps/backend/src/modules/groups/group.repository.ts
apps/backend/src/modules/groups/group.routes.ts
apps/backend/src/modules/groups/group.service.ts
apps/backend/src/modules/groups/group.validator.ts
apps/backend/src/modules/groups/group-admin-capabilities.ts
apps/backend/src/modules/groups/group-admin-dashboard.service.ts
apps/backend/src/modules/groups/group-comment-moderation.routes.ts
apps/backend/src/modules/groups/group-comment-moderation.service.ts
apps/backend/src/modules/groups/group-discovery.routes.ts
apps/backend/src/modules/groups/group-discovery.service.ts
apps/backend/src/modules/groups/group-media.policy.ts
apps/backend/src/modules/groups/group-media.routes.ts
apps/backend/src/modules/groups/group-media.service.ts
apps/backend/src/modules/groups/group-media.validator.ts
apps/backend/src/modules/groups/group-member-identity.service.ts
apps/backend/src/modules/groups/group-member-search.validator.ts
apps/backend/src/modules/groups/group-membership.routes.ts
apps/backend/src/modules/groups/group-membership.service.ts
apps/backend/src/modules/groups/group-moderation.authorization.ts
apps/backend/src/modules/groups/group-moderation.repository.ts
apps/backend/src/modules/groups/group-moderation.service.ts
apps/backend/src/modules/groups/group-moderation-approval.routes.ts
apps/backend/src/modules/groups/group-moderation-approval.service.ts
apps/backend/src/modules/groups/group-moderation-decision.routes.ts
apps/backend/src/modules/groups/group-moderation-decision.service.ts
apps/backend/src/modules/groups/group-moderation-history.routes.ts
apps/backend/src/modules/groups/group-moderation-history.service.ts
apps/backend/src/modules/groups/group-moderation-preview.routes.ts
apps/backend/src/modules/groups/group-moderation-preview.service.ts
apps/backend/src/modules/groups/group-moderation-queue.routes.ts
apps/backend/src/modules/groups/group-permissions.policy.ts
apps/backend/src/modules/groups/group-permissions.repository.ts
apps/backend/src/modules/groups/group-permissions.service.ts
apps/backend/src/modules/groups/group-post.authorization.ts
apps/backend/src/modules/groups/group-post.dto.ts
apps/backend/src/modules/groups/group-post.repository.ts
apps/backend/src/modules/groups/group-post.routes.ts
apps/backend/src/modules/groups/group-post.service.ts
apps/backend/src/modules/groups/group-post-controls.policy.ts
apps/backend/src/modules/groups/group-post-controls.repository.ts
apps/backend/src/modules/groups/group-post-controls.service.ts
apps/backend/src/modules/groups/group-post-media.routes.ts
apps/backend/src/modules/groups/group-post-media.service.ts
apps/backend/src/modules/groups/group-post-social.routes.ts
apps/backend/src/modules/groups/group-post-social.service.ts
apps/backend/src/modules/groups/group-report.policy.ts
apps/backend/src/modules/groups/group-report.service.ts
apps/backend/src/modules/groups/group-restrictions.policy.ts
apps/backend/src/modules/groups/group-restrictions.repository.ts
apps/backend/src/modules/groups/group-restrictions.service.ts
apps/backend/src/modules/groups/group-role.routes.ts
apps/backend/src/modules/groups/group-role.service.ts
apps/backend/src/modules/groups/group-settings.policy.ts
apps/backend/src/modules/groups/group-settings.repository.ts
apps/backend/src/modules/groups/group-settings.service.ts
apps/backend/src/modules/groups/group-statistics.repository.ts
apps/backend/src/modules/handovers/.gitkeep
apps/backend/src/modules/handovers/repository.ts
apps/backend/src/modules/handovers/routes.ts
apps/backend/src/modules/handovers/service.ts
apps/backend/src/modules/handovers/validator.ts
apps/backend/src/modules/incidents/.gitkeep
apps/backend/src/modules/incidents/incident-fixture.http.ts
apps/backend/src/modules/incidents/incident-fixture.repository.ts
apps/backend/src/modules/incidents/incident-fixture.service.ts
apps/backend/src/modules/incidents/incident-fixtures.ts
apps/backend/src/modules/incidents/incident-moderation.http.ts
apps/backend/src/modules/incidents/incident-moderation.service.ts
apps/backend/src/modules/interactions/interaction.authorization.ts
apps/backend/src/modules/interactions/interaction.constants.ts
apps/backend/src/modules/interactions/interaction.repository.ts
apps/backend/src/modules/interactions/interaction.types.ts
apps/backend/src/modules/interactions/interaction.validator.ts
apps/backend/src/modules/interactions/interaction-error.policy.ts
apps/backend/src/modules/interactions/interaction-read.service.ts
apps/backend/src/modules/interactions/interaction-target.repository.ts
apps/backend/src/modules/interactions/interaction-write.config.ts
apps/backend/src/modules/interactions/post-like.service.ts
apps/backend/src/modules/interactions/post-like-list.service.ts
apps/backend/src/modules/interactions/post-repost.repository.ts
apps/backend/src/modules/interactions/post-repost.service.ts
apps/backend/src/modules/interactions/post-repost.validator.ts
apps/backend/src/modules/interactions/post-save.service.ts
apps/backend/src/modules/interactions/post-share.service.ts
apps/backend/src/modules/locations/.gitkeep
apps/backend/src/modules/locations/location-fixture.http.ts
apps/backend/src/modules/locations/location-fixture.repository.ts
apps/backend/src/modules/locations/location-fixture.service.ts
apps/backend/src/modules/locations/location-fixtures.ts
apps/backend/src/modules/locations/location-foundation.service.ts
apps/backend/src/modules/locations/location-moderation.routes.ts
apps/backend/src/modules/locations/location-moderation.service.ts
apps/backend/src/modules/locations/location-publication.routes.ts
apps/backend/src/modules/locations/location-publication.service.ts
apps/backend/src/modules/locations/location-report.routes.ts
apps/backend/src/modules/locations/location-report.service.ts
apps/backend/src/modules/locations/location-suggestion.routes.ts
apps/backend/src/modules/locations/location-suggestion.service.ts
apps/backend/src/modules/locations/location-verification.routes.ts
apps/backend/src/modules/locations/location-verification.service.ts
apps/backend/src/modules/media/.gitkeep
apps/backend/src/modules/media/media.dto.ts
apps/backend/src/modules/media/media.repository.ts
apps/backend/src/modules/media/media.types.ts
apps/backend/src/modules/media/media.validator.ts
apps/backend/src/modules/media/media-access.policy.ts
apps/backend/src/modules/media/media-access.service.ts
apps/backend/src/modules/media/media-file.limits.ts
apps/backend/src/modules/media/media-file.signature.ts
apps/backend/src/modules/media/media-file.validator.ts
apps/backend/src/modules/media/media-local-storage.provider.ts
apps/backend/src/modules/media/media-r2-delete-queue.service.ts
apps/backend/src/modules/media/media-r2-storage.provider.ts
apps/backend/src/modules/media/media-repository.types.ts
apps/backend/src/modules/media/media-storage.service.ts
apps/backend/src/modules/media/media-storage.types.ts
apps/backend/src/modules/media/media-storage-key.ts
apps/backend/src/modules/media/media-storage-manifest.ts
apps/backend/src/modules/media/media-storage-path.ts
apps/backend/src/modules/media/media-upload.authorization.ts
apps/backend/src/modules/media/media-upload.controller.ts
apps/backend/src/modules/media/media-upload.multipart.ts
apps/backend/src/modules/media/media-upload.routes.ts
apps/backend/src/modules/media/media-upload.service.ts
apps/backend/src/modules/media/media-upload-budget.ts
apps/backend/src/modules/media/media-video.validator.ts
apps/backend/src/modules/media/media-video-response.ts
apps/backend/src/modules/media/media-write.config.ts
apps/backend/src/modules/media/profile-media.service.ts
apps/backend/src/modules/media/profile-media.types.ts
apps/backend/src/modules/media/profile-media.validator.ts
apps/backend/src/modules/media/profile-media-projection.ts
apps/backend/src/modules/messages/.gitkeep
apps/backend/src/modules/messages/message.repository.ts
apps/backend/src/modules/messages/message.routes.ts
apps/backend/src/modules/messages/message-attachment.policy.ts
apps/backend/src/modules/messages/message-http.controller.ts
apps/backend/src/modules/messages/message-prisma-test.adapter.ts
apps/backend/src/modules/messages/message-query.service.ts
apps/backend/src/modules/messages/message-read-status.service.ts
apps/backend/src/modules/messages/message-report.service.ts
apps/backend/src/modules/messages/message-write.service.ts
apps/backend/src/modules/messenger/messenger.routes.ts
apps/backend/src/modules/messenger/messenger-aid-context.service.ts
apps/backend/src/modules/messenger/messenger-conversation.policy.ts
apps/backend/src/modules/messenger/messenger-conversation.repository.ts
apps/backend/src/modules/messenger/messenger-conversation.service.ts
apps/backend/src/modules/messenger/messenger-conversation.validator.ts
apps/backend/src/modules/messenger/messenger-group.policy.ts
apps/backend/src/modules/messenger/messenger-group.service.ts
apps/backend/src/modules/messenger/messenger-media.policy.ts
apps/backend/src/modules/messenger/messenger-media.routes.ts
apps/backend/src/modules/messenger/messenger-media.service.ts
apps/backend/src/modules/messenger/messenger-media.storage.ts
apps/backend/src/modules/messenger/messenger-message.policy.ts
apps/backend/src/modules/messenger/messenger-message.repository.ts
apps/backend/src/modules/messenger/messenger-message.service.ts
apps/backend/src/modules/messenger/messenger-message.validator.ts
apps/backend/src/modules/messenger/messenger-message-actions.service.ts
apps/backend/src/modules/messenger/messenger-message-social.service.ts
apps/backend/src/modules/messenger/messenger-notice.service.ts
apps/backend/src/modules/messenger/messenger-preferences.service.ts
apps/backend/src/modules/messenger/messenger-reading.service.ts
apps/backend/src/modules/messenger/messenger-realtime.events.ts
apps/backend/src/modules/messenger/messenger-realtime.socket.ts
apps/backend/src/modules/messenger/messenger-report-review.policy.ts
apps/backend/src/modules/messenger/messenger-report-review.service.ts
apps/backend/src/modules/messenger/messenger-request.policy.ts
apps/backend/src/modules/messenger/messenger-request.service.ts
apps/backend/src/modules/messenger/messenger-request-revocation.ts
apps/backend/src/modules/messenger/messenger-safety.service.ts
apps/backend/src/modules/moderation/.gitkeep
apps/backend/src/modules/moderation/admin-aid-management.service.ts
apps/backend/src/modules/moderation/admin-aid-monitor.service.ts
apps/backend/src/modules/moderation/admin-catalog.service.ts
apps/backend/src/modules/moderation/admin-comment-policy.ts
apps/backend/src/modules/moderation/admin-group-management.service.ts
apps/backend/src/modules/moderation/admin-media-policy.ts
apps/backend/src/modules/moderation/admin-nova-chat.service.ts
apps/backend/src/modules/moderation/admin-nova-provider.service.ts
apps/backend/src/modules/moderation/admin-nova-statistics.service.ts
apps/backend/src/modules/moderation/admin-organization-management.service.ts
apps/backend/src/modules/moderation/admin-post-policy.ts
apps/backend/src/modules/moderation/admin-report-policy.ts
apps/backend/src/modules/moderation/moderation.authorization.ts
apps/backend/src/modules/moderation/moderation.constants.ts
apps/backend/src/modules/moderation/moderation.controller.ts
apps/backend/src/modules/moderation/moderation.dto.ts
apps/backend/src/modules/moderation/moderation.repository.ts
apps/backend/src/modules/moderation/moderation.routes.ts
apps/backend/src/modules/moderation/moderation.service.ts
apps/backend/src/modules/moderation/moderation.types.ts
apps/backend/src/modules/moderation/moderation.validator.ts
apps/backend/src/modules/moderation/moderation-comment-admin.service.ts
apps/backend/src/modules/moderation/moderation-community-queue.service.ts
apps/backend/src/modules/moderation/moderation-post-admin.service.ts
apps/backend/src/modules/moderation/moderation-post-media.service.ts
apps/backend/src/modules/moderation/moderation-queue.controller.ts
apps/backend/src/modules/moderation/moderation-snapshot-token.ts
apps/backend/src/modules/moderation/moderation-transition.policy.ts
apps/backend/src/modules/mutual-aid/aid-activity-progress.service.ts
apps/backend/src/modules/mutual-aid/aid-agreement.authorization.ts
apps/backend/src/modules/mutual-aid/aid-agreement.lifecycle.ts
apps/backend/src/modules/mutual-aid/aid-agreement.policy.ts
apps/backend/src/modules/mutual-aid/aid-agreement.repository.ts
apps/backend/src/modules/mutual-aid/aid-agreement.service.ts
apps/backend/src/modules/mutual-aid/aid-completion.commands.ts
apps/backend/src/modules/mutual-aid/aid-completion.history.ts
apps/backend/src/modules/mutual-aid/aid-completion.integrity.ts
apps/backend/src/modules/mutual-aid/aid-completion.integrity-policy.ts
apps/backend/src/modules/mutual-aid/aid-completion.ledger.ts
apps/backend/src/modules/mutual-aid/aid-completion.policy.ts
apps/backend/src/modules/mutual-aid/aid-completion.reconciliation.ts
apps/backend/src/modules/mutual-aid/aid-completion.repository.ts
apps/backend/src/modules/mutual-aid/aid-completion.retry.ts
apps/backend/src/modules/mutual-aid/aid-completion.service.ts
apps/backend/src/modules/mutual-aid/aid-completion.withdrawal.ts
apps/backend/src/modules/mutual-aid/aid-completion.writer.ts
apps/backend/src/modules/mutual-aid/aid-completion.write-service.ts
apps/backend/src/modules/mutual-aid/aid-completion-v2.policy.ts
apps/backend/src/modules/mutual-aid/aid-completion-v2.service.ts
apps/backend/src/modules/mutual-aid/aid-contact.policy.ts
apps/backend/src/modules/mutual-aid/aid-contact.service.ts
apps/backend/src/modules/mutual-aid/aid-coverage.service.ts
apps/backend/src/modules/mutual-aid/aid-read-v2.service.ts
apps/backend/src/modules/mutual-aid/aid-reconciliation.policy.ts
apps/backend/src/modules/mutual-aid/aid-registration-v2.policy.ts
apps/backend/src/modules/mutual-aid/aid-registration-v2.service.ts
apps/backend/src/modules/mutual-aid/aid-review-v2.policy.ts
apps/backend/src/modules/mutual-aid/aid-review-v2.service.ts
apps/backend/src/modules/mutual-aid/aid-social-interactions.routes.ts
apps/backend/src/modules/mutual-aid/aid-workflow-v2.guard.ts
apps/backend/src/modules/mutual-aid/attachments.routes.ts
apps/backend/src/modules/mutual-aid/constants.ts
apps/backend/src/modules/mutual-aid/dto.ts
apps/backend/src/modules/mutual-aid/notice.ts
apps/backend/src/modules/mutual-aid/proposed-transitions.ts
apps/backend/src/modules/mutual-aid/quantity.ts
apps/backend/src/modules/mutual-aid/registration-applicant.ts
apps/backend/src/modules/mutual-aid/remaining-support.policy.ts
apps/backend/src/modules/mutual-aid/review-signals.ts
apps/backend/src/modules/mutual-aid/scope.ts
apps/backend/src/modules/mutual-aid/types.ts
apps/backend/src/modules/mutual-aid/validator.ts
apps/backend/src/modules/mutual-aid/whole-package.ts
apps/backend/src/modules/notifications/.gitkeep
apps/backend/src/modules/notifications/group-notification.events.ts
apps/backend/src/modules/notifications/group-notification.service.ts
apps/backend/src/modules/notifications/group-notification.types.ts
apps/backend/src/modules/notifications/group-notification-preferences.policy.ts
apps/backend/src/modules/notifications/group-notification-preferences.repository.ts
apps/backend/src/modules/notifications/notification.repository.ts
apps/backend/src/modules/notifications/notification.routes.ts
apps/backend/src/modules/notifications/notification.service.ts
apps/backend/src/modules/notifications/organization-notification.service.ts
apps/backend/src/modules/nova/nova-chat.routes.ts
apps/backend/src/modules/nova/nova-chat-selection.ts
apps/backend/src/modules/nova/nova-fixture.http.ts
apps/backend/src/modules/nova/nova-fixture.provider.ts
apps/backend/src/modules/nova/nova-fixture.repository.ts
apps/backend/src/modules/nova/nova-fixture.service.ts
apps/backend/src/modules/nova/nova-history.routes.ts
apps/backend/src/modules/nova/nova-local-auto.ts
apps/backend/src/modules/nova/nova-runtime.routes.ts
apps/backend/src/modules/nova/nova-runtime.service.ts
apps/backend/src/modules/nova/nova-system-prompt.ts
apps/backend/src/modules/nova/providers/cloudflare.provider.ts
apps/backend/src/modules/nova/providers/gemini.provider.ts
apps/backend/src/modules/nova/providers/groq.provider.ts
apps/backend/src/modules/nova/providers/ollama.provider.ts
apps/backend/src/modules/nova/providers/provider.config.ts
apps/backend/src/modules/nova/providers/provider.registry.ts
apps/backend/src/modules/nova/providers/provider.router.ts
apps/backend/src/modules/nova/providers/provider.runtime.ts
apps/backend/src/modules/nova/providers/provider.transport.ts
apps/backend/src/modules/nova/providers/provider.types.ts
apps/backend/src/modules/organizations/.gitkeep
apps/backend/src/modules/organizations/coordination.dto.ts
apps/backend/src/modules/organizations/coordination.policy.ts
apps/backend/src/modules/organizations/coordination.repository.ts
apps/backend/src/modules/organizations/coordination.routes.ts
apps/backend/src/modules/organizations/coordination.service.ts
apps/backend/src/modules/organizations/coordination.validator.ts
apps/backend/src/modules/organizations/coordination-activity.repository.ts
apps/backend/src/modules/organizations/coordination-activity.service.ts
apps/backend/src/modules/organizations/coordination-activity.validator.ts
apps/backend/src/modules/organizations/coordination-dashboard.dto.ts
apps/backend/src/modules/organizations/coordination-dashboard.service.ts
apps/backend/src/modules/organizations/coordination-http.config.ts
apps/backend/src/modules/organizations/foundation.constants.ts
apps/backend/src/modules/organizations/foundation.dto.ts
apps/backend/src/modules/organizations/foundation.policy.ts
apps/backend/src/modules/organizations/foundation.types.ts
apps/backend/src/modules/organizations/foundation.validator.ts
apps/backend/src/modules/organizations/membership.policy.ts
apps/backend/src/modules/organizations/membership.routes.ts
apps/backend/src/modules/organizations/membership.service.ts
apps/backend/src/modules/organizations/membership.validator.ts
apps/backend/src/modules/organizations/membership-http.config.ts
apps/backend/src/modules/organizations/membership-identity.dto.ts
apps/backend/src/modules/organizations/membership-registration.policy.ts
apps/backend/src/modules/organizations/membership-registration.service.ts
apps/backend/src/modules/organizations/organization.controller.ts
apps/backend/src/modules/organizations/organization.routes.ts
apps/backend/src/modules/organizations/organization-branding.service.ts
apps/backend/src/modules/organizations/organization-evidence-http.ts
apps/backend/src/modules/organizations/organization-follow.service.ts
apps/backend/src/modules/organizations/organization-http.config.ts
apps/backend/src/modules/organizations/private-evidence.policy.ts
apps/backend/src/modules/organizations/private-evidence.service.ts
apps/backend/src/modules/organizations/private-evidence.storage.ts
apps/backend/src/modules/organizations/profile.policy.ts
apps/backend/src/modules/organizations/profile.repository.ts
apps/backend/src/modules/organizations/profile.service.ts
apps/backend/src/modules/organizations/public-directory.routes.ts
apps/backend/src/modules/organizations/verification.policy.ts
apps/backend/src/modules/organizations/verification.repository.ts
apps/backend/src/modules/organizations/verification.service.ts
apps/backend/src/modules/organizations/verification.validator.ts
apps/backend/src/modules/organizations/verification-review.policy.ts
apps/backend/src/modules/organizations/verification-review.repository.ts
apps/backend/src/modules/organizations/verification-review.service.ts
apps/backend/src/modules/organizations/verification-review.validator.ts
apps/backend/src/modules/permissions/.gitkeep
apps/backend/src/modules/permissions/permissions.controller.ts
apps/backend/src/modules/permissions/permissions.dto.ts
apps/backend/src/modules/permissions/permissions.repository.ts
apps/backend/src/modules/permissions/permissions.routes.ts
apps/backend/src/modules/permissions/permissions.service.ts
apps/backend/src/modules/permissions/permissions.types.ts
apps/backend/src/modules/permissions/permissions.validator.ts
apps/backend/src/modules/posts/post.authorization.ts
apps/backend/src/modules/posts/post.dto.ts
apps/backend/src/modules/posts/post.repository.ts
apps/backend/src/modules/posts/post.routes.ts
apps/backend/src/modules/posts/post.types.ts
apps/backend/src/modules/posts/post.validator.ts
apps/backend/src/modules/posts/post-category.controller.ts
apps/backend/src/modules/posts/post-category.repository.ts
apps/backend/src/modules/posts/post-category.routes.ts
apps/backend/src/modules/posts/post-category.service.ts
apps/backend/src/modules/posts/post-category.types.ts
apps/backend/src/modules/posts/post-create.controller.ts
apps/backend/src/modules/posts/post-create.service.ts
apps/backend/src/modules/posts/post-delete.controller.ts
apps/backend/src/modules/posts/post-delete.service.ts
apps/backend/src/modules/posts/post-detail.controller.ts
apps/backend/src/modules/posts/post-detail.service.ts
apps/backend/src/modules/posts/post-error.policy.ts
apps/backend/src/modules/posts/post-feed.controller.ts
apps/backend/src/modules/posts/post-feed.repository.ts
apps/backend/src/modules/posts/post-feed.service.ts
apps/backend/src/modules/posts/post-following-filter.ts
apps/backend/src/modules/posts/post-media.repository.ts
apps/backend/src/modules/posts/post-media.service.ts
apps/backend/src/modules/posts/post-media.types.ts
apps/backend/src/modules/posts/post-personal.controller.ts
apps/backend/src/modules/posts/post-personal.service.ts
apps/backend/src/modules/posts/post-public-image.controller.ts
apps/backend/src/modules/posts/post-public-read.service.ts
apps/backend/src/modules/posts/post-shared-read.service.ts
apps/backend/src/modules/posts/post-update.controller.ts
apps/backend/src/modules/posts/post-update.service.ts
apps/backend/src/modules/posts/post-write.config.ts
apps/backend/src/modules/profiles/profile-details.privacy.ts
apps/backend/src/modules/profiles/profile-details.repository.ts
apps/backend/src/modules/profiles/profile-details.routes.ts
apps/backend/src/modules/profiles/profile-details.service.ts
apps/backend/src/modules/profiles/profile-details.types.ts
apps/backend/src/modules/profiles/profile-details.validator.ts
apps/backend/src/modules/profiles/profile-details-public.service.ts
apps/backend/src/modules/realtime/messaging-notification-test.policy.ts
apps/backend/src/modules/realtime/messaging-runtime.history.ts
apps/backend/src/modules/realtime/messaging-runtime.manifest.ts
apps/backend/src/modules/realtime/messaging-runtime.routes.ts
apps/backend/src/modules/realtime/messaging-runtime.socket.ts
apps/backend/src/modules/realtime/messaging-runtime.source.ts
apps/backend/src/modules/realtime/messaging-test-session.ts
apps/backend/src/modules/relationships/member-discovery.service.ts
apps/backend/src/modules/relationships/profile-connections.service.ts
apps/backend/src/modules/relationships/relationship.service.ts
apps/backend/src/modules/reports/report.authorization.ts
apps/backend/src/modules/reports/report.repository.ts
apps/backend/src/modules/reports/report.service.ts
apps/backend/src/modules/reports/report.types.ts
apps/backend/src/modules/reports/report.validator.ts
apps/backend/src/modules/reports/report-error.policy.ts
apps/backend/src/modules/reports/report-target.repository.ts
apps/backend/src/modules/reports/report-write.config.ts
apps/backend/src/modules/resources/.gitkeep
apps/backend/src/modules/resources/controller.ts
apps/backend/src/modules/resources/dto.ts
apps/backend/src/modules/resources/image.service.ts
apps/backend/src/modules/resources/policy.ts
apps/backend/src/modules/resources/repository.ts
apps/backend/src/modules/resources/routes.ts
apps/backend/src/modules/resources/service.ts
apps/backend/src/modules/resources/validator.ts
apps/backend/src/modules/roles/.gitkeep
apps/backend/src/modules/roles/roles.controller.ts
apps/backend/src/modules/roles/roles.dto.ts
apps/backend/src/modules/roles/roles.repository.ts
apps/backend/src/modules/roles/roles.routes.ts
apps/backend/src/modules/roles/roles.service.ts
apps/backend/src/modules/roles/roles.types.ts
apps/backend/src/modules/roles/roles.validator.ts
apps/backend/src/modules/search/.gitkeep
apps/backend/src/modules/search/community-search.routes.ts
apps/backend/src/modules/search/community-search.service.ts
apps/backend/src/modules/sponsors/.gitkeep
apps/backend/src/modules/support/.gitkeep
apps/backend/src/modules/support/controller.ts
apps/backend/src/modules/support/direct-publish.policy.ts
apps/backend/src/modules/support/dto.ts
apps/backend/src/modules/support/image.service.ts
apps/backend/src/modules/support/policy.ts
apps/backend/src/modules/support/repository.ts
apps/backend/src/modules/support/routes.ts
apps/backend/src/modules/support/service.ts
apps/backend/src/modules/support/validator.ts
apps/backend/src/modules/users/.gitkeep
apps/backend/src/modules/users/profile-image.service.ts
apps/backend/src/modules/users/profile-image-publication.policy.ts
apps/backend/src/modules/users/user-profile.controller.ts
apps/backend/src/modules/users/user-profile.dto.ts
apps/backend/src/modules/users/user-profile.repository.ts
apps/backend/src/modules/users/user-profile.routes.ts
apps/backend/src/modules/users/user-profile.service.ts
apps/backend/src/modules/users/user-profile.types.ts
apps/backend/src/modules/users/user-profile-security.policy.ts
apps/backend/src/modules/users/user-profile-update.service.ts
apps/backend/src/modules/verifications/.gitkeep
apps/backend/src/modules/volunteers/.gitkeep
apps/backend/src/modules/volunteers/production.config.ts
apps/backend/src/modules/volunteers/routes.ts
apps/backend/src/modules/volunteers/service.ts
apps/backend/src/modules/volunteers/validator.ts
apps/backend/src/routes/api-v1.routes.ts
apps/backend/src/routes/health.routes.ts
apps/backend/src/routes/mutual-aid-directory.routes.ts
apps/backend/src/routes/mutual-aid-report.routes.ts
apps/backend/src/scripts/auth-account-rate-limit-check.ts
apps/backend/src/scripts/auth-audit-check.ts
apps/backend/src/scripts/auth-authorization-check.ts
apps/backend/src/scripts/auth-concurrency-check.ts
apps/backend/src/scripts/auth-final-policy-audit-check.ts
apps/backend/src/scripts/auth-final-session-race-check.ts
apps/backend/src/scripts/auth-http-check.ts
apps/backend/src/scripts/auth-lifecycle-check.ts
apps/backend/src/scripts/auth-multi-session-check.ts
apps/backend/src/scripts/auth-security-check.ts
apps/backend/src/scripts/auth-security-test.helpers.ts
apps/backend/src/scripts/auth-server-security-check.ts
apps/backend/src/scripts/auth-test.config.ts
apps/backend/src/scripts/auth-test.helpers.ts
apps/backend/src/scripts/auth-test.types.ts
apps/backend/src/scripts/auth-test-report.ts
apps/backend/src/scripts/auth-test-runner.ts
apps/backend/src/scripts/db-check.ts
apps/backend/src/scripts/login-db-check.ts
apps/backend/src/scripts/login-repository-check.ts
apps/backend/src/scripts/login-service-check.ts
apps/backend/src/scripts/login-validation-check.ts
apps/backend/src/scripts/mfa-bootstrap.ts
apps/backend/src/scripts/rbac-security-check.ts
apps/backend/src/scripts/registration-check.ts
apps/backend/src/scripts/registration-token-check.ts
apps/backend/src/scripts/session-management-check.ts
apps/backend/src/scripts/verification-check.ts
apps/backend/src/scripts/verification-security-check.ts
apps/backend/src/server.ts
apps/backend/src/services/security-audit.service.ts
apps/backend/src/sockets/index.ts
apps/backend/src/sockets/notification.socket.ts
apps/backend/src/types/.gitkeep
apps/backend/src/utils/.gitkeep
apps/backend/src/utils/crypto.ts
apps/backend/tests/.gitkeep
apps/backend/tests/auth-foundation.test.ts
apps/backend/tests/integration/group-settings.qa.mts
apps/backend/tests/integration/local-account-realtime.qa.mts
apps/backend/tests/integration/nova-status.test.mts
apps/backend/tests/integration/organization-branding-route.test.mts
apps/backend/tests/integration/profile-image-publication.test.mts
apps/backend/tests/integration/public-location-directory.test.mts
apps/backend/tests/integration/public-organization-directory.test.mts
apps/backend/tests/integration/resource-cancellation-route.test.mts
apps/backend/tsconfig.json
apps/mobile/app/.gitkeep
apps/mobile/assets/.gitkeep
apps/mobile/src/components/.gitkeep
apps/mobile/src/constants/.gitkeep
apps/mobile/src/features/.gitkeep
apps/mobile/src/features/auth/.gitkeep
apps/mobile/src/features/campaigns/.gitkeep
apps/mobile/src/features/community/.gitkeep
apps/mobile/src/features/coordinator/.gitkeep
apps/mobile/src/features/handovers/.gitkeep
apps/mobile/src/features/incidents/.gitkeep
apps/mobile/src/features/map/.gitkeep
apps/mobile/src/features/messages/.gitkeep
apps/mobile/src/features/notifications/.gitkeep
apps/mobile/src/features/nova/.gitkeep
apps/mobile/src/features/organizations/.gitkeep
apps/mobile/src/features/profile/.gitkeep
apps/mobile/src/features/resources/.gitkeep
apps/mobile/src/features/support/.gitkeep
apps/mobile/src/hooks/.gitkeep
apps/mobile/src/services/.gitkeep
apps/mobile/src/store/.gitkeep
apps/mobile/src/theme/.gitkeep
apps/mobile/src/types/.gitkeep
apps/mobile/src/utils/.gitkeep
apps/web/index.html
apps/web/package.json
apps/web/public/.gitkeep
apps/web/src/App.tsx
apps/web/src/assets/fonts/.gitkeep
apps/web/src/assets/fonts/BeVietnamPro-Bold.ttf
apps/web/src/assets/fonts/BeVietnamPro-Medium.ttf
apps/web/src/assets/fonts/BeVietnamPro-Regular.ttf
apps/web/src/assets/fonts/BeVietnamPro-SemiBold.ttf
apps/web/src/assets/fonts/Material-Symbols-LICENSE.txt
apps/web/src/assets/fonts/material-symbols-outlined.ttf
apps/web/src/assets/fonts/OFL.txt
apps/web/src/assets/icons/.gitkeep
apps/web/src/assets/images/.gitkeep
apps/web/src/components/charts/.gitkeep
apps/web/src/components/common/.gitkeep
apps/web/src/components/common/Common.tsx
apps/web/src/components/common/index.ts
apps/web/src/components/data-display/DataTable.tsx
apps/web/src/components/data-display/Displays.tsx
apps/web/src/components/data-display/index.ts
apps/web/src/components/feedback/.gitkeep
apps/web/src/components/feedback/index.ts
apps/web/src/components/feedback/Messages.tsx
apps/web/src/components/feedback/States.tsx
apps/web/src/components/forms/.gitkeep
apps/web/src/components/forms/Fields.tsx
apps/web/src/components/forms/FileUpload.tsx
apps/web/src/components/forms/FormField.tsx
apps/web/src/components/forms/index.ts
apps/web/src/components/navigation/.gitkeep
apps/web/src/components/navigation/index.ts
apps/web/src/components/navigation/Links.tsx
apps/web/src/components/navigation/Pagination.tsx
apps/web/src/components/navigation/Tabs.tsx
apps/web/src/components/ui/.gitkeep
apps/web/src/components/ui/Button.tsx
apps/web/src/components/ui/Dropdown.tsx
apps/web/src/components/ui/Icon.tsx
apps/web/src/components/ui/index.ts
apps/web/src/components/ui/Modal.tsx
apps/web/src/components/ui/Surfaces.tsx
apps/web/src/components/ui/Tooltip.tsx
apps/web/src/constants/.gitkeep
apps/web/src/contexts/.gitkeep
apps/web/src/contexts/AuthContext.tsx
apps/web/src/features/.gitkeep
apps/web/src/features/admin/admin-account.css
apps/web/src/features/admin/AdminAccountMenu.tsx
apps/web/src/features/admin/admin-audit.css
apps/web/src/features/admin/admin-audit-model.ts
apps/web/src/features/admin/admin-comments.css
apps/web/src/features/admin/admin-dashboard.css
apps/web/src/features/admin/AdminDashboardStatistics.tsx
apps/web/src/features/admin/admin-integration.css
apps/web/src/features/admin/admin-integration.model.ts
apps/web/src/features/admin/AdminIntegrationPanels.tsx
apps/web/src/features/admin/admin-media.css
apps/web/src/features/admin/AdminNovaChat.tsx
apps/web/src/features/admin/AdminNovaProviders.tsx
apps/web/src/features/admin/AdminNovaStatistics.tsx
apps/web/src/features/admin/AdminNovaWorkspace.tsx
apps/web/src/features/admin/admin-posts.css
apps/web/src/features/admin/admin-posts-model.ts
apps/web/src/features/admin/admin-reports.css
apps/web/src/features/admin/admin-reports-model.ts
apps/web/src/features/admin/admin-roles.css
apps/web/src/features/admin/admin-users.css
apps/web/src/features/admin/admin-users-model.ts
apps/web/src/features/admin/AdminUserTools.tsx
apps/web/src/features/admin/AssignMemberRole.tsx
apps/web/src/features/admin/BatchPostMediaPreview.tsx
apps/web/src/features/admin/dashboard-model.ts
apps/web/src/features/admin/moderation-center.css
apps/web/src/features/admin/rbac-labels.ts
apps/web/src/features/admin/RolePermissions.tsx
apps/web/src/features/admin/useAdminRead.ts
apps/web/src/features/advanced/advanced-preview.css
apps/web/src/features/advanced/advanced-preview.model.ts
apps/web/src/features/advanced/AdvancedPreviewPage.tsx
apps/web/src/features/advanced/advanced-runtime.model.ts
apps/web/src/features/advanced/AdvancedRuntimePanels.tsx
apps/web/src/features/advanced/messaging-runtime.model.ts
apps/web/src/features/advanced/MessagingRuntime.tsx
apps/web/src/features/auth/auth-flow.css
apps/web/src/features/auth/auth-flow.ts
apps/web/src/features/auth/auth-form.ts
apps/web/src/features/auth/auth-state.adapter.ts
apps/web/src/features/auth/LogoutButton.tsx
apps/web/src/features/auth/mfa/admin-mfa.css
apps/web/src/features/auth/mfa/AdminMfaFlow.tsx
apps/web/src/features/auth/mfa/mfa-api.ts
apps/web/src/features/auth/mfa/MfaSetupQr.tsx
apps/web/src/features/auth/ResendVerificationForm.tsx
apps/web/src/features/auth/session-manager.ts
apps/web/src/features/community/AccountAvatar.tsx
apps/web/src/features/community/account-menu.css
apps/web/src/features/community/AccountMenu.tsx
apps/web/src/features/community/account-menu-links.ts
apps/web/src/features/community/AccountName.tsx
apps/web/src/features/community/AdminPostInspection.tsx
apps/web/src/features/community/background-read-gate.ts
apps/web/src/features/community/community-header.css
apps/web/src/features/community/community-panels.css
apps/web/src/features/community/CommunityRightSidebar.tsx
apps/web/src/features/community/CommunityUiIcon.tsx
apps/web/src/features/community/connection-state.ts
apps/web/src/features/community/discovery-state.ts
apps/web/src/features/community/FeedIcon.tsx
apps/web/src/features/community/feed-navigation.css
apps/web/src/features/community/feed-refresh.css
apps/web/src/features/community/feed-view.ts
apps/web/src/features/community/floating-nova.css
apps/web/src/features/community/FloatingNova.tsx
apps/web/src/features/community/follow-suggestions.css
apps/web/src/features/community/FollowSuggestions.tsx
apps/web/src/features/community/follow-suggestions-state.ts
apps/web/src/features/community/header-search.css
apps/web/src/features/community/HeaderSearch.tsx
apps/web/src/features/community/LivePostActions.tsx
apps/web/src/features/community/live-social.css
apps/web/src/features/community/live-social-api.ts
apps/web/src/features/community/MemberDiscovery.tsx
apps/web/src/features/community/nova-history.ts
apps/web/src/features/community/organization-sidebar-fix.css
apps/web/src/features/community/post-like-people.css
apps/web/src/features/community/PostLikePeople.tsx
apps/web/src/features/community/PostLinks.tsx
apps/web/src/features/community/post-repost-api.ts
apps/web/src/features/community/post-sharing.css
apps/web/src/features/community/PostVideo.tsx
apps/web/src/features/community/prepare-profile-image.ts
apps/web/src/features/community/profile-about.css
apps/web/src/features/community/ProfileAbout.tsx
apps/web/src/features/community/ProfileConnections.tsx
apps/web/src/features/community/ProfileContactPhone.tsx
apps/web/src/features/community/profile-crop.ts
apps/web/src/features/community/ProfileDetailEditor.tsx
apps/web/src/features/community/profile-details-api.ts
apps/web/src/features/community/profile-gallery.css
apps/web/src/features/community/profile-gallery-items.ts
apps/web/src/features/community/ProfileLink.tsx
apps/web/src/features/community/ProfileMediaGallery.tsx
apps/web/src/features/community/profile-privacy.css
apps/web/src/features/community/profile-privacy-model.ts
apps/web/src/features/community/ProfilePrivacyPanel.tsx
apps/web/src/features/community/profile-relationships.ts
apps/web/src/features/community/profile-sync.ts
apps/web/src/features/community/PublicPostImage.tsx
apps/web/src/features/community/SearchFollowAction.tsx
apps/web/src/features/community/search-follow-state.ts
apps/web/src/features/community/search-state.ts
apps/web/src/features/community/search-suggestions.ts
apps/web/src/features/community/SharedPostCard.tsx
apps/web/src/features/community/SharePostDialog.tsx
apps/web/src/features/community/social-layout.css
apps/web/src/features/community/socket-recovery.ts
apps/web/src/features/community/workspace.css
apps/web/src/features/community/workspace-api.ts
apps/web/src/features/community/WorkspaceFrame.tsx
apps/web/src/features/friends/friend-api.ts
apps/web/src/features/friends/FriendControls.tsx
apps/web/src/features/friends/FriendDirectory.tsx
apps/web/src/features/friends/friends.css
apps/web/src/features/friends/friends-navigation.ts
apps/web/src/features/friends/friends-workspace.css
apps/web/src/features/groups/create-group.css
apps/web/src/features/groups/CreateGroupForm.tsx
apps/web/src/features/groups/group.types.ts
apps/web/src/features/groups/group-admin.types.ts
apps/web/src/features/groups/group-admin-api.ts
apps/web/src/features/groups/group-admin-dashboard.css
apps/web/src/features/groups/GroupAdminDashboard.tsx
apps/web/src/features/groups/group-administration.css
apps/web/src/features/groups/GroupAdministration.tsx
apps/web/src/features/groups/GroupAdvancedSettings.tsx
apps/web/src/features/groups/group-api.ts
apps/web/src/features/groups/group-branding.css
apps/web/src/features/groups/GroupBrandingEditor.tsx
apps/web/src/features/groups/GroupBrandingImage.tsx
apps/web/src/features/groups/GroupCard.tsx
apps/web/src/features/groups/group-comment-moderation.css
apps/web/src/features/groups/GroupCommentModeration.tsx
apps/web/src/features/groups/group-composer.css
apps/web/src/features/groups/group-composer-v2.css
apps/web/src/features/groups/group-detail.types.ts
apps/web/src/features/groups/group-detail-api.ts
apps/web/src/features/groups/GroupDetailNavigation.tsx
apps/web/src/features/groups/GroupDiscovery.tsx
apps/web/src/features/groups/group-feed.css
apps/web/src/features/groups/GroupFeedIcon.tsx
apps/web/src/features/groups/GroupFeedVideo.tsx
apps/web/src/features/groups/GroupFilters.tsx
apps/web/src/features/groups/group-header.css
apps/web/src/features/groups/GroupHeader.tsx
apps/web/src/features/groups/group-interactions.css
apps/web/src/features/groups/GroupInvitationPanel.tsx
apps/web/src/features/groups/group-invitations.css
apps/web/src/features/groups/group-invitations-v2.css
apps/web/src/features/groups/GroupInviteManager.tsx
apps/web/src/features/groups/group-media-api.ts
apps/web/src/features/groups/group-member-identity.css
apps/web/src/features/groups/group-member-identity.ts
apps/web/src/features/groups/GroupMemberIdentity.tsx
apps/web/src/features/groups/group-member-management.css
apps/web/src/features/groups/GroupMemberManagement.tsx
apps/web/src/features/groups/GroupMemberRestrictions.tsx
apps/web/src/features/groups/GroupMembers.tsx
apps/web/src/features/groups/group-member-search.css
apps/web/src/features/groups/GroupMembershipActions.tsx
apps/web/src/features/groups/group-members-rules.css
apps/web/src/features/groups/group-members-v2.css
apps/web/src/features/groups/GroupMemberTools.tsx
apps/web/src/features/groups/group-moderation-history.css
apps/web/src/features/groups/GroupModerationHistory.tsx
apps/web/src/features/groups/GroupModerationMedia.tsx
apps/web/src/features/groups/GroupNewsFeed.tsx
apps/web/src/features/groups/GroupNotificationPreference.tsx
apps/web/src/features/groups/GroupPostCard.tsx
apps/web/src/features/groups/GroupPostComments.tsx
apps/web/src/features/groups/GroupPostComposer.tsx
apps/web/src/features/groups/group-post-controls.css
apps/web/src/features/groups/GroupPostInteractions.tsx
apps/web/src/features/groups/GroupPostMedia.tsx
apps/web/src/features/groups/group-post-menu.css
apps/web/src/features/groups/GroupPostMenu.tsx
apps/web/src/features/groups/group-post-moderation.css
apps/web/src/features/groups/GroupPostModeration.tsx
apps/web/src/features/groups/group-reports.css
apps/web/src/features/groups/GroupReports.tsx
apps/web/src/features/groups/group-role-management.css
apps/web/src/features/groups/GroupRoleManagement.tsx
apps/web/src/features/groups/group-role-permissions.css
apps/web/src/features/groups/GroupRolePermissions.tsx
apps/web/src/features/groups/GroupRules.tsx
apps/web/src/features/groups/group-rules-management.css
apps/web/src/features/groups/GroupRulesManagement.tsx
apps/web/src/features/groups/groups.css
apps/web/src/features/groups/group-settings.css
apps/web/src/features/groups/GroupSettings.tsx
apps/web/src/features/groups/GroupWorkspaceRails.tsx
apps/web/src/features/groups/my-groups.css
apps/web/src/features/groups/MyGroups.tsx
apps/web/src/features/messenger/aid-completion.css
apps/web/src/features/messenger/aid-completion-api.ts
apps/web/src/features/messenger/ConversationPreferences.tsx
apps/web/src/features/messenger/ConversationSearch.tsx
apps/web/src/features/messenger/floating-chat.css
apps/web/src/features/messenger/FloatingChat.tsx
apps/web/src/features/messenger/floating-chat-store.ts
apps/web/src/features/messenger/ForwardPicker.tsx
apps/web/src/features/messenger/group-chat.css
apps/web/src/features/messenger/group-chat-api.ts
apps/web/src/features/messenger/GroupChatWorkspace.tsx
apps/web/src/features/messenger/inbox-preferences.css
apps/web/src/features/messenger/message-api.ts
apps/web/src/features/messenger/message-order.ts
apps/web/src/features/messenger/MessageThread.tsx
apps/web/src/features/messenger/messenger-aid-agreement.css
apps/web/src/features/messenger/MessengerAidCompletion.tsx
apps/web/src/features/messenger/messenger-aid-context.css
apps/web/src/features/messenger/MessengerAidContext.tsx
apps/web/src/features/messenger/MessengerAidHistory.tsx
apps/web/src/features/messenger/messenger-api.ts
apps/web/src/features/messenger/messenger-attachment.css
apps/web/src/features/messenger/MessengerAttachment.tsx
apps/web/src/features/messenger/messenger-layout.css
apps/web/src/features/messenger/messenger-requests.css
apps/web/src/features/messenger/MessengerRequests.tsx
apps/web/src/features/messenger/messenger-safety.css
apps/web/src/features/messenger/MessengerSafety.tsx
apps/web/src/features/messenger/messenger-ui-fix.css
apps/web/src/features/messenger/preferences-api.ts
apps/web/src/features/messenger/reading-api.ts
apps/web/src/features/messenger/request-api.ts
apps/web/src/features/messenger/safety-api.ts
apps/web/src/features/messenger/StartChatButton.tsx
apps/web/src/features/messenger/useMessengerRealtime.ts
apps/web/src/features/messenger/useReadReceipt.ts
apps/web/src/features/notifications/NotificationPanel.tsx
apps/web/src/features/notifications/notification-presentation.ts
apps/web/src/features/notifications/notifications.css
apps/web/src/features/notifications/notification-socket.ts
apps/web/src/features/organizations/admin-evidence-inspection.api.ts
apps/web/src/features/organizations/admin-organization-review.api.ts
apps/web/src/features/organizations/admin-review-decision.api.ts
apps/web/src/features/organizations/campaign-contribution.ts
apps/web/src/features/organizations/campaign-draft.api.ts
apps/web/src/features/organizations/campaign-evidence-test.api.ts
apps/web/src/features/organizations/campaign-management-view.ts
apps/web/src/features/organizations/campaign-progress.api.ts
apps/web/src/features/organizations/campaign-registration.api.ts
apps/web/src/features/organizations/campaign-sync.ts
apps/web/src/features/organizations/management-actions.api.ts
apps/web/src/features/organizations/organization-api.ts
apps/web/src/features/organizations/organization-api.types.ts
apps/web/src/features/organizations/organization-branding-capability.ts
apps/web/src/features/organizations/organization-dashboard-view.ts
apps/web/src/features/organizations/organization-draft.api.ts
apps/web/src/features/organizations/organization-evidence.api.ts
apps/web/src/features/organizations/organization-membership.api.ts
apps/web/src/features/organizations/organization-navigation.css
apps/web/src/features/organizations/organization-navigation.ts
apps/web/src/features/organizations/OrganizationNavigation.tsx
apps/web/src/features/organizations/organization-profile-view.ts
apps/web/src/features/organizations/organization-resource.api.ts
apps/web/src/features/organizations/OrganizationRoutePages.tsx
apps/web/src/features/organizations/organization-verification-read.api.ts
apps/web/src/features/organizations/organization-verification-submit.api.ts
apps/web/src/features/organizations/production-organization.api.ts
apps/web/src/hooks/.gitkeep
apps/web/src/hooks/useAuth.ts
apps/web/src/layouts/.gitkeep
apps/web/src/layouts/admin-center.css
apps/web/src/layouts/AdminCenterLayout.tsx
apps/web/src/layouts/AdminLayout.tsx
apps/web/src/layouts/AuthLayout.tsx
apps/web/src/layouts/auth-live.css
apps/web/src/layouts/CommunityLayout.tsx
apps/web/src/layouts/layout.css
apps/web/src/layouts/OrganizationLayout.tsx
apps/web/src/layouts/WorkspaceShell.tsx
apps/web/src/main.tsx
apps/web/src/pages/admin/.gitkeep
apps/web/src/pages/admin/AdminAccountsWorkspace.tsx
apps/web/src/pages/admin/AdminAidManagement.tsx
apps/web/src/pages/admin/AdminAidMedia.tsx
apps/web/src/pages/admin/AdminAidMonitor.tsx
apps/web/src/pages/admin/AdminAidReports.tsx
apps/web/src/pages/admin/AdminCampaignEvidenceInspection.tsx
apps/web/src/pages/admin/AdminCatalogManagement.tsx
apps/web/src/pages/admin/AdminCommentDirectory.tsx
apps/web/src/pages/admin/admin-evidence-inspection.css
apps/web/src/pages/admin/AdminEvidenceInspection.tsx
apps/web/src/pages/admin/AdminGroupManagement.tsx
apps/web/src/pages/admin/AdminIntegrationPage.tsx
apps/web/src/pages/admin/AdminLocationActions.tsx
apps/web/src/pages/admin/admin-location-reviews.css
apps/web/src/pages/admin/AdminLocationReviews.tsx
apps/web/src/pages/admin/AdminLocationVerification.tsx
apps/web/src/pages/admin/AdminManagementRoute.tsx
apps/web/src/pages/admin/AdminMedia.tsx
apps/web/src/pages/admin/admin-messenger-reports.css
apps/web/src/pages/admin/AdminMessengerReports.tsx
apps/web/src/pages/admin/AdminOrganizationManagement.tsx
apps/web/src/pages/admin/admin-organization-review.css
apps/web/src/pages/admin/AdminOrganizationReviewPage.tsx
apps/web/src/pages/admin/AdminOverview.tsx
apps/web/src/pages/admin/AdminQueue.tsx
apps/web/src/pages/admin/AdminReportDirectory.tsx
apps/web/src/pages/admin/admin-review-decision.css
apps/web/src/pages/admin/AdminReviewDecisionForm.tsx
apps/web/src/pages/admin/AdminRoles.tsx
apps/web/src/pages/admin/AdminUserDirectory.tsx
apps/web/src/pages/admin/analytics/.gitkeep
apps/web/src/pages/admin/appeals/.gitkeep
apps/web/src/pages/admin/audit/.gitkeep
apps/web/src/pages/admin/CommunityModerationWorkspace.tsx
apps/web/src/pages/admin/dashboard/.gitkeep
apps/web/src/pages/admin/moderation/.gitkeep
apps/web/src/pages/admin/organizations/.gitkeep
apps/web/src/pages/admin/OwnAudit.tsx
apps/web/src/pages/admin/users/.gitkeep
apps/web/src/pages/admin/verifications/.gitkeep
apps/web/src/pages/auth/.gitkeep
apps/web/src/pages/auth/AdminMfaPage.tsx
apps/web/src/pages/auth/forgot-password-otp.css
apps/web/src/pages/auth/ForgotPasswordPage.tsx
apps/web/src/pages/auth/LoginPage.tsx
apps/web/src/pages/auth/RegisterPage.tsx
apps/web/src/pages/auth/ResetPasswordPage.tsx
apps/web/src/pages/auth/VerifyEmailPage.tsx
apps/web/src/pages/campaigns/.gitkeep
apps/web/src/pages/community/.gitkeep
apps/web/src/pages/community/ActivityReceiptProgress.tsx
apps/web/src/pages/community/AidAreaMap.tsx
apps/web/src/pages/community/aid-composer-v6.css
apps/web/src/pages/community/AidContactButton.tsx
apps/web/src/pages/community/aid-editor-v2.css
apps/web/src/pages/community/aid-feed-v7.css
apps/web/src/pages/community/aid-feed-v8.css
apps/web/src/pages/community/aid-management-simple.css
apps/web/src/pages/community/aid-messenger-v2.css
apps/web/src/pages/community/aid-owner-v2.css
apps/web/src/pages/community/aid-proposal-v2.css
apps/web/src/pages/community/aid-registration-v2.css
apps/web/src/pages/community/AidSocialActions.tsx
apps/web/src/pages/community/aid-social-feed.css
apps/web/src/pages/community/CommunityFeedWorkspace.tsx
apps/web/src/pages/community/community-map-v2.css
apps/web/src/pages/community/community-map-v3.css
apps/web/src/pages/community/community-map-v4.css
apps/web/src/pages/community/community-map-v5.1.css
apps/web/src/pages/community/community-map-v5.css
apps/web/src/pages/community/CommunityPostDetailWorkspace.tsx
apps/web/src/pages/community/CommunityReadPage.tsx
apps/web/src/pages/community/community-search.css
apps/web/src/pages/community/CommunitySearchWorkspace.tsx
apps/web/src/pages/community/connection-management.css
apps/web/src/pages/community/ConnectionManagement.tsx
apps/web/src/pages/community/FriendsPage.tsx
apps/web/src/pages/community/HandoverWorkspace.tsx
apps/web/src/pages/community/InteractiveAidMap.tsx
apps/web/src/pages/community/location-directory.css
apps/web/src/pages/community/LocationDirectory.tsx
apps/web/src/pages/community/MemberProfile.tsx
apps/web/src/pages/community/mutual-aid.css
apps/web/src/pages/community/MutualAidAttachments.tsx
apps/web/src/pages/community/MutualAidFormFields.tsx
apps/web/src/pages/community/mutual-aid-v2.css
apps/web/src/pages/community/MutualAidWorkspace.tsx
apps/web/src/pages/community/my-activities-dashboard.css
apps/web/src/pages/community/my-activities-list.css
apps/web/src/pages/community/my-activities-progress.css
apps/web/src/pages/community/my-activities-v3.css
apps/web/src/pages/community/my-activities-v4.css
apps/web/src/pages/community/my-activities-v5.css
apps/web/src/pages/community/my-activities-v6.css
apps/web/src/pages/community/nova-chat.css
apps/web/src/pages/community/NovaChatWorkspace.tsx
apps/web/src/pages/community/nova-redesign.css
apps/web/src/pages/community/personal-profile.css
apps/web/src/pages/community/PersonalProfile.tsx
apps/web/src/pages/community/public-aid-media.css
apps/web/src/pages/community/PublicAidMedia.tsx
apps/web/src/pages/community/VolunteerCenter.tsx
apps/web/src/pages/community/VolunteerCoordinator.tsx
apps/web/src/pages/community/volunteer-detail.css
apps/web/src/pages/coordinator/.gitkeep
apps/web/src/pages/dev/components/avatar.png
apps/web/src/pages/dev/components/CollectionExamples.tsx
apps/web/src/pages/dev/components/ComponentShowcase.tsx
apps/web/src/pages/dev/components/Examples.tsx
apps/web/src/pages/dev/components/FeedbackExamples.tsx
apps/web/src/pages/dev/components/FormExamples.tsx
apps/web/src/pages/dev/components/UiExamples.tsx
apps/web/src/pages/dev/design-system.css
apps/web/src/pages/dev/DesignSystemPreview.tsx
apps/web/src/pages/dev/DevNavigation.tsx
apps/web/src/pages/dev/layoutExamples.ts
apps/web/src/pages/dev/layout-showcase.css
apps/web/src/pages/dev/LayoutShowcase.tsx
apps/web/src/pages/errors/.gitkeep
apps/web/src/pages/errors/ForbiddenPage.tsx
apps/web/src/pages/errors/NotFoundPage.tsx
apps/web/src/pages/groups/group-detail.css
apps/web/src/pages/groups/GroupDetailPage.tsx
apps/web/src/pages/groups/group-list.css
apps/web/src/pages/groups/GroupListPage.tsx
apps/web/src/pages/groups/group-responsive.css
apps/web/src/pages/groups/group-workspace-v2.css
apps/web/src/pages/history/.gitkeep
apps/web/src/pages/home/home-page.css
apps/web/src/pages/home/HomePage.tsx
apps/web/src/pages/incidents/.gitkeep
apps/web/src/pages/map/.gitkeep
apps/web/src/pages/messages/.gitkeep
apps/web/src/pages/messages/MessengerPage.tsx
apps/web/src/pages/notifications/.gitkeep
apps/web/src/pages/notifications/NotificationCenter.tsx
apps/web/src/pages/organization-admin/.gitkeep
apps/web/src/pages/organizations/.gitkeep
apps/web/src/pages/organizations/campaign-activity.css
apps/web/src/pages/organizations/CampaignActivityDrafts.tsx
apps/web/src/pages/organizations/campaign-card-actions.css
apps/web/src/pages/organizations/CampaignCardActions.tsx
apps/web/src/pages/organizations/CampaignContentForm.tsx
apps/web/src/pages/organizations/CampaignCoverImage.tsx
apps/web/src/pages/organizations/campaign-create-v2.css
apps/web/src/pages/organizations/campaign-demo-donation.css
apps/web/src/pages/organizations/CampaignDemoDonation.tsx
apps/web/src/pages/organizations/CampaignDraftForm.tsx
apps/web/src/pages/organizations/campaign-evidence-test.css
apps/web/src/pages/organizations/campaign-gallery.css
apps/web/src/pages/organizations/CampaignGallery.tsx
apps/web/src/pages/organizations/campaign-gallery-manager.css
apps/web/src/pages/organizations/CampaignGalleryManager.tsx
apps/web/src/pages/organizations/campaign-management.css
apps/web/src/pages/organizations/CampaignManagementCard.tsx
apps/web/src/pages/organizations/CampaignManagementPage.tsx
apps/web/src/pages/organizations/campaign-management-v2.css
apps/web/src/pages/organizations/campaign-media-display.css
apps/web/src/pages/organizations/campaign-media-editor.css
apps/web/src/pages/organizations/CampaignMediaEditor.tsx
apps/web/src/pages/organizations/campaign-progress.css
apps/web/src/pages/organizations/CampaignProgressPage.tsx
apps/web/src/pages/organizations/campaign-public-view.css
apps/web/src/pages/organizations/CampaignPublicView.tsx
apps/web/src/pages/organizations/CampaignPublishedActivity.tsx
apps/web/src/pages/organizations/campaign-registration.css
apps/web/src/pages/organizations/CampaignRegistrationPage.tsx
apps/web/src/pages/organizations/CampaignScheduleField.tsx
apps/web/src/pages/organizations/campaign-test-preview.css
apps/web/src/pages/organizations/CampaignTestPreview.tsx
apps/web/src/pages/organizations/CampaignVerificationSubmit.tsx
apps/web/src/pages/organizations/CampaignVolunteerDemo.tsx
apps/web/src/pages/organizations/CampaignVolunteerManagement.tsx
apps/web/src/pages/organizations/CampaignVolunteerParticipants.tsx
apps/web/src/pages/organizations/FollowedOrganizations.tsx
apps/web/src/pages/organizations/ManagementAction.tsx
apps/web/src/pages/organizations/management-actions.css
apps/web/src/pages/organizations/organization-action-menu.css
apps/web/src/pages/organizations/OrganizationActionMenu.tsx
apps/web/src/pages/organizations/organization-branding.css
apps/web/src/pages/organizations/OrganizationBranding.tsx
apps/web/src/pages/organizations/organization-card-actions.css
apps/web/src/pages/organizations/OrganizationCardActions.tsx
apps/web/src/pages/organizations/organization-center.css
apps/web/src/pages/organizations/OrganizationCenterPage.tsx
apps/web/src/pages/organizations/organization-dashboard.css
apps/web/src/pages/organizations/OrganizationDashboardPage.tsx
apps/web/src/pages/organizations/organization-draft.css
apps/web/src/pages/organizations/OrganizationDraftForm.tsx
apps/web/src/pages/organizations/OrganizationEvidenceForm.tsx
apps/web/src/pages/organizations/OrganizationFollow.tsx
apps/web/src/pages/organizations/organization-management-center.css
apps/web/src/pages/organizations/OrganizationManagementCenter.tsx
apps/web/src/pages/organizations/organization-membership.css
apps/web/src/pages/organizations/OrganizationMembershipPage.tsx
apps/web/src/pages/organizations/organization-members-v2.css
apps/web/src/pages/organizations/OrganizationOwnerTools.tsx
apps/web/src/pages/organizations/organization-public-v2.css
apps/web/src/pages/organizations/OrganizationQuickCreate.tsx
apps/web/src/pages/organizations/OrganizationRemoval.tsx
apps/web/src/pages/organizations/organization-resources.css
apps/web/src/pages/organizations/OrganizationResourcesPage.tsx
apps/web/src/pages/organizations/OrganizationVerificationForm.tsx
apps/web/src/pages/organizations/organization-verification-submit.css
apps/web/src/pages/organizations/PublicOrganizationPage.tsx
apps/web/src/pages/profile/.gitkeep
apps/web/src/pages/registrations/.gitkeep
apps/web/src/pages/resources/.gitkeep
apps/web/src/pages/RoutePlaceholder.tsx
apps/web/src/pages/search/.gitkeep
apps/web/src/pages/settings/.gitkeep
apps/web/src/pages/settings/AccountSettingsPage.tsx
apps/web/src/pages/settings/SessionManagementPage.tsx
apps/web/src/pages/sponsors/.gitkeep
apps/web/src/pages/support/.gitkeep
apps/web/src/pages/volunteers/.gitkeep
apps/web/src/routes/.gitkeep
apps/web/src/routes/access-policy.ts
apps/web/src/routes/admin-navigation.ts
apps/web/src/routes/AppRouter.tsx
apps/web/src/routes/auth-state.ts
apps/web/src/routes/match-route.ts
apps/web/src/routes/navigation.ts
apps/web/src/routes/paths.ts
apps/web/src/routes/ProtectedRoute.tsx
apps/web/src/routes/return-target.ts
apps/web/src/routes/RoleGuard.tsx
apps/web/src/routes/route-config.ts
apps/web/src/routes/RouteErrorBoundary.tsx
apps/web/src/routes/use-location.ts
apps/web/src/services/.gitkeep
apps/web/src/services/api-error.ts
apps/web/src/services/auth.api.ts
apps/web/src/services/auth-response.validator.ts
apps/web/src/services/password-reset-otp.api.ts
apps/web/src/shared/site-dialog.css
apps/web/src/shared/site-dialog.ts
apps/web/src/store/.gitkeep
apps/web/src/styles/fonts.css
apps/web/src/styles/index.css
apps/web/src/styles/shared-components.css
apps/web/src/styles/tokens.css
apps/web/src/types/.gitkeep
apps/web/src/utils/.gitkeep
apps/web/tests/auth-form.test.mts
apps/web/tests/campaign-draft-window.test.mts
apps/web/tests/nova-history.test.mts
apps/web/tests/organization-draft-description.test.mts
apps/web/tests/profile-crop.test.mts
apps/web/tests/return-target.test.mts
apps/web/tests/socket-recovery.test.mts
apps/web/tsconfig.json
apps/web/vite.config.ts
docs/PRODUCTION-STATUS.md
docs/reports/COMMUNITY-CONNECT-V1.2-MASTER-DEVELOPMENT-PLAN.md
docs/reports/PRODUCTION-AUDIT-REPORT.md
docs/reports/PRODUCTION-DEFECT-REPORT.md
docs/reports/PRODUCTION-DEPLOYMENT-REPORT.md
docs/reports/PRODUCTION-FINAL-ACCEPTANCE.md
docs/reports/PRODUCTION-FIX-REPORT.md
docs/reports/PRODUCTION-TEST-REPORT.md
docs/reports/v2/SOURCE-AUDIT.md
docs/reports/WEB-ACCEPTANCE-CHECKLIST.md
manifest.json
package.json
package-lock.json
packages/api-contracts/index.d.ts
packages/api-contracts/package.json
packages/api-contracts/profile-details.d.ts
packages/api-contracts/src/auth/.gitkeep
packages/api-contracts/src/community/.gitkeep
packages/api-contracts/src/handovers/.gitkeep
packages/api-contracts/src/incidents/.gitkeep
packages/api-contracts/src/messages/.gitkeep
packages/api-contracts/src/notifications/.gitkeep
packages/api-contracts/src/nova/.gitkeep
packages/api-contracts/src/organizations/.gitkeep
packages/api-contracts/src/resources/.gitkeep
packages/api-contracts/src/roles/.gitkeep
packages/api-contracts/src/support/.gitkeep
packages/api-contracts/src/users/.gitkeep
packages/shared-types/package.json
packages/shared-types/src/auth/.gitkeep
packages/shared-types/src/community/.gitkeep
packages/shared-types/src/handovers/.gitkeep
packages/shared-types/src/incidents/.gitkeep
packages/shared-types/src/messages/.gitkeep
packages/shared-types/src/notifications/.gitkeep
packages/shared-types/src/nova/.gitkeep
packages/shared-types/src/organizations/.gitkeep
packages/shared-types/src/resources/.gitkeep
packages/shared-types/src/roles/.gitkeep
packages/shared-types/src/support/.gitkeep
packages/shared-types/src/users/.gitkeep
packages/shared-utils/package.json
packages/shared-utils/src/.gitkeep
tsconfig.base.json
vercel.json
~~~

## Scan statistics
- Files scanned: 1221
- Lines inspected: 194717
- Read/skip warnings: 0

## Package and workspace evidence
### apps/backend/package.json
- scripts: build, db:check, db:generate, db:pull, db:pull:preview, db:validate, dev, prebuild, predb:check, predev, pretypecheck, start, typecheck
- dependencies: @aws-sdk/client-s3, @community-connect/api-contracts, @prisma/adapter-mariadb, @prisma/client, argon2, cookie-parser, cors, express, express-rate-limit, jsonwebtoken, nodemailer, sharp, socket.io, zod
- devDependencies: @types/cookie-parser, @types/cors, @types/express, @types/jsonwebtoken, @types/node, @types/nodemailer, prisma, tsx

### apps/web/package.json
- scripts: build, dev, preview, typecheck
- dependencies: @community-connect/api-contracts, qrcode, react, react-dom, react-markdown, socket.io-client
- devDependencies: @tailwindcss/vite, @types/node, @types/qrcode, @types/react, @types/react-dom, @vitejs/plugin-react, tailwindcss, vite

### package.json
- scripts: build, db:check, db:generate, db:pull, db:pull:preview, db:validate, dev, dev:backend, dev:web, preview:web, start:backend, test, test:qa:local, typecheck
- devDependencies: concurrently, typescript

### packages/api-contracts/package.json

### packages/shared-types/package.json

### packages/shared-utils/package.json

## Router and UI foundation evidence
- SHARED_UI | apps/backend/.password-reset-cleanup.mts | lines: 3, 8
- LAYOUT | apps/backend/src/app.ts | lines: 15, 16, 44, 50, 64
- LAYOUT | apps/backend/src/config/cors.ts | lines: 29, 84, 87, 99, 102
- SHARED_UI | apps/backend/src/config/database.ts | lines: 9
- LAYOUT | apps/backend/src/config/trusted-proxy.ts | lines: 26
- LAYOUT | apps/backend/src/integrations/email/email.service.ts | lines: 94, 170
- SHARED_UI | apps/backend/src/integrations/email/email.service.ts | lines: 138, 144, 153, 154, 155, 188
- LAYOUT | apps/backend/src/middlewares/authentication.middleware.ts | lines: 37, 56, 57, 62, 65, 66, 67, 68, 72, 77, 78
- LAYOUT | apps/backend/src/middlewares/authorization.middleware.ts | lines: 285
- LAYOUT | apps/backend/src/middlewares/community-error-handler.ts | lines: 63, 76, 85
- SHARED_UI | apps/backend/src/middlewares/community-error-handler.ts | lines: 35
- LAYOUT | apps/backend/src/middlewares/community-http.middleware.ts | lines: 28, 34, 35
- LAYOUT | apps/backend/src/middlewares/community-rate-limit.middleware.ts | lines: 55, 67, 68
- SHARED_UI | apps/backend/src/middlewares/community-rate-limit.middleware.ts | lines: 99
- LAYOUT | apps/backend/src/middlewares/error-handler.ts | lines: 47, 58, 72
- LAYOUT | apps/backend/src/middlewares/rate-limit.middleware.ts | lines: 7, 8, 15, 16
- LAYOUT | apps/backend/src/middlewares/security-headers.ts | lines: 6, 9, 20, 30, 40, 50, 60, 73, 94
- LAYOUT | apps/backend/src/modules/admin-dashboard/admin-dashboard.routes.ts | lines: 20, 36, 42
- SHARED_UI | apps/backend/src/modules/admin-dashboard/admin-dashboard.service.ts | lines: 43, 47, 51, 58, 113, 119
- SHARED_UI | apps/backend/src/modules/administration/administration.policy.ts | lines: 5
- SHARED_UI | apps/backend/src/modules/administration/administration-analytics.core.ts | lines: 31, 35
- LAYOUT | apps/backend/src/modules/administration/administration-analytics.routes.ts | lines: 8
- SHARED_UI | apps/backend/src/modules/administration/administration-analytics.service.ts | lines: 7, 39, 40, 42, 63, 66
- SHARED_UI | apps/backend/src/modules/administration/administration-audit.dto.ts | lines: 38
- SHARED_UI | apps/backend/src/modules/administration/administration-operations.core.ts | lines: 15
- LAYOUT | apps/backend/src/modules/administration/administration-operations.routes.ts | lines: 8, 11
- SHARED_UI | apps/backend/src/modules/administration/administration-operations.service.ts | lines: 11, 12, 16
- LAYOUT | apps/backend/src/modules/administration/administration-verification.routes.ts | lines: 8
- SHARED_UI | apps/backend/src/modules/administration/administration-verification.service.ts | lines: 22
- SHARED_UI | apps/backend/src/modules/admin-users/admin-account-action.service.ts | lines: 44, 56, 63, 85, 87, 88, 89, 94, 96, 193, 226, 309
- SHARED_UI | apps/backend/src/modules/admin-users/admin-role-revocation.core.ts | lines: 16, 17, 21, 22, 23, 49, 56, 63, 64, 67, 71
- LAYOUT | apps/backend/src/modules/admin-users/admin-role-revocation.routes.ts | lines: 9, 13
- SHARED_UI | apps/backend/src/modules/admin-users/admin-role-revocation.service.ts | lines: 47, 49, 50, 79, 84, 85
- SHARED_UI | apps/backend/src/modules/admin-users/admin-user-invite.service.ts | lines: 53, 58, 80, 81, 83, 84, 89, 102
- LAYOUT | apps/backend/src/modules/admin-users/admin-users.routes.ts | lines: 11, 16, 19
- SHARED_UI | apps/backend/src/modules/admin-users/admin-users.service.ts | lines: 33, 34, 52, 60, 61, 68, 70, 71, 125, 127, 128
- SHARED_UI | apps/backend/src/modules/advanced/advanced.constants.ts | lines: 23
- SHARED_UI | apps/backend/src/modules/advanced/advanced.dto.ts | lines: 2, 44
- SHARED_UI | apps/backend/src/modules/advanced/advanced.validator.ts | lines: 3, 58, 59, 60, 61, 62, 63
- SHARED_UI | apps/backend/src/modules/advanced/advanced-access.policy.ts | lines: 3
- SHARED_UI | apps/backend/src/modules/advanced/advanced-validation.rules.ts | lines: 1, 2, 8
- SHARED_UI | apps/backend/src/modules/audit/own-moderation-audit.service.ts | lines: 6, 23, 25, 38
- SHARED_UI | apps/backend/src/modules/audit/rbac-audit.service.ts | lines: 27, 30, 43, 46, 69, 74, 83, 87, 90, 93, 97, 110
- SHARED_UI | apps/backend/src/modules/auth/auth.repository.ts | lines: 53, 92, 113, 214, 238, 254, 354, 391, 410, 426, 458, 526
- LAYOUT | apps/backend/src/modules/auth/auth.routes.ts | lines: 123, 125, 150, 533, 540
- SHARED_UI | apps/backend/src/modules/auth/auth.service.ts | lines: 14, 15, 16, 68, 71, 73, 150, 153, 155, 189, 192, 194
- SHARED_UI | apps/backend/src/modules/auth/auth.validator.ts | lines: 55, 56, 58, 80, 81, 83, 96, 97, 99, 146, 149, 150
- SHARED_UI | apps/backend/src/modules/auth/login.repository.ts | lines: 53, 67, 85, 90, 97, 99, 116, 123, 126, 133
- SHARED_UI | apps/backend/src/modules/auth/login.service.ts | lines: 20, 67, 70, 71, 218, 246, 457, 464, 468
- SHARED_UI | apps/backend/src/modules/auth/mfa/admin-provision.controller.ts | lines: 24, 28, 34, 36, 37, 46, 60, 67, 68, 74, 75
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa.repository.ts | lines: 29, 31, 32, 36, 37, 40, 48, 99, 109, 122, 138, 174
- LAYOUT | apps/backend/src/modules/auth/mfa/mfa.routes.ts | lines: 31, 47, 80, 81, 82, 84, 110
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa.routes.ts | lines: 89
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-bootstrap.service.ts | lines: 17, 23, 25
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-enrollment.service.ts | lines: 114, 115, 116, 120, 134, 135, 136, 140
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-login.service.ts | lines: 20, 21, 22, 30
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-login.validator.ts | lines: 21, 22, 24, 27
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-recovery.service.ts | lines: 12, 13, 14, 37, 38, 44, 48
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-recovery.validator.ts | lines: 15, 16, 18, 22
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-session.service.ts | lines: 14, 16, 25
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-session-assurance.ts | lines: 26
- SHARED_UI | apps/backend/src/modules/auth/mfa/mfa-totp.service.ts | lines: 26
- LAYOUT | apps/backend/src/modules/auth/password-reset.controller.ts | lines: 16, 28
- SHARED_UI | apps/backend/src/modules/auth/password-reset.repository.ts | lines: 18, 21, 23, 29, 35, 42, 50, 58, 64, 65, 74, 80
- SHARED_UI | apps/backend/src/modules/auth/password-reset.service.ts | lines: 76, 77, 102, 103, 118, 119
- SHARED_UI | apps/backend/src/modules/auth/password-reset.validator.ts | lines: 14, 15, 18, 19, 27, 28
- LAYOUT | apps/backend/src/modules/auth/session.controller.ts | lines: 74, 79, 110, 178, 244, 289
- SHARED_UI | apps/backend/src/modules/auth/session.repository.ts | lines: 108, 134, 136, 139, 141, 229, 230, 237, 238, 246, 316, 335
- SHARED_UI | apps/backend/src/modules/auth/session.service.ts | lines: 87, 90, 95, 156, 164, 326, 332, 338
- LAYOUT | apps/backend/src/modules/auth/session-http.middleware.ts | lines: 31, 41, 44, 154, 155, 158, 162, 164, 165, 181, 276, 281
- SHARED_UI | apps/backend/src/modules/auth/session-logout.repository.ts | lines: 10
- LAYOUT | apps/backend/src/modules/auth/session-management.controller.ts | lines: 21, 36, 53
- SHARED_UI | apps/backend/src/modules/auth/session-management.repository.ts | lines: 60, 138, 183
- SHARED_UI | apps/backend/src/modules/auth/session-management.service.ts | lines: 35, 37, 46, 48
- SHARED_UI | apps/backend/src/modules/auth/session-management.validator.ts | lines: 96, 99, 107, 110
- SHARED_UI | apps/backend/src/modules/auth/token.service.ts | lines: 96, 97, 100, 102, 104, 107, 116, 117, 120, 122, 125, 134
- SHARED_UI | apps/backend/src/modules/blocks/block.repository.ts | lines: 17, 31, 46, 81, 105
- SHARED_UI | apps/backend/src/modules/blocks/block.service.ts | lines: 10, 11, 16, 17, 24, 25
- SHARED_UI | apps/backend/src/modules/campaigns/campaign.repository.ts | lines: 9, 12, 21, 22, 37
- LAYOUT | apps/backend/src/modules/campaigns/campaign.routes.ts | lines: 88, 364, 392, 456, 545, 559, 622
- SHARED_UI | apps/backend/src/modules/campaigns/campaign.service.ts | lines: 21, 27, 31, 59, 60, 63, 96, 97, 100
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-activity-draft.service.ts | lines: 98, 122, 127, 140, 144, 167, 219, 223, 245, 295, 299, 320
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-category.service.ts | lines: 8, 9, 11
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-content.service.ts | lines: 63, 69, 87, 120
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-contribution.policy.ts | lines: 46, 50, 51, 53, 86, 89, 93, 95, 107, 111, 113
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-contribution.repository.ts | lines: 37, 112, 130, 151, 155, 167, 177, 211, 235
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-delete.service.ts | lines: 34, 38, 61, 92, 94, 99, 104, 109, 114, 138
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-evidence-test.service.ts | lines: 22, 26, 37, 47, 48, 65, 66, 76, 77, 85, 86, 91
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-gallery.service.ts | lines: 67, 84, 116, 134, 154, 159
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-lifecycle.service.ts | lines: 19, 20, 35, 36, 37, 38
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-media.repository.ts | lines: 94, 109, 144, 169, 179, 333
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-media.service.ts | lines: 89, 91, 99, 101, 190, 421, 475, 481
- LAYOUT | apps/backend/src/modules/campaigns/campaign-progress.routes.ts | lines: 15
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-progress-statistics.service.ts | lines: 16, 18
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-publication.service.ts | lines: 36, 39, 64, 99, 104, 144, 145, 148, 151, 154, 209, 212
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-registration.repository.ts | lines: 12, 14, 17, 21, 30, 31, 48
- LAYOUT | apps/backend/src/modules/campaigns/campaign-registration.routes.ts | lines: 16
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-registration.service.ts | lines: 18, 19, 83, 84, 96, 97
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-registration-review.repository.ts | lines: 9, 12, 42
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-registration-review.service.ts | lines: 26, 27, 43, 44
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-report.repository.ts | lines: 11, 14, 22
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-report.service.ts | lines: 26, 27, 43, 44
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-update.repository.ts | lines: 11, 14, 22
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-update.service.ts | lines: 26, 27, 43, 44
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-verification.repository.ts | lines: 5, 7, 11, 24, 27, 29, 30, 31
- SHARED_UI | apps/backend/src/modules/campaigns/campaign-verification.service.ts | lines: 14, 15, 29, 30, 33, 38, 39, 43, 56, 57
- SHARED_UI | apps/backend/src/modules/campaigns/organization-resource.dto.ts | lines: 4
- SHARED_UI | apps/backend/src/modules/campaigns/organization-resource.repository.ts | lines: 12, 14, 16, 25, 28
- LAYOUT | apps/backend/src/modules/campaigns/organization-resource.routes.ts | lines: 13
- SHARED_UI | apps/backend/src/modules/campaigns/organization-resource.service.ts | lines: 11, 12
- SHARED_UI | apps/backend/src/modules/campaigns/organization-resource-statistics.service.ts | lines: 12
- SHARED_UI | apps/backend/src/modules/comments/comment.repository.ts | lines: 9, 13, 24, 25, 28, 32, 58, 65, 67, 76, 84, 96
- SHARED_UI | apps/backend/src/modules/comments/comment.types.ts | lines: 5, 10
- SHARED_UI | apps/backend/src/modules/comments/comment.validator.ts | lines: 10, 19, 20, 27, 28, 31, 32, 40, 41, 44, 45, 48
- LAYOUT | apps/backend/src/modules/comments/comment-create.controller.ts | lines: 10
- SHARED_UI | apps/backend/src/modules/comments/comment-create.service.ts | lines: 18, 22
- LAYOUT | apps/backend/src/modules/comments/comment-delete.controller.ts | lines: 11
- LAYOUT | apps/backend/src/modules/comments/comment-list.controller.ts | lines: 10, 22
- SHARED_UI | apps/backend/src/modules/comments/comment-list.service.ts | lines: 33, 34, 36, 37, 41, 42
- SHARED_UI | apps/backend/src/modules/comments/comment-list-query.ts | lines: 3, 9
- SHARED_UI | apps/backend/src/modules/comments/comment-management.service.ts | lines: 6, 16, 17, 23, 25, 31, 32, 36, 37, 40, 42
- LAYOUT | apps/backend/src/modules/comments/comment-reply.controller.ts | lines: 10
- SHARED_UI | apps/backend/src/modules/comments/comment-reply.service.ts | lines: 19, 24
- LAYOUT | apps/backend/src/modules/comments/comment-update.controller.ts | lines: 10
- SHARED_UI | apps/backend/src/modules/comments/comment-update.service.ts | lines: 18, 23
- SHARED_UI | apps/backend/src/modules/community/community.constants.ts | lines: 14, 15
- SHARED_UI | apps/backend/src/modules/community/community.types.ts | lines: 13, 36, 43
- SHARED_UI | apps/backend/src/modules/community/community.validator.ts | lines: 7, 41, 46
- SHARED_UI | apps/backend/src/modules/community/community-access.policy.ts | lines: 14
- SHARED_UI | apps/backend/src/modules/community/community-action.policy.ts | lines: 33
- SHARED_UI | apps/backend/src/modules/community/community-action-session.repository.ts | lines: 5
- SHARED_UI | apps/backend/src/modules/community/community-pagination.ts | lines: 2, 4, 14, 15, 24
- LAYOUT | apps/backend/src/modules/community/community-social.routes.ts | lines: 24
- SHARED_UI | apps/backend/src/modules/conversations/conversation.repository.ts | lines: 4, 21, 48, 56, 62, 79, 85, 87
- LAYOUT | apps/backend/src/modules/conversations/conversation.routes.ts | lines: 20
- SHARED_UI | apps/backend/src/modules/conversations/conversation-create.service.ts | lines: 41, 43, 44, 50, 54, 58, 60, 64, 68
- SHARED_UI | apps/backend/src/modules/conversations/conversation-http.controller.ts | lines: 4, 21, 55, 58, 62
- SHARED_UI | apps/backend/src/modules/conversations/conversation-lifecycle.service.ts | lines: 34, 36, 56, 57, 61, 72, 73, 95, 96
- SHARED_UI | apps/backend/src/modules/conversations/conversation-prisma-test.adapter.ts | lines: 30, 45
- SHARED_UI | apps/backend/src/modules/conversations/conversation-query.service.ts | lines: 4, 54, 65, 71
- SHARED_UI | apps/backend/src/modules/friends/friendship.repository.ts | lines: 5, 8, 13, 16, 21, 24, 27
- LAYOUT | apps/backend/src/modules/friends/friendship.routes.ts | lines: 9
- SHARED_UI | apps/backend/src/modules/friends/friendship.service.ts | lines: 47, 50, 75, 103
- SHARED_UI | apps/backend/src/modules/friends/friendship.validator.ts | lines: 9, 10
- SHARED_UI | apps/backend/src/modules/friends/friendship-block.ts | lines: 16
- SHARED_UI | apps/backend/src/modules/friends/friendship-list.service.ts | lines: 17, 18, 37, 47, 48, 56, 57
- SHARED_UI | apps/backend/src/modules/groups/group.authorization.ts | lines: 31
- SHARED_UI | apps/backend/src/modules/groups/group.dto.ts | lines: 2, 3
- SHARED_UI | apps/backend/src/modules/groups/group.repository.ts | lines: 3, 5, 6, 9, 12
- SHARED_UI | apps/backend/src/modules/groups/group.service.ts | lines: 6, 148, 165, 178, 204, 211, 218, 225, 237, 247, 344, 367
- SHARED_UI | apps/backend/src/modules/groups/group-admin-dashboard.service.ts | lines: 31, 32
- LAYOUT | apps/backend/src/modules/groups/group-comment-moderation.routes.ts | lines: 13, 16
- SHARED_UI | apps/backend/src/modules/groups/group-comment-moderation.service.ts | lines: 6, 13, 14, 19, 26, 28, 29, 34, 35, 36, 43
- LAYOUT | apps/backend/src/modules/groups/group-discovery.routes.ts | lines: 14
- SHARED_UI | apps/backend/src/modules/groups/group-discovery.service.ts | lines: 25, 27, 33, 51, 53, 54
- LAYOUT | apps/backend/src/modules/groups/group-media.routes.ts | lines: 16, 24
- SHARED_UI | apps/backend/src/modules/groups/group-media.service.ts | lines: 36, 88
- SHARED_UI | apps/backend/src/modules/groups/group-member-identity.service.ts | lines: 34, 51, 53, 61
- LAYOUT | apps/backend/src/modules/groups/group-membership.routes.ts | lines: 23, 24, 27, 29, 32
- SHARED_UI | apps/backend/src/modules/groups/group-membership.service.ts | lines: 45, 46, 51, 54, 57, 60, 65, 72, 73, 85, 96, 115
- SHARED_UI | apps/backend/src/modules/groups/group-moderation.authorization.ts | lines: 52
- SHARED_UI | apps/backend/src/modules/groups/group-moderation.repository.ts | lines: 13, 15, 32, 61, 64, 90, 92
- SHARED_UI | apps/backend/src/modules/groups/group-moderation.service.ts | lines: 8, 10, 14, 16
- LAYOUT | apps/backend/src/modules/groups/group-moderation-approval.routes.ts | lines: 13
- SHARED_UI | apps/backend/src/modules/groups/group-moderation-approval.service.ts | lines: 10, 11, 26, 30
- LAYOUT | apps/backend/src/modules/groups/group-moderation-decision.routes.ts | lines: 14
- SHARED_UI | apps/backend/src/modules/groups/group-moderation-decision.service.ts | lines: 15, 16, 22, 41, 45
- LAYOUT | apps/backend/src/modules/groups/group-moderation-history.routes.ts | lines: 12
- SHARED_UI | apps/backend/src/modules/groups/group-moderation-history.service.ts | lines: 5, 11, 14, 18, 30
- LAYOUT | apps/backend/src/modules/groups/group-moderation-preview.routes.ts | lines: 16, 20, 24
- SHARED_UI | apps/backend/src/modules/groups/group-moderation-preview.service.ts | lines: 28
- LAYOUT | apps/backend/src/modules/groups/group-moderation-queue.routes.ts | lines: 15, 23
- SHARED_UI | apps/backend/src/modules/groups/group-permissions.repository.ts | lines: 8
- SHARED_UI | apps/backend/src/modules/groups/group-permissions.service.ts | lines: 42
- SHARED_UI | apps/backend/src/modules/groups/group-post.authorization.ts | lines: 162
- SHARED_UI | apps/backend/src/modules/groups/group-post.repository.ts | lines: 19, 33, 94, 108, 147, 159, 170, 196, 236, 297, 352, 376
- LAYOUT | apps/backend/src/modules/groups/group-post.routes.ts | lines: 22, 37, 60
- SHARED_UI | apps/backend/src/modules/groups/group-post.service.ts | lines: 18, 23, 25, 27, 30, 33, 49, 51, 52, 62, 64, 65
- SHARED_UI | apps/backend/src/modules/groups/group-post-controls.repository.ts | lines: 8
- SHARED_UI | apps/backend/src/modules/groups/group-post-controls.service.ts | lines: 25, 26, 33, 34, 35
- SHARED_UI | apps/backend/src/modules/groups/group-post-media.service.ts | lines: 56, 63, 71, 79, 118, 120, 131, 133, 159, 178, 183, 185
- LAYOUT | apps/backend/src/modules/groups/group-post-social.routes.ts | lines: 17, 18, 19
- SHARED_UI | apps/backend/src/modules/groups/group-post-social.service.ts | lines: 8, 19, 20, 21, 31, 35, 46, 47, 49, 55, 56, 58
- SHARED_UI | apps/backend/src/modules/groups/group-report.service.ts | lines: 6, 17, 26, 28, 29, 33, 38, 39, 44, 50, 51, 55
- SHARED_UI | apps/backend/src/modules/groups/group-restrictions.repository.ts | lines: 7
- SHARED_UI | apps/backend/src/modules/groups/group-restrictions.service.ts | lines: 26, 40, 43, 44, 48, 51, 54
- LAYOUT | apps/backend/src/modules/groups/group-role.routes.ts | lines: 48, 50, 52, 55
- SHARED_UI | apps/backend/src/modules/groups/group-role.service.ts | lines: 39, 44, 52, 64, 65, 66
- SHARED_UI | apps/backend/src/modules/groups/group-settings.repository.ts | lines: 6
- SHARED_UI | apps/backend/src/modules/groups/group-settings.service.ts | lines: 25
- SHARED_UI | apps/backend/src/modules/handovers/repository.ts | lines: 23, 27
- SHARED_UI | apps/backend/src/modules/handovers/service.ts | lines: 9, 17, 27, 28, 29, 30, 31, 40, 41, 42, 82, 83
- SHARED_UI | apps/backend/src/modules/incidents/incident-fixture.http.ts | lines: 12, 14, 15, 16
- SHARED_UI | apps/backend/src/modules/incidents/incident-moderation.http.ts | lines: 10
- SHARED_UI | apps/backend/src/modules/interactions/interaction.repository.ts | lines: 21, 24, 25, 34, 35, 41, 43, 46, 54, 59, 83
- SHARED_UI | apps/backend/src/modules/interactions/interaction.validator.ts | lines: 4, 5, 11, 12
- SHARED_UI | apps/backend/src/modules/interactions/interaction-read.service.ts | lines: 20, 21, 22, 23, 24
- SHARED_UI | apps/backend/src/modules/interactions/interaction-target.repository.ts | lines: 10, 15, 17, 27, 34
- SHARED_UI | apps/backend/src/modules/interactions/post-like-list.service.ts | lines: 9, 14, 16, 20, 22, 31, 39, 44, 47, 51
- SHARED_UI | apps/backend/src/modules/interactions/post-repost.repository.ts | lines: 11, 12, 14, 25, 47, 58, 62
- SHARED_UI | apps/backend/src/modules/interactions/post-repost.service.ts | lines: 19, 35, 69, 81
- SHARED_UI | apps/backend/src/modules/interactions/post-repost.validator.ts | lines: 1, 6
- SHARED_UI | apps/backend/src/modules/locations/location-fixture.http.ts | lines: 22, 37, 44, 45, 46, 47
- SHARED_UI | apps/backend/src/modules/locations/location-foundation.service.ts | lines: 23
- LAYOUT | apps/backend/src/modules/locations/location-moderation.routes.ts | lines: 35, 58, 80
- SHARED_UI | apps/backend/src/modules/locations/location-moderation.service.ts | lines: 105, 112, 182, 187, 209, 347, 350, 383, 443, 463, 470, 497
- LAYOUT | apps/backend/src/modules/locations/location-publication.routes.ts | lines: 19
- SHARED_UI | apps/backend/src/modules/locations/location-publication.service.ts | lines: 59, 63, 67, 83, 110, 130, 154, 158, 161, 364, 444, 528
- SHARED_UI | apps/backend/src/modules/locations/location-report.service.ts | lines: 93, 103, 115, 189, 228, 235, 245, 261, 289, 317, 334, 337
- SHARED_UI | apps/backend/src/modules/locations/location-suggestion.service.ts | lines: 64, 99, 104, 134, 147, 160, 172, 191, 251, 269, 301, 306
- LAYOUT | apps/backend/src/modules/locations/location-verification.routes.ts | lines: 35, 56, 73
- SHARED_UI | apps/backend/src/modules/locations/location-verification.service.ts | lines: 76, 102, 105, 137, 176, 184, 185, 214, 227, 237, 257, 283
- SHARED_UI | apps/backend/src/modules/media/media.repository.ts | lines: 26, 27, 31, 32, 33, 58, 64, 72, 175, 201, 211, 216
- SHARED_UI | apps/backend/src/modules/media/media.validator.ts | lines: 64, 65
- SHARED_UI | apps/backend/src/modules/media/media-access.policy.ts | lines: 2
- LAYOUT | apps/backend/src/modules/media/media-file.limits.ts | lines: 68, 69
- SHARED_UI | apps/backend/src/modules/media/media-file.signature.ts | lines: 3, 55
- SHARED_UI | apps/backend/src/modules/media/media-file.validator.ts | lines: 35, 36, 37, 38, 45, 49, 55
- SHARED_UI | apps/backend/src/modules/media/media-r2-delete-queue.service.ts | lines: 112, 127, 219, 225, 301, 401
- LAYOUT | apps/backend/src/modules/media/media-upload.controller.ts | lines: 39
- LAYOUT | apps/backend/src/modules/media/media-upload.multipart.ts | lines: 20, 21, 34, 89, 90, 91, 95, 96, 98, 99
- LAYOUT | apps/backend/src/modules/media/media-upload.routes.ts | lines: 9, 13
- SHARED_UI | apps/backend/src/modules/media/media-video.validator.ts | lines: 27, 28, 29, 30, 35, 36
- LAYOUT | apps/backend/src/modules/media/media-video-response.ts | lines: 13
- SHARED_UI | apps/backend/src/modules/media/profile-media.service.ts | lines: 52, 54, 112, 113
- SHARED_UI | apps/backend/src/modules/media/profile-media.validator.ts | lines: 14, 15
- SHARED_UI | apps/backend/src/modules/messages/message.repository.ts | lines: 5, 14, 27, 48, 56, 74
- LAYOUT | apps/backend/src/modules/messages/message.routes.ts | lines: 12
- SHARED_UI | apps/backend/src/modules/messages/message-http.controller.ts | lines: 3, 4, 42, 49, 51, 56, 57, 66, 74
- SHARED_UI | apps/backend/src/modules/messages/message-query.service.ts | lines: 3, 4, 36
- SHARED_UI | apps/backend/src/modules/messages/message-read-status.service.ts | lines: 15, 51, 61, 62
- SHARED_UI | apps/backend/src/modules/messages/message-report.service.ts | lines: 4, 21, 35, 38, 39, 43, 46, 48, 59, 69, 70, 78
- SHARED_UI | apps/backend/src/modules/messages/message-write.service.ts | lines: 14, 29, 30, 40, 49, 56, 57, 62, 67, 68, 75, 76
- LAYOUT | apps/backend/src/modules/messenger/messenger.routes.ts | lines: 31, 59, 215, 489, 493
- SHARED_UI | apps/backend/src/modules/messenger/messenger-aid-context.service.ts | lines: 68, 75, 119, 126
- SHARED_UI | apps/backend/src/modules/messenger/messenger-conversation.repository.ts | lines: 12, 18, 21, 32, 59, 61, 62, 74, 83, 87, 88
- SHARED_UI | apps/backend/src/modules/messenger/messenger-conversation.service.ts | lines: 217, 267, 268, 283, 287, 288, 295, 296, 300, 301
- SHARED_UI | apps/backend/src/modules/messenger/messenger-conversation.validator.ts | lines: 10, 11, 15, 16, 20, 21
- SHARED_UI | apps/backend/src/modules/messenger/messenger-group.service.ts | lines: 16, 19, 21, 23, 26, 27, 30
- LAYOUT | apps/backend/src/modules/messenger/messenger-media.routes.ts | lines: 12, 15
- SHARED_UI | apps/backend/src/modules/messenger/messenger-media.service.ts | lines: 34, 35, 39, 49
- SHARED_UI | apps/backend/src/modules/messenger/messenger-message.policy.ts | lines: 6, 7, 8
- SHARED_UI | apps/backend/src/modules/messenger/messenger-message.repository.ts | lines: 10, 20, 35, 54, 61
- SHARED_UI | apps/backend/src/modules/messenger/messenger-message.service.ts | lines: 72
- SHARED_UI | apps/backend/src/modules/messenger/messenger-message.validator.ts | lines: 12, 13, 17, 18, 24, 25
- SHARED_UI | apps/backend/src/modules/messenger/messenger-message-actions.service.ts | lines: 20, 21, 22, 25, 26, 27, 28, 32, 33, 44, 45
- SHARED_UI | apps/backend/src/modules/messenger/messenger-message-social.service.ts | lines: 23, 24, 25, 30, 33, 44, 45, 48, 51, 52, 53, 55
- SHARED_UI | apps/backend/src/modules/messenger/messenger-notice.service.ts | lines: 7
- SHARED_UI | apps/backend/src/modules/messenger/messenger-preferences.service.ts | lines: 20
- SHARED_UI | apps/backend/src/modules/messenger/messenger-reading.service.ts | lines: 18, 19, 20, 24, 36, 44, 45, 48
- SHARED_UI | apps/backend/src/modules/messenger/messenger-realtime.socket.ts | lines: 69, 113, 114
- SHARED_UI | apps/backend/src/modules/messenger/messenger-report-review.service.ts | lines: 38, 43, 46, 48
- SHARED_UI | apps/backend/src/modules/messenger/messenger-request.service.ts | lines: 15, 22, 33, 36, 39, 41
- SHARED_UI | apps/backend/src/modules/messenger/messenger-safety.service.ts | lines: 28, 51, 53, 55, 56, 67
- SHARED_UI | apps/backend/src/modules/moderation/admin-aid-management.service.ts | lines: 7, 88, 89, 94, 95, 128, 137, 140, 142, 182, 194, 197
- SHARED_UI | apps/backend/src/modules/moderation/admin-aid-monitor.service.ts | lines: 12, 46, 47, 61, 62, 119, 126, 129, 157, 165, 168, 198
- SHARED_UI | apps/backend/src/modules/moderation/admin-catalog.service.ts | lines: 15, 134, 158, 179, 211, 226, 311, 332, 359, 374, 453, 474
- SHARED_UI | apps/backend/src/modules/moderation/admin-group-management.service.ts | lines: 7, 69, 73, 99, 109, 112, 156, 157, 161, 162, 183, 191
- SHARED_UI | apps/backend/src/modules/moderation/admin-nova-chat.service.ts | lines: 120, 126, 161, 164, 165, 185, 186, 225, 237
- LAYOUT | apps/backend/src/modules/moderation/admin-nova-provider.service.ts | lines: 87, 98, 100
- SHARED_UI | apps/backend/src/modules/moderation/admin-organization-management.service.ts | lines: 7, 102, 107, 117, 189, 190, 195, 196, 230, 236, 278, 284
- LAYOUT | apps/backend/src/modules/moderation/moderation.controller.ts | lines: 8, 15
- SHARED_UI | apps/backend/src/modules/moderation/moderation.repository.ts | lines: 54, 55, 58, 59, 61, 63, 65, 68, 69, 70, 71, 98
- LAYOUT | apps/backend/src/modules/moderation/moderation.routes.ts | lines: 57, 101, 137, 230, 322, 339, 356, 373, 388, 404, 420, 436
- SHARED_UI | apps/backend/src/modules/moderation/moderation.service.ts | lines: 92, 93, 94, 95, 101, 105
- SHARED_UI | apps/backend/src/modules/moderation/moderation-comment-admin.service.ts | lines: 7, 25, 54, 57, 58, 59, 60, 93, 94, 117, 130, 151
- SHARED_UI | apps/backend/src/modules/moderation/moderation-community-queue.service.ts | lines: 9, 13, 17, 18, 19, 25, 51, 52, 56, 62, 63, 73
- SHARED_UI | apps/backend/src/modules/moderation/moderation-post-admin.service.ts | lines: 7, 39, 40, 46, 77, 78, 101, 114, 133, 175, 402, 418
- SHARED_UI | apps/backend/src/modules/moderation/moderation-post-media.service.ts | lines: 9, 37, 38, 41, 45, 60, 61, 100, 106, 107, 112, 119
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-activity-progress.service.ts | lines: 94, 101, 108, 119, 172, 180, 186, 199
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-agreement.authorization.ts | lines: 69, 73, 75, 174, 229, 235, 321, 327, 452, 458
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-agreement.lifecycle.ts | lines: 31, 100
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-agreement.repository.ts | lines: 30, 35, 162, 164, 166, 170, 188, 211, 213, 216, 219, 225
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-agreement.service.ts | lines: 143, 145, 157, 163, 276, 280, 334, 521, 533, 537, 607, 612
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.commands.ts | lines: 29, 32, 33, 34, 35, 41, 42, 48, 49, 55, 56, 57
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.history.ts | lines: 81
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.integrity.ts | lines: 110, 122, 128, 253, 280, 302
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.policy.ts | lines: 19, 149, 152, 157, 158, 165, 168, 170, 173, 176, 237
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.reconciliation.ts | lines: 45, 50, 76, 106, 134, 140, 304, 334, 690
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.repository.ts | lines: 120
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.retry.ts | lines: 61, 197
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.service.ts | lines: 230, 236
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.withdrawal.ts | lines: 55, 64, 256
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion.writer.ts | lines: 84, 189, 411
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion-v2.policy.ts | lines: 62
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-completion-v2.service.ts | lines: 50, 131, 137, 199, 205, 227, 240, 252, 264, 290, 353, 405
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-contact.service.ts | lines: 20, 21, 26, 38, 49
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-coverage.service.ts | lines: 384, 392, 412, 420, 436, 651, 669, 684, 700
- LAYOUT | apps/backend/src/modules/mutual-aid/aid-read-v2.service.ts | lines: 95
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-read-v2.service.ts | lines: 12, 119, 136, 159, 197, 206, 213, 222, 227, 242, 280, 342
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-reconciliation.policy.ts | lines: 30, 42, 44, 46, 49, 51
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-registration-v2.policy.ts | lines: 67, 148, 156, 158, 160
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-registration-v2.service.ts | lines: 42, 94, 97, 115, 125, 131, 197, 259, 283, 295, 334, 350
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-review-v2.service.ts | lines: 221, 251, 261, 357, 369, 389, 407, 506, 519, 730, 740, 760
- LAYOUT | apps/backend/src/modules/mutual-aid/aid-social-interactions.routes.ts | lines: 249, 267, 268
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-social-interactions.routes.ts | lines: 40, 43, 50, 58, 61, 66, 74, 75, 92, 97, 127, 142
- SHARED_UI | apps/backend/src/modules/mutual-aid/aid-workflow-v2.guard.ts | lines: 30, 38, 102, 150
- LAYOUT | apps/backend/src/modules/mutual-aid/attachments.routes.ts | lines: 160, 223, 350
- SHARED_UI | apps/backend/src/modules/mutual-aid/attachments.routes.ts | lines: 24, 105, 110, 122, 141, 144, 191, 196, 208, 239, 240, 253
- SHARED_UI | apps/backend/src/modules/mutual-aid/notice.ts | lines: 80
- SHARED_UI | apps/backend/src/modules/mutual-aid/registration-applicant.ts | lines: 42, 49, 53
- SHARED_UI | apps/backend/src/modules/mutual-aid/whole-package.ts | lines: 8, 20, 28, 35
- SHARED_UI | apps/backend/src/modules/notifications/group-notification.service.ts | lines: 21, 24, 27, 30, 42, 50, 62, 73, 79, 88, 102
- SHARED_UI | apps/backend/src/modules/notifications/group-notification.types.ts | lines: 7
- SHARED_UI | apps/backend/src/modules/notifications/group-notification-preferences.repository.ts | lines: 6
- SHARED_UI | apps/backend/src/modules/notifications/notification.repository.ts | lines: 11, 19, 29, 33, 40, 43, 45, 47
- LAYOUT | apps/backend/src/modules/notifications/notification.routes.ts | lines: 14
- SHARED_UI | apps/backend/src/modules/notifications/organization-notification.service.ts | lines: 9, 75, 81, 84, 91, 117, 160, 174, 189
- LAYOUT | apps/backend/src/modules/nova/nova-chat.routes.ts | lines: 40, 57, 205
- SHARED_UI | apps/backend/src/modules/nova/nova-chat.routes.ts | lines: 55, 56, 66, 67, 73, 84, 85, 90, 136, 170
- SHARED_UI | apps/backend/src/modules/nova/nova-fixture.http.ts | lines: 10
- LAYOUT | apps/backend/src/modules/nova/nova-history.routes.ts | lines: 100
- SHARED_UI | apps/backend/src/modules/nova/nova-history.routes.ts | lines: 37, 80, 81, 88, 110, 117, 122, 124
- LAYOUT | apps/backend/src/modules/nova/nova-local-auto.ts | lines: 43
- LAYOUT | apps/backend/src/modules/nova/nova-runtime.service.ts | lines: 24, 40
- SHARED_UI | apps/backend/src/modules/nova/providers/cloudflare.provider.ts | lines: 96, 109, 170, 175
- SHARED_UI | apps/backend/src/modules/nova/providers/gemini.provider.ts | lines: 84, 90, 91, 92, 93, 94, 95, 112, 116, 196, 452, 454
- SHARED_UI | apps/backend/src/modules/nova/providers/groq.provider.ts | lines: 71, 77, 78, 79, 80, 81, 82, 91, 130, 295, 297, 303
- LAYOUT | apps/backend/src/modules/nova/providers/ollama.provider.ts | lines: 269, 296
- SHARED_UI | apps/backend/src/modules/nova/providers/ollama.provider.ts | lines: 74, 80, 81, 82, 83, 84, 85, 94, 140, 388, 390, 397
- SHARED_UI | apps/backend/src/modules/nova/providers/provider.router.ts | lines: 119, 125, 227, 235, 263, 320
- LAYOUT | apps/backend/src/modules/nova/providers/provider.transport.ts | lines: 9, 15, 18
- SHARED_UI | apps/backend/src/modules/nova/providers/provider.types.ts | lines: 47
- SHARED_UI | apps/backend/src/modules/organizations/coordination.repository.ts | lines: 9, 12, 19
- LAYOUT | apps/backend/src/modules/organizations/coordination.routes.ts | lines: 14
- SHARED_UI | apps/backend/src/modules/organizations/coordination.service.ts | lines: 8, 9
- SHARED_UI | apps/backend/src/modules/organizations/coordination-activity.repository.ts | lines: 9, 10, 25, 30, 36, 41, 43
- SHARED_UI | apps/backend/src/modules/organizations/coordination-activity.service.ts | lines: 18, 19, 26, 27
- SHARED_UI | apps/backend/src/modules/organizations/coordination-dashboard.service.ts | lines: 22, 23, 31
- LAYOUT | apps/backend/src/modules/organizations/membership.routes.ts | lines: 13
- SHARED_UI | apps/backend/src/modules/organizations/membership.service.ts | lines: 4, 11, 12, 17, 20, 28, 29, 33, 77, 125, 126, 130
- SHARED_UI | apps/backend/src/modules/organizations/membership-registration.service.ts | lines: 3, 10, 17, 18, 21, 30, 35, 36, 38
- LAYOUT | apps/backend/src/modules/organizations/organization.routes.ts | lines: 45, 359, 440
- SHARED_UI | apps/backend/src/modules/organizations/organization-branding.service.ts | lines: 58, 95, 112, 117
- SHARED_UI | apps/backend/src/modules/organizations/organization-evidence-http.ts | lines: 28, 30, 42, 44, 51, 53, 63, 73, 95, 101
- SHARED_UI | apps/backend/src/modules/organizations/organization-follow.service.ts | lines: 22, 30, 60, 76
- SHARED_UI | apps/backend/src/modules/organizations/organization-http.config.ts | lines: 23
- SHARED_UI | apps/backend/src/modules/organizations/private-evidence.service.ts | lines: 23, 37, 59, 73, 81, 94, 95, 120, 129, 130, 155, 170
- SHARED_UI | apps/backend/src/modules/organizations/profile.repository.ts | lines: 12, 55, 104, 106, 112, 117
- SHARED_UI | apps/backend/src/modules/organizations/profile.service.ts | lines: 7, 17, 18, 25, 32, 37, 38, 47, 59, 67, 72, 73
- LAYOUT | apps/backend/src/modules/organizations/public-directory.routes.ts | lines: 815, 825, 844, 1621, 1631, 1643, 1657, 1673, 1989, 3093, 3111, 3137
- SHARED_UI | apps/backend/src/modules/organizations/public-directory.routes.ts | lines: 56, 67, 81, 84, 98, 114, 120, 122, 253, 262, 286, 433
- SHARED_UI | apps/backend/src/modules/organizations/verification.repository.ts | lines: 7, 9, 13
- SHARED_UI | apps/backend/src/modules/organizations/verification.service.ts | lines: 18, 19, 24, 35, 60, 61, 66, 94, 152
- SHARED_UI | apps/backend/src/modules/organizations/verification-review.repository.ts | lines: 8, 14, 18, 24, 29
- SHARED_UI | apps/backend/src/modules/organizations/verification-review.service.ts | lines: 19, 31, 35
- SHARED_UI | apps/backend/src/modules/permissions/permissions.controller.ts | lines: 14, 74, 75, 85
- SHARED_UI | apps/backend/src/modules/permissions/permissions.repository.ts | lines: 28, 31, 45, 47, 53, 56, 59, 67, 71, 77, 90, 91
- LAYOUT | apps/backend/src/modules/permissions/permissions.routes.ts | lines: 61, 199, 205
- SHARED_UI | apps/backend/src/modules/permissions/permissions.service.ts | lines: 67, 362, 396, 422, 424, 440
- SHARED_UI | apps/backend/src/modules/permissions/permissions.types.ts | lines: 43, 46
- SHARED_UI | apps/backend/src/modules/permissions/permissions.validator.ts | lines: 15, 79, 82, 86
- SHARED_UI | apps/backend/src/modules/posts/post.repository.ts | lines: 22, 32, 39, 40, 44, 45, 46, 51, 53, 86, 111, 120
- LAYOUT | apps/backend/src/modules/posts/post.routes.ts | lines: 24, 36, 44
- SHARED_UI | apps/backend/src/modules/posts/post.types.ts | lines: 7, 16
- SHARED_UI | apps/backend/src/modules/posts/post.validator.ts | lines: 9, 11, 12, 26, 27, 41, 42, 51, 52
- LAYOUT | apps/backend/src/modules/posts/post-category.controller.ts | lines: 10
- SHARED_UI | apps/backend/src/modules/posts/post-category.repository.ts | lines: 8, 14, 31, 45, 58
- SHARED_UI | apps/backend/src/modules/posts/post-category.service.ts | lines: 6, 21, 25, 27
- LAYOUT | apps/backend/src/modules/posts/post-create.controller.ts | lines: 11
- SHARED_UI | apps/backend/src/modules/posts/post-create.service.ts | lines: 27, 34
- LAYOUT | apps/backend/src/modules/posts/post-delete.controller.ts | lines: 12
- LAYOUT | apps/backend/src/modules/posts/post-detail.controller.ts | lines: 12, 24
- LAYOUT | apps/backend/src/modules/posts/post-feed.controller.ts | lines: 10
- SHARED_UI | apps/backend/src/modules/posts/post-feed.repository.ts | lines: 3, 4
- SHARED_UI | apps/backend/src/modules/posts/post-feed.service.ts | lines: 5, 6
- SHARED_UI | apps/backend/src/modules/posts/post-media.repository.ts | lines: 57
- LAYOUT | apps/backend/src/modules/posts/post-personal.controller.ts | lines: 11
- SHARED_UI | apps/backend/src/modules/posts/post-personal.service.ts | lines: 24, 26, 32
- LAYOUT | apps/backend/src/modules/posts/post-update.controller.ts | lines: 11
- SHARED_UI | apps/backend/src/modules/posts/post-update.service.ts | lines: 21, 35
- SHARED_UI | apps/backend/src/modules/profiles/profile-details.privacy.ts | lines: 23, 25, 26
- SHARED_UI | apps/backend/src/modules/profiles/profile-details.repository.ts | lines: 13, 33, 34, 35, 91, 97, 99, 102, 104
- LAYOUT | apps/backend/src/modules/profiles/profile-details.routes.ts | lines: 28, 58
- SHARED_UI | apps/backend/src/modules/profiles/profile-details.service.ts | lines: 31, 33, 82, 85, 107, 140, 168, 174, 175, 176, 183, 246
- SHARED_UI | apps/backend/src/modules/profiles/profile-details.validator.ts | lines: 34, 35, 36, 38
- SHARED_UI | apps/backend/src/modules/profiles/profile-details-public.service.ts | lines: 18, 30, 31, 33, 37
- SHARED_UI | apps/backend/src/modules/realtime/messaging-runtime.history.ts | lines: 9
- LAYOUT | apps/backend/src/modules/realtime/messaging-runtime.routes.ts | lines: 18
- SHARED_UI | apps/backend/src/modules/realtime/messaging-runtime.source.ts | lines: 12, 14, 17
- SHARED_UI | apps/backend/src/modules/relationships/member-discovery.service.ts | lines: 10, 13, 14, 31, 36
- SHARED_UI | apps/backend/src/modules/relationships/profile-connections.service.ts | lines: 11, 17, 26, 32, 33, 42, 44, 67, 68, 71, 72, 73
- SHARED_UI | apps/backend/src/modules/relationships/relationship.service.ts | lines: 10, 34, 39, 40, 44, 46, 54, 55, 61, 66, 67, 68
- SHARED_UI | apps/backend/src/modules/reports/report.repository.ts | lines: 12, 14, 28, 32, 39, 44
- SHARED_UI | apps/backend/src/modules/reports/report.types.ts | lines: 3
- SHARED_UI | apps/backend/src/modules/reports/report.validator.ts | lines: 4, 5, 6
- SHARED_UI | apps/backend/src/modules/reports/report-target.repository.ts | lines: 8, 9, 11
- SHARED_UI | apps/backend/src/modules/resources/image.service.ts | lines: 16
- SHARED_UI | apps/backend/src/modules/resources/repository.ts | lines: 14, 19, 28, 52, 62, 66, 67
- LAYOUT | apps/backend/src/modules/resources/routes.ts | lines: 52
- SHARED_UI | apps/backend/src/modules/resources/service.ts | lines: 27, 49, 53, 59, 63, 66, 67, 72, 89, 95, 113, 121
- SHARED_UI | apps/backend/src/modules/roles/roles.controller.ts | lines: 16, 77, 78, 88
- SHARED_UI | apps/backend/src/modules/roles/roles.repository.ts | lines: 31, 34, 50, 52, 58, 61, 64, 76, 80, 89, 114, 138
- LAYOUT | apps/backend/src/modules/roles/roles.routes.ts | lines: 56, 177, 183
- SHARED_UI | apps/backend/src/modules/roles/roles.service.ts | lines: 58, 170, 204, 218, 253, 255, 261, 273, 312, 317, 414
- SHARED_UI | apps/backend/src/modules/roles/roles.types.ts | lines: 26, 29
- SHARED_UI | apps/backend/src/modules/roles/roles.validator.ts | lines: 10, 76, 86, 89, 92
- SHARED_UI | apps/backend/src/modules/search/community-search.service.ts | lines: 4, 10, 11
- SHARED_UI | apps/backend/src/modules/support/dto.ts | lines: 2, 5
- SHARED_UI | apps/backend/src/modules/support/image.service.ts | lines: 16
- SHARED_UI | apps/backend/src/modules/support/repository.ts | lines: 9, 11, 24
- SHARED_UI | apps/backend/src/modules/support/service.ts | lines: 29, 30, 44, 47, 50, 53, 54, 56, 80, 86, 87, 103
- LAYOUT | apps/backend/src/modules/users/user-profile.controller.ts | lines: 30, 51, 73
- SHARED_UI | apps/backend/src/modules/users/user-profile.controller.ts | lines: 70
- SHARED_UI | apps/backend/src/modules/users/user-profile.repository.ts | lines: 32, 33, 37, 49, 62, 79, 85, 90, 102, 109, 118, 120
- LAYOUT | apps/backend/src/modules/users/user-profile.routes.ts | lines: 26, 33, 38, 42, 47, 53, 61, 67
- SHARED_UI | apps/backend/src/modules/users/user-profile-update.service.ts | lines: 22, 23, 45, 52
- SHARED_UI | apps/backend/src/modules/volunteers/service.ts | lines: 9, 18, 21, 25, 26, 67, 73, 76, 80, 81, 82, 92
- LAYOUT | apps/backend/src/routes/mutual-aid-directory.routes.ts | lines: 67
- SHARED_UI | apps/backend/src/routes/mutual-aid-directory.routes.ts | lines: 81
- SHARED_UI | apps/backend/src/routes/mutual-aid-report.routes.ts | lines: 13, 57, 59, 66, 67, 75, 90, 107, 118, 120, 123, 128
- LAYOUT | apps/backend/src/scripts/auth-audit-check.ts | lines: 129, 130, 134, 137, 432, 447, 454, 480, 811, 892
- SHARED_UI | apps/backend/src/scripts/auth-audit-check.ts | lines: 230, 253, 280, 286, 290, 390, 408, 522, 548, 726, 789, 805
- SHARED_UI | apps/backend/src/scripts/auth-concurrency-check.ts | lines: 426, 647
- SHARED_UI | apps/backend/src/scripts/auth-final-session-race-check.ts | lines: 72, 103
- LAYOUT | apps/backend/src/scripts/auth-http-check.ts | lines: 114, 115, 117, 119, 200, 205, 208, 222, 225, 231, 274, 286
- SHARED_UI | apps/backend/src/scripts/auth-http-check.ts | lines: 183, 278, 293, 309, 352, 368, 390, 749, 882
- LAYOUT | apps/backend/src/scripts/auth-lifecycle-check.ts | lines: 467, 794, 796, 797
- SHARED_UI | apps/backend/src/scripts/auth-lifecycle-check.ts | lines: 112, 213, 273, 339, 380, 987
- SHARED_UI | apps/backend/src/scripts/auth-multi-session-check.ts | lines: 1399
- LAYOUT | apps/backend/src/scripts/auth-server-security-check.ts | lines: 19, 20, 247, 259, 264, 280, 298, 305, 312, 319, 326, 348
- LAYOUT | apps/backend/src/scripts/auth-test.helpers.ts | lines: 248, 251, 255, 257, 258, 267, 275, 281, 300, 301, 303, 313
- SHARED_UI | apps/backend/src/scripts/auth-test.helpers.ts | lines: 592, 621
- LAYOUT | apps/backend/src/scripts/auth-test-runner.ts | lines: 1215
- SHARED_UI | apps/backend/src/scripts/db-check.ts | lines: 39, 57, 92, 170
- SHARED_UI | apps/backend/src/scripts/login-db-check.ts | lines: 14, 16, 32, 34, 76, 78, 128, 129, 132, 133, 136, 137
- SHARED_UI | apps/backend/src/scripts/login-repository-check.ts | lines: 145, 363, 365, 367, 369, 435, 451, 466, 552
- SHARED_UI | apps/backend/src/scripts/login-service-check.ts | lines: 78, 82, 132, 153, 194, 204, 261, 267, 280, 306, 539, 622
- SHARED_UI | apps/backend/src/scripts/login-validation-check.ts | lines: 7, 15, 34, 38, 45, 49, 52, 56, 57, 65, 66, 74
- SHARED_UI | apps/backend/src/scripts/mfa-bootstrap.ts | lines: 16
- LAYOUT | apps/backend/src/scripts/rbac-security-check.ts | lines: 1752, 1780, 1792, 1819, 1847, 1861
- SHARED_UI | apps/backend/src/scripts/rbac-security-check.ts | lines: 44, 49, 377, 450, 470, 509, 513, 543, 562, 590, 610, 633
- LAYOUT | apps/backend/src/scripts/registration-check.ts | lines: 94
- SHARED_UI | apps/backend/src/scripts/registration-check.ts | lines: 43, 131, 197, 209
- SHARED_UI | apps/backend/src/scripts/registration-token-check.ts | lines: 529, 574
- SHARED_UI | apps/backend/src/scripts/session-management-check.ts | lines: 80, 83, 185, 198, 239, 247, 277, 572, 592, 612, 626, 658
- LAYOUT | apps/backend/src/scripts/verification-check.ts | lines: 90
- LAYOUT | apps/backend/src/scripts/verification-security-check.ts | lines: 68
- SHARED_UI | apps/backend/src/services/security-audit.service.ts | lines: 39
- LAYOUT | apps/backend/src/sockets/index.ts | lines: 50
- SHARED_UI | apps/backend/src/sockets/notification.socket.ts | lines: 106
- LAYOUT | apps/backend/tests/integration/group-settings.qa.mts | lines: 36, 37, 38, 40
- SHARED_UI | apps/backend/tests/integration/group-settings.qa.mts | lines: 118
- LAYOUT | apps/backend/tests/integration/local-account-realtime.qa.mts | lines: 69, 70, 71, 72, 75, 81, 91, 94, 121, 267
- SHARED_UI | apps/backend/tests/integration/local-account-realtime.qa.mts | lines: 29, 30, 34, 315
- SHARED_UI | apps/backend/tests/integration/nova-status.test.mts | lines: 27, 28
- DESIGN_SYSTEM | apps/web/package.json | lines: 21, 27
- NAVIGATION | apps/web/src/App.tsx | lines: 4, 8
- SHARED_UI | apps/web/src/App.tsx | lines: 5
- SHARED_UI | apps/web/src/components/common/Common.tsx | lines: 2, 3, 5, 10, 11, 12, 21, 25, 26, 27, 28
- LAYOUT | apps/web/src/components/data-display/DataTable.tsx | lines: 5, 26, 27
- SHARED_UI | apps/web/src/components/data-display/DataTable.tsx | lines: 2, 19, 20, 24, 27
- SHARED_UI | apps/web/src/components/feedback/Messages.tsx | lines: 2, 13
- SHARED_UI | apps/web/src/components/feedback/States.tsx | lines: 1, 4, 7, 10, 19, 23, 26
- SHARED_UI | apps/web/src/components/forms/Fields.tsx | lines: 2, 5, 7, 13, 15, 18, 22, 23, 33, 35, 38, 40
- SHARED_UI | apps/web/src/components/forms/FileUpload.tsx | lines: 2, 45, 51
- SHARED_UI | apps/web/src/components/navigation/index.ts | lines: 2, 3
- SHARED_UI | apps/web/src/components/navigation/Pagination.tsx | lines: 1, 3, 9, 12, 13, 15
- SHARED_UI | apps/web/src/components/navigation/Tabs.tsx | lines: 4, 7, 8, 17
- SHARED_UI | apps/web/src/components/ui/Button.tsx | lines: 4, 13, 14, 15, 16, 17, 20, 25, 26, 28
- LAYOUT | apps/web/src/components/ui/Dropdown.tsx | lines: 1, 14
- SHARED_UI | apps/web/src/components/ui/Dropdown.tsx | lines: 2, 4, 6, 25, 32, 40, 41
- SHARED_UI | apps/web/src/components/ui/index.ts | lines: 2, 4, 5
- LAYOUT | apps/web/src/components/ui/Modal.tsx | lines: 1, 15
- SHARED_UI | apps/web/src/components/ui/Modal.tsx | lines: 2, 12, 16, 17, 19, 21, 26, 31, 39, 42
- SHARED_UI | apps/web/src/contexts/AuthContext.tsx | lines: 37, 40
- LAYOUT | apps/web/src/features/admin/admin-account.css | lines: 2
- SHARED_UI | apps/web/src/features/admin/admin-account.css | lines: 8, 9, 10, 12, 13, 14
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-account.css | lines: 7, 8
- SHARED_UI | apps/web/src/features/admin/AdminAccountMenu.tsx | lines: 2, 4, 64, 67, 68, 70, 71, 73, 74, 75, 95, 98
- LAYOUT | apps/web/src/features/admin/admin-audit.css | lines: 1
- SHARED_UI | apps/web/src/features/admin/admin-audit.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-audit.css | lines: 1
- LAYOUT | apps/web/src/features/admin/admin-comments.css | lines: 12, 84, 101, 205, 217, 241, 249, 253
- SHARED_UI | apps/web/src/features/admin/admin-comments.css | lines: 82, 84, 101, 106, 110, 120, 141, 205, 239, 240, 241, 245
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-comments.css | lines: 4, 5, 7, 49, 57, 72, 122, 136, 154, 170, 175, 179
- LAYOUT | apps/web/src/features/admin/admin-dashboard.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-dashboard.css | lines: 1
- SHARED_UI | apps/web/src/features/admin/AdminDashboardStatistics.tsx | lines: 36
- SHARED_UI | apps/web/src/features/admin/admin-integration.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-integration.css | lines: 1
- SHARED_UI | apps/web/src/features/admin/AdminIntegrationPanels.tsx | lines: 6, 7, 8, 9, 10, 11, 13
- LAYOUT | apps/web/src/features/admin/admin-media.css | lines: 85, 102, 111, 121, 281, 293, 311, 326, 341, 352, 356
- SHARED_UI | apps/web/src/features/admin/admin-media.css | lines: 2, 83, 85, 102, 107, 111, 121, 142, 281, 311, 317, 326
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-media.css | lines: 7, 11, 12, 60, 66, 74, 123, 137, 195, 212, 222, 237
- LAYOUT | apps/web/src/features/admin/AdminNovaChat.tsx | lines: 202, 227, 342
- SHARED_UI | apps/web/src/features/admin/AdminNovaChat.tsx | lines: 220, 221, 222, 225, 251, 252, 259, 316, 330, 346, 361, 369
- LAYOUT | apps/web/src/features/admin/AdminNovaProviders.tsx | lines: 173, 199
- SHARED_UI | apps/web/src/features/admin/AdminNovaProviders.tsx | lines: 191, 192, 193, 195, 273, 275, 277, 289
- LAYOUT | apps/web/src/features/admin/AdminNovaStatistics.tsx | lines: 186, 215
- SHARED_UI | apps/web/src/features/admin/AdminNovaStatistics.tsx | lines: 99, 100, 101, 103, 203, 204, 206, 213
- LAYOUT | apps/web/src/features/admin/AdminNovaWorkspace.tsx | lines: 70, 92
- SHARED_UI | apps/web/src/features/admin/AdminNovaWorkspace.tsx | lines: 86, 87, 88, 90
- LAYOUT | apps/web/src/features/admin/admin-posts.css | lines: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12
- SHARED_UI | apps/web/src/features/admin/admin-posts.css | lines: 3
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-posts.css | lines: 5, 11, 12
- SHARED_UI | apps/web/src/features/admin/admin-reports.css | lines: 3
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-reports.css | lines: 7
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-roles.css | lines: 1
- SHARED_UI | apps/web/src/features/admin/admin-users.css | lines: 1, 3, 5
- DESIGN_SYSTEM | apps/web/src/features/admin/admin-users.css | lines: 1, 3, 5, 10
- SHARED_UI | apps/web/src/features/admin/AdminUserTools.tsx | lines: 17, 19, 40, 41, 42, 44
- SHARED_UI | apps/web/src/features/admin/AssignMemberRole.tsx | lines: 30, 31, 32
- SHARED_UI | apps/web/src/features/admin/BatchPostMediaPreview.tsx | lines: 50
- DESIGN_SYSTEM | apps/web/src/features/admin/moderation-center.css | lines: 5
- SHARED_UI | apps/web/src/features/admin/RolePermissions.tsx | lines: 31, 32, 34
- SHARED_UI | apps/web/src/features/advanced/advanced-preview.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/advanced/advanced-preview.css | lines: 1
- LAYOUT | apps/web/src/features/advanced/AdvancedPreviewPage.tsx | lines: 3, 21
- SHARED_UI | apps/web/src/features/advanced/AdvancedPreviewPage.tsx | lines: 12, 13, 14, 15
- SHARED_UI | apps/web/src/features/advanced/AdvancedRuntimePanels.tsx | lines: 9, 18
- SHARED_UI | apps/web/src/features/advanced/MessagingRuntime.tsx | lines: 22
- LAYOUT | apps/web/src/features/auth/auth-flow.css | lines: 49, 51, 52, 63
- DESIGN_SYSTEM | apps/web/src/features/auth/auth-flow.css | lines: 3, 18, 50, 63, 68, 69, 71
- SHARED_UI | apps/web/src/features/auth/auth-form.ts | lines: 33, 45, 50, 56
- NAVIGATION | apps/web/src/features/auth/LogoutButton.tsx | lines: 11
- SHARED_UI | apps/web/src/features/auth/LogoutButton.tsx | lines: 2, 15, 17, 27
- SHARED_UI | apps/web/src/features/auth/mfa/admin-mfa.css | lines: 6, 7, 8, 9, 10, 11, 14
- DESIGN_SYSTEM | apps/web/src/features/auth/mfa/admin-mfa.css | lines: 1, 3, 17
- LAYOUT | apps/web/src/features/auth/mfa/AdminMfaFlow.tsx | lines: 114
- SHARED_UI | apps/web/src/features/auth/mfa/AdminMfaFlow.tsx | lines: 117, 120, 121, 122, 123, 124, 127, 129, 130, 132
- LAYOUT | apps/web/src/features/auth/mfa/mfa-api.ts | lines: 37, 42
- SHARED_UI | apps/web/src/features/auth/mfa/mfa-api.ts | lines: 20
- SHARED_UI | apps/web/src/features/auth/ResendVerificationForm.tsx | lines: 2, 3, 29, 30
- SHARED_UI | apps/web/src/features/auth/session-manager.ts | lines: 134, 275, 276, 278, 282
- SHARED_UI | apps/web/src/features/community/account-menu.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/community/account-menu.css | lines: 1, 2
- SHARED_UI | apps/web/src/features/community/AccountMenu.tsx | lines: 4, 30, 38
- SHARED_UI | apps/web/src/features/community/AccountName.tsx | lines: 55
- SHARED_UI | apps/web/src/features/community/AdminPostInspection.tsx | lines: 19
- LAYOUT | apps/web/src/features/community/community-header.css | lines: 1, 3, 12, 13, 14, 15, 16, 17, 18, 19, 20, 28
- SHARED_UI | apps/web/src/features/community/community-header.css | lines: 16, 17
- DESIGN_SYSTEM | apps/web/src/features/community/community-header.css | lines: 16, 39, 42, 45
- LAYOUT | apps/web/src/features/community/community-panels.css | lines: 1, 2, 7, 12, 13, 14, 15, 16, 17, 18, 19, 20
- SHARED_UI | apps/web/src/features/community/community-panels.css | lines: 43, 44, 48, 64
- DESIGN_SYSTEM | apps/web/src/features/community/community-panels.css | lines: 3, 4, 19, 23, 41, 46, 51, 52, 53, 68, 72, 98
- LAYOUT | apps/web/src/features/community/CommunityRightSidebar.tsx | lines: 3, 15
- SHARED_UI | apps/web/src/features/community/connection-state.ts | lines: 4
- LAYOUT | apps/web/src/features/community/feed-navigation.css | lines: 1, 2, 3, 4, 11, 16, 17, 18, 19, 20, 21, 23
- SHARED_UI | apps/web/src/features/community/feed-navigation.css | lines: 7, 17, 20, 191, 193, 201, 210, 239, 259, 300, 308, 312
- DESIGN_SYSTEM | apps/web/src/features/community/feed-navigation.css | lines: 7, 9, 14, 15, 16, 17, 18, 19, 20, 21, 26, 43
- LAYOUT | apps/web/src/features/community/feed-refresh.css | lines: 3, 6, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120
- SHARED_UI | apps/web/src/features/community/feed-refresh.css | lines: 1, 7, 49, 50, 52, 53, 54, 59, 60, 61, 63, 79
- DESIGN_SYSTEM | apps/web/src/features/community/feed-refresh.css | lines: 1, 5, 9, 11, 22, 26, 46, 49, 56, 57, 60, 63
- LAYOUT | apps/web/src/features/community/floating-nova.css | lines: 24, 28, 29
- DESIGN_SYSTEM | apps/web/src/features/community/floating-nova.css | lines: 7, 30
- ROUTER | apps/web/src/features/community/FloatingNova.tsx | lines: 6
- LAYOUT | apps/web/src/features/community/FloatingNova.tsx | lines: 20, 24
- SHARED_UI | apps/web/src/features/community/FloatingNova.tsx | lines: 2, 17, 18, 22, 23
- SHARED_UI | apps/web/src/features/community/follow-suggestions.css | lines: 5, 6, 12
- DESIGN_SYSTEM | apps/web/src/features/community/follow-suggestions.css | lines: 5, 10, 11, 12, 13, 14
- SHARED_UI | apps/web/src/features/community/FollowSuggestions.tsx | lines: 3, 4, 78, 80, 81, 86
- LAYOUT | apps/web/src/features/community/header-search.css | lines: 1
- SHARED_UI | apps/web/src/features/community/header-search.css | lines: 6
- DESIGN_SYSTEM | apps/web/src/features/community/header-search.css | lines: 5, 7, 8, 11, 12, 14
- LAYOUT | apps/web/src/features/community/HeaderSearch.tsx | lines: 12, 40
- NAVIGATION | apps/web/src/features/community/HeaderSearch.tsx | lines: 100
- SHARED_UI | apps/web/src/features/community/HeaderSearch.tsx | lines: 52, 117, 118, 121
- SHARED_UI | apps/web/src/features/community/LivePostActions.tsx | lines: 2, 32, 33, 46, 47, 48, 53, 66
- SHARED_UI | apps/web/src/features/community/live-social.css | lines: 1, 3, 18, 19, 21, 22, 23, 25, 26, 30, 31, 32
- DESIGN_SYSTEM | apps/web/src/features/community/live-social.css | lines: 1, 3, 6, 10, 14, 16, 17, 18, 25, 28, 32, 37
- SHARED_UI | apps/web/src/features/community/MemberDiscovery.tsx | lines: 2, 3, 66, 69, 73, 75, 76, 77
- LAYOUT | apps/web/src/features/community/organization-sidebar-fix.css | lines: 1, 88, 128
- DESIGN_SYSTEM | apps/web/src/features/community/organization-sidebar-fix.css | lines: 28, 127
- LAYOUT | apps/web/src/features/community/post-like-people.css | lines: 10, 12, 18
- SHARED_UI | apps/web/src/features/community/post-like-people.css | lines: 7, 8, 12, 17, 18
- DESIGN_SYSTEM | apps/web/src/features/community/post-like-people.css | lines: 9, 11, 12, 13, 14, 18
- LAYOUT | apps/web/src/features/community/PostLikePeople.tsx | lines: 54, 61
- SHARED_UI | apps/web/src/features/community/PostLikePeople.tsx | lines: 30, 32, 34, 44, 47, 53, 54, 58, 60, 61
- SHARED_UI | apps/web/src/features/community/PostLinks.tsx | lines: 59, 60, 134
- LAYOUT | apps/web/src/features/community/post-sharing.css | lines: 3
- SHARED_UI | apps/web/src/features/community/post-sharing.css | lines: 9, 10
- DESIGN_SYSTEM | apps/web/src/features/community/post-sharing.css | lines: 1, 5, 6, 7, 8, 9, 10
- SHARED_UI | apps/web/src/features/community/PostVideo.tsx | lines: 23
- LAYOUT | apps/web/src/features/community/profile-about.css | lines: 1
- SHARED_UI | apps/web/src/features/community/profile-about.css | lines: 1, 4, 15
- DESIGN_SYSTEM | apps/web/src/features/community/profile-about.css | lines: 1, 4
- LAYOUT | apps/web/src/features/community/ProfileAbout.tsx | lines: 70
- SHARED_UI | apps/web/src/features/community/ProfileAbout.tsx | lines: 52, 57, 70, 81, 89
- NAVIGATION | apps/web/src/features/community/ProfileConnections.tsx | lines: 31
- SHARED_UI | apps/web/src/features/community/ProfileConnections.tsx | lines: 3, 4, 19, 40, 46, 47, 52, 55, 56, 73, 74, 75
- SHARED_UI | apps/web/src/features/community/ProfileContactPhone.tsx | lines: 160, 216, 217, 221, 224, 225, 226, 238, 349, 350, 354
- SHARED_UI | apps/web/src/features/community/ProfileDetailEditor.tsx | lines: 93, 107, 120, 130, 236, 254, 256, 274, 276, 295
- LAYOUT | apps/web/src/features/community/profile-gallery.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/community/profile-gallery.css | lines: 6, 9, 12
- SHARED_UI | apps/web/src/features/community/ProfileMediaGallery.tsx | lines: 2, 3, 82, 84, 85, 88, 90, 91, 92, 99, 100, 102
- LAYOUT | apps/web/src/features/community/profile-privacy.css | lines: 2
- SHARED_UI | apps/web/src/features/community/profile-privacy.css | lines: 2
- DESIGN_SYSTEM | apps/web/src/features/community/profile-privacy.css | lines: 2
- LAYOUT | apps/web/src/features/community/ProfilePrivacyPanel.tsx | lines: 106, 112
- SHARED_UI | apps/web/src/features/community/ProfilePrivacyPanel.tsx | lines: 60, 75, 87, 89, 99, 106, 112
- SHARED_UI | apps/web/src/features/community/PublicPostImage.tsx | lines: 2, 10
- SHARED_UI | apps/web/src/features/community/SearchFollowAction.tsx | lines: 2, 46, 47, 54, 55, 56, 58
- SHARED_UI | apps/web/src/features/community/search-state.ts | lines: 18
- LAYOUT | apps/web/src/features/community/SharedPostCard.tsx | lines: 18, 21
- LAYOUT | apps/web/src/features/community/SharePostDialog.tsx | lines: 24, 32
- SHARED_UI | apps/web/src/features/community/SharePostDialog.tsx | lines: 15, 16, 19, 22, 24, 25, 27, 30, 32, 34
- LAYOUT | apps/web/src/features/community/social-layout.css | lines: 2, 3, 4, 12, 14, 15
- SHARED_UI | apps/web/src/features/community/social-layout.css | lines: 7, 9, 12, 13, 14, 15, 18
- DESIGN_SYSTEM | apps/web/src/features/community/social-layout.css | lines: 7, 12, 14, 15, 18, 19
- LAYOUT | apps/web/src/features/community/workspace.css | lines: 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 33, 34
- SHARED_UI | apps/web/src/features/community/workspace.css | lines: 9, 27, 28, 33, 41, 44, 48, 51, 54, 58
- DESIGN_SYSTEM | apps/web/src/features/community/workspace.css | lines: 3, 14, 17, 18, 22, 23, 25, 27, 36, 37, 39, 40
- LAYOUT | apps/web/src/features/community/workspace-api.ts | lines: 77, 78, 80, 83, 95, 176, 177, 178
- LAYOUT | apps/web/src/features/community/WorkspaceFrame.tsx | lines: 1, 12, 13, 16, 26, 29, 35, 41, 54, 57, 58, 62
- NAVIGATION | apps/web/src/features/community/WorkspaceFrame.tsx | lines: 21, 42
- SHARED_UI | apps/web/src/features/community/WorkspaceFrame.tsx | lines: 55
- SHARED_UI | apps/web/src/features/friends/FriendControls.tsx | lines: 1, 2, 10, 18
- SHARED_UI | apps/web/src/features/friends/FriendDirectory.tsx | lines: 1, 9, 10, 22, 23, 24
- LAYOUT | apps/web/src/features/friends/friends.css | lines: 4
- SHARED_UI | apps/web/src/features/friends/friends.css | lines: 1, 4
- DESIGN_SYSTEM | apps/web/src/features/friends/friends.css | lines: 1, 4
- SHARED_UI | apps/web/src/features/friends/friends-navigation.ts | lines: 1, 2, 3, 6, 8, 11, 13, 15
- LAYOUT | apps/web/src/features/friends/friends-workspace.css | lines: 1, 2, 7, 12, 15, 16, 33, 74, 76, 79, 80, 81
- SHARED_UI | apps/web/src/features/friends/friends-workspace.css | lines: 38, 72, 96
- DESIGN_SYSTEM | apps/web/src/features/friends/friends-workspace.css | lines: 19, 24, 25, 31, 35, 36, 46, 68, 73, 75, 78, 84
- SHARED_UI | apps/web/src/features/groups/create-group.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/create-group.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/CreateGroupForm.tsx | lines: 27, 29, 31, 33, 35, 37, 39, 40, 42
- SHARED_UI | apps/web/src/features/groups/group.types.ts | lines: 25
- SHARED_UI | apps/web/src/features/groups/group-admin.types.ts | lines: 5, 7, 8, 12, 18, 19, 23
- LAYOUT | apps/web/src/features/groups/group-admin-api.ts | lines: 90
- SHARED_UI | apps/web/src/features/groups/group-admin-api.ts | lines: 75, 76, 83, 84, 91, 92, 94
- SHARED_UI | apps/web/src/features/groups/group-admin-dashboard.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-admin-dashboard.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/GroupAdminDashboard.tsx | lines: 25, 28, 29, 30, 32
- SHARED_UI | apps/web/src/features/groups/group-administration.css | lines: 6, 7, 8, 10
- DESIGN_SYSTEM | apps/web/src/features/groups/group-administration.css | lines: 4, 10
- SHARED_UI | apps/web/src/features/groups/GroupAdministration.tsx | lines: 18, 38, 53
- SHARED_UI | apps/web/src/features/groups/GroupAdvancedSettings.tsx | lines: 22
- SHARED_UI | apps/web/src/features/groups/group-api.ts | lines: 5, 69
- LAYOUT | apps/web/src/features/groups/group-branding.css | lines: 42, 51, 165, 175, 209, 210, 214
- SHARED_UI | apps/web/src/features/groups/group-branding.css | lines: 9, 11, 16, 21, 38, 42, 51, 57, 69, 75, 118, 151
- DESIGN_SYSTEM | apps/web/src/features/groups/group-branding.css | lines: 8, 16, 53, 65, 107, 204, 215
- LAYOUT | apps/web/src/features/groups/GroupBrandingEditor.tsx | lines: 212, 226, 438, 451, 473
- SHARED_UI | apps/web/src/features/groups/GroupBrandingEditor.tsx | lines: 33, 60, 63, 202, 203, 204, 212, 216, 217, 218, 224, 228
- LAYOUT | apps/web/src/features/groups/GroupCard.tsx | lines: 5, 18, 24, 27
- SHARED_UI | apps/web/src/features/groups/GroupCard.tsx | lines: 26
- SHARED_UI | apps/web/src/features/groups/group-comment-moderation.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-comment-moderation.css | lines: 1
- LAYOUT | apps/web/src/features/groups/GroupCommentModeration.tsx | lines: 64, 130, 137
- SHARED_UI | apps/web/src/features/groups/GroupCommentModeration.tsx | lines: 3, 11, 64, 65, 66, 71, 72, 130, 131, 144, 145, 147
- LAYOUT | apps/web/src/features/groups/group-composer.css | lines: 13, 14, 21
- SHARED_UI | apps/web/src/features/groups/group-composer.css | lines: 12, 14, 21
- DESIGN_SYSTEM | apps/web/src/features/groups/group-composer.css | lines: 7, 8, 9, 11, 12, 19, 21
- LAYOUT | apps/web/src/features/groups/group-composer-v2.css | lines: 13, 14, 15, 28, 31
- SHARED_UI | apps/web/src/features/groups/group-composer-v2.css | lines: 1, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16
- DESIGN_SYSTEM | apps/web/src/features/groups/group-composer-v2.css | lines: 3, 6, 14, 17, 18, 20, 21, 24, 31
- SHARED_UI | apps/web/src/features/groups/group-detail.types.ts | lines: 6
- LAYOUT | apps/web/src/features/groups/group-detail-api.ts | lines: 35, 36, 39
- SHARED_UI | apps/web/src/features/groups/group-detail-api.ts | lines: 7, 52, 53
- LAYOUT | apps/web/src/features/groups/GroupDetailNavigation.tsx | lines: 2
- SHARED_UI | apps/web/src/features/groups/GroupDetailNavigation.tsx | lines: 4, 7, 8, 9, 10, 11, 14, 15
- SHARED_UI | apps/web/src/features/groups/GroupDiscovery.tsx | lines: 30, 31, 35
- LAYOUT | apps/web/src/features/groups/group-feed.css | lines: 1, 3
- SHARED_UI | apps/web/src/features/groups/group-feed.css | lines: 7, 27, 28, 29, 41, 42, 44, 46
- DESIGN_SYSTEM | apps/web/src/features/groups/group-feed.css | lines: 1, 6, 7, 12, 13, 14, 15, 16, 27, 30, 41, 43
- SHARED_UI | apps/web/src/features/groups/GroupFeedVideo.tsx | lines: 120, 129, 130
- SHARED_UI | apps/web/src/features/groups/GroupFilters.tsx | lines: 12, 13, 14, 18, 19, 20
- LAYOUT | apps/web/src/features/groups/group-header.css | lines: 1, 27
- SHARED_UI | apps/web/src/features/groups/group-header.css | lines: 22, 23, 24, 25, 41, 50, 56, 61, 64, 65
- DESIGN_SYSTEM | apps/web/src/features/groups/group-header.css | lines: 4, 9, 10, 14, 17, 22, 25, 36, 37, 42, 44, 53
- LAYOUT | apps/web/src/features/groups/GroupHeader.tsx | lines: 9, 25, 29, 32
- SHARED_UI | apps/web/src/features/groups/GroupHeader.tsx | lines: 45, 52, 59, 66, 67, 70, 75
- SHARED_UI | apps/web/src/features/groups/group-interactions.css | lines: 1, 7, 8, 9, 23, 24, 48, 49, 53
- DESIGN_SYSTEM | apps/web/src/features/groups/group-interactions.css | lines: 1, 5, 7, 11, 19, 20, 22, 30, 33, 35, 36, 39
- SHARED_UI | apps/web/src/features/groups/GroupInvitationPanel.tsx | lines: 58, 61, 62
- SHARED_UI | apps/web/src/features/groups/group-invitations.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-invitations.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/group-invitations-v2.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-invitations-v2.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/GroupInviteManager.tsx | lines: 10, 40, 41, 43, 46
- DESIGN_SYSTEM | apps/web/src/features/groups/group-member-identity.css | lines: 9, 14
- SHARED_UI | apps/web/src/features/groups/group-member-management.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-member-management.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/GroupMemberManagement.tsx | lines: 15, 30, 31, 39, 84, 85, 88, 89, 91, 95
- SHARED_UI | apps/web/src/features/groups/GroupMemberRestrictions.tsx | lines: 16, 17
- SHARED_UI | apps/web/src/features/groups/GroupMembers.tsx | lines: 28, 29, 30, 31, 63, 64, 68
- SHARED_UI | apps/web/src/features/groups/group-member-search.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-member-search.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/GroupMembershipActions.tsx | lines: 12, 13
- DESIGN_SYSTEM | apps/web/src/features/groups/group-members-rules.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/group-members-v2.css | lines: 7, 8
- DESIGN_SYSTEM | apps/web/src/features/groups/group-members-v2.css | lines: 2, 3, 5, 6, 7, 8, 9, 10
- SHARED_UI | apps/web/src/features/groups/GroupMemberTools.tsx | lines: 28, 42
- SHARED_UI | apps/web/src/features/groups/group-moderation-history.css | lines: 8, 18
- DESIGN_SYSTEM | apps/web/src/features/groups/group-moderation-history.css | lines: 5, 7, 11, 13, 14, 18
- LAYOUT | apps/web/src/features/groups/GroupModerationHistory.tsx | lines: 75, 76
- SHARED_UI | apps/web/src/features/groups/GroupModerationHistory.tsx | lines: 76, 78, 79, 89
- SHARED_UI | apps/web/src/features/groups/GroupModerationMedia.tsx | lines: 27
- SHARED_UI | apps/web/src/features/groups/GroupNewsFeed.tsx | lines: 17
- SHARED_UI | apps/web/src/features/groups/GroupNotificationPreference.tsx | lines: 12
- LAYOUT | apps/web/src/features/groups/GroupPostCard.tsx | lines: 14
- SHARED_UI | apps/web/src/features/groups/GroupPostComments.tsx | lines: 8, 22, 24, 25, 26, 28, 29
- LAYOUT | apps/web/src/features/groups/GroupPostComposer.tsx | lines: 1, 45, 78, 89
- SHARED_UI | apps/web/src/features/groups/GroupPostComposer.tsx | lines: 15, 19, 21, 22, 23, 41, 45, 46, 47, 56, 77, 78
- SHARED_UI | apps/web/src/features/groups/group-post-controls.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-post-controls.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/GroupPostInteractions.tsx | lines: 5, 17
- SHARED_UI | apps/web/src/features/groups/GroupPostMedia.tsx | lines: 23
- LAYOUT | apps/web/src/features/groups/group-post-menu.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/group-post-menu.css | lines: 7, 8, 9, 10, 44, 60, 107, 131, 148
- DESIGN_SYSTEM | apps/web/src/features/groups/group-post-menu.css | lines: 7, 9, 40, 55, 76, 89, 95, 103
- SHARED_UI | apps/web/src/features/groups/GroupPostMenu.tsx | lines: 55, 58, 59, 60, 62, 308, 432, 433, 436, 440, 444, 445
- SHARED_UI | apps/web/src/features/groups/group-post-moderation.css | lines: 1, 87
- DESIGN_SYSTEM | apps/web/src/features/groups/group-post-moderation.css | lines: 1, 33, 78
- LAYOUT | apps/web/src/features/groups/GroupPostModeration.tsx | lines: 52
- SHARED_UI | apps/web/src/features/groups/GroupPostModeration.tsx | lines: 52, 53, 69, 71, 97, 123, 128, 129
- LAYOUT | apps/web/src/features/groups/group-reports.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/group-reports.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-reports.css | lines: 1
- LAYOUT | apps/web/src/features/groups/GroupReports.tsx | lines: 30
- SHARED_UI | apps/web/src/features/groups/GroupReports.tsx | lines: 18, 22, 30
- SHARED_UI | apps/web/src/features/groups/group-role-management.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-role-management.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/GroupRoleManagement.tsx | lines: 102, 103, 105, 106, 110
- SHARED_UI | apps/web/src/features/groups/group-role-permissions.css | lines: 1, 2
- DESIGN_SYSTEM | apps/web/src/features/groups/group-role-permissions.css | lines: 1, 2
- SHARED_UI | apps/web/src/features/groups/GroupRolePermissions.tsx | lines: 27
- SHARED_UI | apps/web/src/features/groups/GroupRules.tsx | lines: 22
- SHARED_UI | apps/web/src/features/groups/group-rules-management.css | lines: 1, 3
- DESIGN_SYSTEM | apps/web/src/features/groups/group-rules-management.css | lines: 1, 3
- SHARED_UI | apps/web/src/features/groups/GroupRulesManagement.tsx | lines: 3, 17, 67, 84, 102, 104, 108, 110, 112, 120
- SHARED_UI | apps/web/src/features/groups/groups.css | lines: 1
- SHARED_UI | apps/web/src/features/groups/group-settings.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/group-settings.css | lines: 1, 3
- SHARED_UI | apps/web/src/features/groups/GroupSettings.tsx | lines: 38, 85, 88, 94, 96, 97, 99, 102, 107, 109, 110, 111
- LAYOUT | apps/web/src/features/groups/GroupWorkspaceRails.tsx | lines: 17, 20, 50
- SHARED_UI | apps/web/src/features/groups/GroupWorkspaceRails.tsx | lines: 3, 4, 14, 15, 17, 19, 23, 25, 26, 28, 33, 47
- SHARED_UI | apps/web/src/features/groups/my-groups.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/groups/my-groups.css | lines: 1
- LAYOUT | apps/web/src/features/groups/MyGroups.tsx | lines: 2, 72, 76
- SHARED_UI | apps/web/src/features/groups/MyGroups.tsx | lines: 68, 69, 74, 75, 78
- LAYOUT | apps/web/src/features/messenger/aid-completion.css | lines: 11, 20, 26, 126
- SHARED_UI | apps/web/src/features/messenger/aid-completion.css | lines: 78, 89, 120
- DESIGN_SYSTEM | apps/web/src/features/messenger/aid-completion.css | lines: 8, 27, 31, 57, 70, 125
- SHARED_UI | apps/web/src/features/messenger/ConversationPreferences.tsx | lines: 10
- SHARED_UI | apps/web/src/features/messenger/ConversationSearch.tsx | lines: 10
- SHARED_UI | apps/web/src/features/messenger/floating-chat.css | lines: 6, 11, 12
- DESIGN_SYSTEM | apps/web/src/features/messenger/floating-chat.css | lines: 5, 9, 11, 12, 13
- LAYOUT | apps/web/src/features/messenger/FloatingChat.tsx | lines: 10, 27, 40
- SHARED_UI | apps/web/src/features/messenger/FloatingChat.tsx | lines: 19, 27, 28, 40
- LAYOUT | apps/web/src/features/messenger/ForwardPicker.tsx | lines: 7
- SHARED_UI | apps/web/src/features/messenger/ForwardPicker.tsx | lines: 3, 7
- LAYOUT | apps/web/src/features/messenger/group-chat.css | lines: 1
- SHARED_UI | apps/web/src/features/messenger/group-chat.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/messenger/group-chat.css | lines: 1
- LAYOUT | apps/web/src/features/messenger/GroupChatWorkspace.tsx | lines: 21, 30
- SHARED_UI | apps/web/src/features/messenger/GroupChatWorkspace.tsx | lines: 9, 12, 21, 30, 31
- SHARED_UI | apps/web/src/features/messenger/inbox-preferences.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/messenger/inbox-preferences.css | lines: 1
- LAYOUT | apps/web/src/features/messenger/MessageThread.tsx | lines: 8, 22, 35
- SHARED_UI | apps/web/src/features/messenger/MessageThread.tsx | lines: 21, 22, 98, 103, 104, 105, 106, 107, 108, 109, 110, 114
- LAYOUT | apps/web/src/features/messenger/messenger-aid-agreement.css | lines: 11
- SHARED_UI | apps/web/src/features/messenger/messenger-aid-agreement.css | lines: 169, 188, 189
- DESIGN_SYSTEM | apps/web/src/features/messenger/messenger-aid-agreement.css | lines: 31, 43, 48, 61, 65, 122, 159
- LAYOUT | apps/web/src/features/messenger/MessengerAidCompletion.tsx | lines: 265, 277
- SHARED_UI | apps/web/src/features/messenger/MessengerAidCompletion.tsx | lines: 271, 276, 373, 374, 385, 402, 407, 409, 414, 426, 443, 448
- SHARED_UI | apps/web/src/features/messenger/messenger-aid-context.css | lines: 115
- DESIGN_SYSTEM | apps/web/src/features/messenger/messenger-aid-context.css | lines: 31, 45, 53, 60, 74, 111
- LAYOUT | apps/web/src/features/messenger/MessengerAidContext.tsx | lines: 677
- SHARED_UI | apps/web/src/features/messenger/MessengerAidContext.tsx | lines: 426, 427, 434, 539, 540, 548, 550, 551, 559, 675, 676, 700
- LAYOUT | apps/web/src/features/messenger/MessengerAidHistory.tsx | lines: 194
- SHARED_UI | apps/web/src/features/messenger/MessengerAidHistory.tsx | lines: 192, 193, 210, 226, 227, 232
- SHARED_UI | apps/web/src/features/messenger/messenger-attachment.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/messenger/messenger-attachment.css | lines: 1
- LAYOUT | apps/web/src/features/messenger/MessengerAttachment.tsx | lines: 12, 13, 14
- SHARED_UI | apps/web/src/features/messenger/MessengerAttachment.tsx | lines: 25
- LAYOUT | apps/web/src/features/messenger/messenger-layout.css | lines: 2, 3, 4, 49, 136
- SHARED_UI | apps/web/src/features/messenger/messenger-layout.css | lines: 38, 55, 78, 79, 108, 109, 115, 123, 130, 131, 137, 138
- DESIGN_SYSTEM | apps/web/src/features/messenger/messenger-layout.css | lines: 9, 14, 21, 22, 33, 34, 38, 45, 47, 50, 53, 54
- SHARED_UI | apps/web/src/features/messenger/messenger-requests.css | lines: 1
- NAVIGATION | apps/web/src/features/messenger/MessengerRequests.tsx | lines: 12, 21
- SHARED_UI | apps/web/src/features/messenger/MessengerRequests.tsx | lines: 8, 13, 23
- LAYOUT | apps/web/src/features/messenger/messenger-safety.css | lines: 1
- SHARED_UI | apps/web/src/features/messenger/messenger-safety.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/messenger/messenger-safety.css | lines: 1
- LAYOUT | apps/web/src/features/messenger/MessengerSafety.tsx | lines: 18
- SHARED_UI | apps/web/src/features/messenger/MessengerSafety.tsx | lines: 12, 18, 26
- LAYOUT | apps/web/src/features/messenger/messenger-ui-fix.css | lines: 1, 2, 3, 4, 5, 6, 7, 64, 78, 79, 80, 91
- SHARED_UI | apps/web/src/features/messenger/messenger-ui-fix.css | lines: 26, 59, 60, 63, 75, 76, 80, 100
- DESIGN_SYSTEM | apps/web/src/features/messenger/messenger-ui-fix.css | lines: 51, 79, 80, 86, 87, 88, 89, 90
- NAVIGATION | apps/web/src/features/messenger/StartChatButton.tsx | lines: 14
- SHARED_UI | apps/web/src/features/messenger/StartChatButton.tsx | lines: 8, 15
- SHARED_UI | apps/web/src/features/notifications/NotificationPanel.tsx | lines: 34, 38, 75, 76
- SHARED_UI | apps/web/src/features/notifications/notifications.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/features/notifications/notifications.css | lines: 1
- SHARED_UI | apps/web/src/features/organizations/campaign-contribution.ts | lines: 6, 20, 62, 185
- SHARED_UI | apps/web/src/features/organizations/campaign-draft.api.ts | lines: 4, 30, 31, 40
- SHARED_UI | apps/web/src/features/organizations/organization-draft.api.ts | lines: 5, 27, 28, 29, 30, 52, 53, 54, 58, 59
- LAYOUT | apps/web/src/features/organizations/organization-navigation.css | lines: 1, 170, 180
- SHARED_UI | apps/web/src/features/organizations/organization-navigation.css | lines: 1, 3, 23, 37, 41, 42, 92, 119, 130, 135, 156, 166
- DESIGN_SYSTEM | apps/web/src/features/organizations/organization-navigation.css | lines: 1, 29, 83, 88, 105, 123, 132, 181, 205
- NAVIGATION | apps/web/src/features/organizations/OrganizationNavigation.tsx | lines: 62, 99
- SHARED_UI | apps/web/src/features/organizations/OrganizationNavigation.tsx | lines: 49, 53, 66, 92, 93, 105
- LAYOUT | apps/web/src/layouts/admin-center.css | lines: 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 17
- SHARED_UI | apps/web/src/layouts/admin-center.css | lines: 592, 607, 621, 622, 629, 630, 643, 644, 653, 664, 691, 751
- DESIGN_SYSTEM | apps/web/src/layouts/admin-center.css | lines: 4, 5, 6, 7, 8, 9, 14, 17, 25, 27, 28, 46
- LAYOUT | apps/web/src/layouts/AdminCenterLayout.tsx | lines: 14, 18, 47, 49, 50, 52, 53, 121
- SHARED_UI | apps/web/src/layouts/AdminCenterLayout.tsx | lines: 50
- LAYOUT | apps/web/src/layouts/AdminLayout.tsx | lines: 1, 3, 4
- LAYOUT | apps/web/src/layouts/AuthLayout.tsx | lines: 2, 5, 7, 9, 25, 27
- LAYOUT | apps/web/src/layouts/auth-live.css | lines: 5
- SHARED_UI | apps/web/src/layouts/auth-live.css | lines: 5
- DESIGN_SYSTEM | apps/web/src/layouts/auth-live.css | lines: 4, 5, 6
- LAYOUT | apps/web/src/layouts/CommunityLayout.tsx | lines: 4, 6, 10, 12, 13
- SHARED_UI | apps/web/src/layouts/CommunityLayout.tsx | lines: 2, 3, 7, 13, 15, 16
- LAYOUT | apps/web/src/layouts/layout.css | lines: 3, 17, 21, 36, 44, 85, 86, 98, 99
- SHARED_UI | apps/web/src/layouts/layout.css | lines: 35, 42, 46, 66, 88, 92
- DESIGN_SYSTEM | apps/web/src/layouts/layout.css | lines: 31, 63, 80, 83, 88, 90, 97
- LAYOUT | apps/web/src/layouts/OrganizationLayout.tsx | lines: 2, 4, 5, 6, 7, 10, 18
- SHARED_UI | apps/web/src/layouts/OrganizationLayout.tsx | lines: 1, 14, 15
- LAYOUT | apps/web/src/layouts/WorkspaceShell.tsx | lines: 4, 6, 13, 37, 49, 54, 58, 59, 79, 81, 91, 93
- SHARED_UI | apps/web/src/layouts/WorkspaceShell.tsx | lines: 3, 16, 67, 68, 70, 75, 83, 89, 97, 110, 111, 113
- SHARED_UI | apps/web/src/main.tsx | lines: 6, 8, 12
- LAYOUT | apps/web/src/pages/admin/AdminAccountsWorkspace.tsx | lines: 2, 17, 25
- SHARED_UI | apps/web/src/pages/admin/AdminAccountsWorkspace.tsx | lines: 25
- LAYOUT | apps/web/src/pages/admin/AdminAidManagement.tsx | lines: 505, 509
- SHARED_UI | apps/web/src/pages/admin/AdminAidManagement.tsx | lines: 85, 100, 102, 104, 105, 109, 110, 130, 197, 214, 215, 217
- LAYOUT | apps/web/src/pages/admin/AdminAidMedia.tsx | lines: 29, 30
- SHARED_UI | apps/web/src/pages/admin/AdminAidMedia.tsx | lines: 45, 50, 68, 70, 71, 82, 86, 88, 89
- LAYOUT | apps/web/src/pages/admin/AdminAidMonitor.tsx | lines: 275, 280
- SHARED_UI | apps/web/src/pages/admin/AdminAidMonitor.tsx | lines: 145, 146, 148, 155, 164, 184, 187, 189, 247, 248, 251, 253
- SHARED_UI | apps/web/src/pages/admin/AdminAidReports.tsx | lines: 15, 48, 50, 51, 52, 53, 60, 62, 63, 85, 87
- SHARED_UI | apps/web/src/pages/admin/AdminCampaignEvidenceInspection.tsx | lines: 13
- LAYOUT | apps/web/src/pages/admin/AdminCatalogManagement.tsx | lines: 537, 542
- SHARED_UI | apps/web/src/pages/admin/AdminCatalogManagement.tsx | lines: 229, 230, 231, 234, 264, 273, 277, 280, 281, 283, 316, 330
- LAYOUT | apps/web/src/pages/admin/AdminCommentDirectory.tsx | lines: 80, 92, 528, 545, 641
- SHARED_UI | apps/web/src/pages/admin/AdminCommentDirectory.tsx | lines: 27, 36, 38, 40, 43, 50, 55, 100, 101, 102, 109, 119
- DESIGN_SYSTEM | apps/web/src/pages/admin/admin-evidence-inspection.css | lines: 5
- SHARED_UI | apps/web/src/pages/admin/AdminEvidenceInspection.tsx | lines: 51, 125, 126, 141, 349, 351, 359, 361, 367, 368, 373, 401
- LAYOUT | apps/web/src/pages/admin/AdminGroupManagement.tsx | lines: 219, 231, 463, 502, 633, 642, 670
- SHARED_UI | apps/web/src/pages/admin/AdminGroupManagement.tsx | lines: 70, 93, 99, 101, 103, 104, 108, 136, 144, 206, 239, 240
- LAYOUT | apps/web/src/pages/admin/AdminIntegrationPage.tsx | lines: 2, 8, 9
- SHARED_UI | apps/web/src/pages/admin/AdminIntegrationPage.tsx | lines: 8
- LAYOUT | apps/web/src/pages/admin/AdminLocationActions.tsx | lines: 155, 168, 587, 616, 717, 755
- SHARED_UI | apps/web/src/pages/admin/AdminLocationActions.tsx | lines: 229, 244, 265, 277, 298, 300, 309, 599, 600, 601, 614, 630
- LAYOUT | apps/web/src/pages/admin/admin-location-reviews.css | lines: 13, 14, 199
- SHARED_UI | apps/web/src/pages/admin/admin-location-reviews.css | lines: 16, 114, 136, 147, 171
- DESIGN_SYSTEM | apps/web/src/pages/admin/admin-location-reviews.css | lines: 26, 31, 42, 57, 73, 82, 94, 109, 154, 180, 193
- LAYOUT | apps/web/src/pages/admin/AdminLocationReviews.tsx | lines: 146, 162, 555, 583, 671, 713
- SHARED_UI | apps/web/src/pages/admin/AdminLocationReviews.tsx | lines: 220, 241, 247, 300, 306, 307, 323, 565, 567, 569, 581, 611
- LAYOUT | apps/web/src/pages/admin/AdminLocationVerification.tsx | lines: 522, 538, 579, 601, 622, 646
- SHARED_UI | apps/web/src/pages/admin/AdminLocationVerification.tsx | lines: 292, 310, 322, 325, 326, 327, 331, 335, 336, 337, 341, 344
- LAYOUT | apps/web/src/pages/admin/AdminManagementRoute.tsx | lines: 1, 84, 88
- LAYOUT | apps/web/src/pages/admin/AdminMedia.tsx | lines: 3, 126, 138, 408, 436, 638, 651, 712, 760, 769
- SHARED_UI | apps/web/src/pages/admin/AdminMedia.tsx | lines: 46, 55, 57, 59, 60, 64, 65, 71, 75, 146, 147, 148
- LAYOUT | apps/web/src/pages/admin/admin-messenger-reports.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/admin/admin-messenger-reports.css | lines: 1
- LAYOUT | apps/web/src/pages/admin/AdminMessengerReports.tsx | lines: 27
- SHARED_UI | apps/web/src/pages/admin/AdminMessengerReports.tsx | lines: 27
- LAYOUT | apps/web/src/pages/admin/AdminOrganizationManagement.tsx | lines: 229, 239, 400, 438, 598, 618, 642, 646
- SHARED_UI | apps/web/src/pages/admin/AdminOrganizationManagement.tsx | lines: 92, 119, 124, 126, 128, 131, 149, 216, 245, 246, 248, 249
- LAYOUT | apps/web/src/pages/admin/admin-organization-review.css | lines: 1, 6, 36, 84, 93, 98, 102, 174, 201, 208, 263, 287
- SHARED_UI | apps/web/src/pages/admin/admin-organization-review.css | lines: 1, 185, 187, 197, 201, 208, 279, 287
- DESIGN_SYSTEM | apps/web/src/pages/admin/admin-organization-review.css | lines: 1, 37, 44, 50, 79, 94, 99, 130, 135, 146, 175, 180
- LAYOUT | apps/web/src/pages/admin/AdminOrganizationReviewPage.tsx | lines: 52, 79, 308, 311
- SHARED_UI | apps/web/src/pages/admin/AdminOrganizationReviewPage.tsx | lines: 19, 22, 31, 46, 71, 72, 75, 224, 225, 226, 227, 274
- LAYOUT | apps/web/src/pages/admin/AdminOverview.tsx | lines: 5, 592, 596, 608, 685
- SHARED_UI | apps/web/src/pages/admin/AdminOverview.tsx | lines: 425, 426, 427, 429, 439, 440, 442, 553
- LAYOUT | apps/web/src/pages/admin/AdminQueue.tsx | lines: 9, 42, 47
- SHARED_UI | apps/web/src/pages/admin/AdminQueue.tsx | lines: 14, 27, 28, 29, 30, 31
- SHARED_UI | apps/web/src/pages/admin/AdminReportDirectory.tsx | lines: 12, 24, 27, 43, 44, 45, 46, 53, 57, 64, 69
- LAYOUT | apps/web/src/pages/admin/admin-review-decision.css | lines: 1
- SHARED_UI | apps/web/src/pages/admin/admin-review-decision.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/admin/admin-review-decision.css | lines: 1
- SHARED_UI | apps/web/src/pages/admin/AdminReviewDecisionForm.tsx | lines: 20, 22, 23, 24
- LAYOUT | apps/web/src/pages/admin/AdminRoles.tsx | lines: 4, 54, 66
- SHARED_UI | apps/web/src/pages/admin/AdminRoles.tsx | lines: 38, 47, 55, 60
- LAYOUT | apps/web/src/pages/admin/AdminUserDirectory.tsx | lines: 2, 68, 100
- SHARED_UI | apps/web/src/pages/admin/AdminUserDirectory.tsx | lines: 70, 72, 73, 74, 75, 76, 84, 87, 89, 95
- LAYOUT | apps/web/src/pages/admin/CommunityModerationWorkspace.tsx | lines: 9, 57, 114, 140, 269, 278, 335, 341
- SHARED_UI | apps/web/src/pages/admin/CommunityModerationWorkspace.tsx | lines: 58, 59, 63, 76, 78, 80, 83, 114, 116, 118, 119, 120
- LAYOUT | apps/web/src/pages/admin/OwnAudit.tsx | lines: 2, 29, 45
- SHARED_UI | apps/web/src/pages/admin/OwnAudit.tsx | lines: 30, 33, 34, 35, 36, 39, 40, 41
- NAVIGATION | apps/web/src/pages/auth/AdminMfaPage.tsx | lines: 22, 38
- SHARED_UI | apps/web/src/pages/auth/AdminMfaPage.tsx | lines: 5, 33
- SHARED_UI | apps/web/src/pages/auth/forgot-password-otp.css | lines: 4, 5, 8
- DESIGN_SYSTEM | apps/web/src/pages/auth/forgot-password-otp.css | lines: 3, 4, 7, 8
- LAYOUT | apps/web/src/pages/auth/ForgotPasswordPage.tsx | lines: 81, 85, 93, 97, 125
- SHARED_UI | apps/web/src/pages/auth/ForgotPasswordPage.tsx | lines: 2, 3, 84, 101, 102, 109, 111, 114, 118, 119, 121, 123
- LAYOUT | apps/web/src/pages/auth/LoginPage.tsx | lines: 49, 59, 72
- SHARED_UI | apps/web/src/pages/auth/LoginPage.tsx | lines: 5, 6, 51, 52, 66, 67, 69
- LAYOUT | apps/web/src/pages/auth/RegisterPage.tsx | lines: 39, 43, 55
- NAVIGATION | apps/web/src/pages/auth/RegisterPage.tsx | lines: 30
- SHARED_UI | apps/web/src/pages/auth/RegisterPage.tsx | lines: 2, 3, 47, 48, 49, 50, 51
- LAYOUT | apps/web/src/pages/auth/ResetPasswordPage.tsx | lines: 1, 27, 91
- SHARED_UI | apps/web/src/pages/auth/ResetPasswordPage.tsx | lines: 2, 3, 81, 95, 96, 98
- LAYOUT | apps/web/src/pages/auth/VerifyEmailPage.tsx | lines: 39, 48, 64
- NAVIGATION | apps/web/src/pages/auth/VerifyEmailPage.tsx | lines: 40
- SHARED_UI | apps/web/src/pages/auth/VerifyEmailPage.tsx | lines: 2, 3, 40, 55, 56, 61
- LAYOUT | apps/web/src/pages/community/ActivityReceiptProgress.tsx | lines: 212, 294, 304
- SHARED_UI | apps/web/src/pages/community/AidAreaMap.tsx | lines: 16
- SHARED_UI | apps/web/src/pages/community/aid-composer-v6.css | lines: 41, 50, 64, 97, 98, 114, 127, 128, 242, 257
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-composer-v6.css | lines: 4, 5, 6, 7, 30, 37, 59, 82, 91, 109, 110, 115
- NAVIGATION | apps/web/src/pages/community/AidContactButton.tsx | lines: 10
- SHARED_UI | apps/web/src/pages/community/AidContactButton.tsx | lines: 26, 46
- LAYOUT | apps/web/src/pages/community/aid-editor-v2.css | lines: 1, 9, 14, 17, 23, 37, 44, 937, 944, 950, 958, 962
- SHARED_UI | apps/web/src/pages/community/aid-editor-v2.css | lines: 5, 6, 128, 168, 277, 286, 295, 322, 327, 328, 332, 474
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-editor-v2.css | lines: 4, 5, 6, 45, 52, 59, 63, 86, 92, 118, 124, 130
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-feed-v7.css | lines: 4, 5, 6, 7, 49, 57, 64, 86, 98, 111, 123, 129
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-feed-v8.css | lines: 7, 49
- LAYOUT | apps/web/src/pages/community/aid-management-simple.css | lines: 3, 128, 224, 233
- SHARED_UI | apps/web/src/pages/community/aid-management-simple.css | lines: 98, 111, 123, 154
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-management-simple.css | lines: 33, 38, 49, 62, 69, 74, 93, 102, 119, 137, 141, 145
- LAYOUT | apps/web/src/pages/community/aid-messenger-v2.css | lines: 19, 44, 51, 56, 61, 218, 226, 236, 264, 276, 280, 284
- SHARED_UI | apps/web/src/pages/community/aid-messenger-v2.css | lines: 61, 145, 226, 284, 332, 361, 440, 445, 450, 455
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-messenger-v2.css | lines: 52, 57, 65, 76, 92, 97, 110, 130, 135, 142, 157, 169
- SHARED_UI | apps/web/src/pages/community/aid-owner-v2.css | lines: 71, 72, 150, 178
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-owner-v2.css | lines: 27, 33, 115, 165, 184, 189, 192, 240, 246, 284, 309, 324
- SHARED_UI | apps/web/src/pages/community/aid-proposal-v2.css | lines: 65, 77
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-proposal-v2.css | lines: 14, 21, 44, 51, 60, 95, 100, 122
- LAYOUT | apps/web/src/pages/community/aid-registration-v2.css | lines: 21, 31, 36, 42, 182, 189
- SHARED_UI | apps/web/src/pages/community/aid-registration-v2.css | lines: 42, 87, 88, 126, 147, 148, 169, 205
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-registration-v2.css | lines: 33, 46, 79, 143, 177, 190, 212, 229
- LAYOUT | apps/web/src/pages/community/AidSocialActions.tsx | lines: 30, 34
- SHARED_UI | apps/web/src/pages/community/AidSocialActions.tsx | lines: 31, 33
- LAYOUT | apps/web/src/pages/community/aid-social-feed.css | lines: 67, 136, 149, 188, 424, 430, 459, 464, 498, 504, 526, 604
- SHARED_UI | apps/web/src/pages/community/aid-social-feed.css | lines: 9, 10, 23, 42, 43, 44, 62, 63, 86, 87, 88, 91
- DESIGN_SYSTEM | apps/web/src/pages/community/aid-social-feed.css | lines: 13, 25, 29, 35, 36, 57, 60, 63, 70, 71, 75, 76
- NAVIGATION | apps/web/src/pages/community/CommunityFeedWorkspace.tsx | lines: 22, 106, 127, 163
- SHARED_UI | apps/web/src/pages/community/CommunityFeedWorkspace.tsx | lines: 6, 35, 70, 143, 145, 146, 147, 148, 149, 152, 153, 156
- LAYOUT | apps/web/src/pages/community/community-map-v2.css | lines: 7, 16, 22, 30, 36, 68, 75, 325, 329
- SHARED_UI | apps/web/src/pages/community/community-map-v2.css | lines: 42, 48, 49, 50, 62, 112, 113, 114, 139, 318
- DESIGN_SYSTEM | apps/web/src/pages/community/community-map-v2.css | lines: 18, 25, 32, 38, 58, 102, 108, 125, 186, 197, 202, 224
- LAYOUT | apps/web/src/pages/community/community-map-v3.css | lines: 1, 190
- SHARED_UI | apps/web/src/pages/community/community-map-v3.css | lines: 31, 119
- DESIGN_SYSTEM | apps/web/src/pages/community/community-map-v3.css | lines: 16, 45, 51, 69, 74, 111, 115, 126, 153, 167, 180, 188
- DESIGN_SYSTEM | apps/web/src/pages/community/community-map-v4.css | lines: 25, 30, 43, 69, 73, 78, 93
- LAYOUT | apps/web/src/pages/community/community-map-v5.1.css | lines: 3, 5, 13, 14, 15, 22, 30, 35, 41, 46, 53, 62
- SHARED_UI | apps/web/src/pages/community/community-map-v5.1.css | lines: 46, 53, 92, 93, 240, 308
- DESIGN_SYSTEM | apps/web/src/pages/community/community-map-v5.1.css | lines: 36, 42, 57, 84, 89, 95, 114, 132, 137, 141, 179, 185
- SHARED_UI | apps/web/src/pages/community/community-map-v5.css | lines: 6, 7, 18
- DESIGN_SYSTEM | apps/web/src/pages/community/community-map-v5.css | lines: 21, 33, 39, 45, 59, 68
- SHARED_UI | apps/web/src/pages/community/CommunityPostDetailWorkspace.tsx | lines: 13
- LAYOUT | apps/web/src/pages/community/CommunityReadPage.tsx | lines: 24, 26
- SHARED_UI | apps/web/src/pages/community/CommunityReadPage.tsx | lines: 5, 6, 40, 41, 57, 64, 73, 74, 75, 76, 79
- LAYOUT | apps/web/src/pages/community/community-search.css | lines: 1
- SHARED_UI | apps/web/src/pages/community/community-search.css | lines: 2, 3, 5
- DESIGN_SYSTEM | apps/web/src/pages/community/community-search.css | lines: 2, 3, 5
- NAVIGATION | apps/web/src/pages/community/CommunitySearchWorkspace.tsx | lines: 15, 104, 117, 130
- SHARED_UI | apps/web/src/pages/community/CommunitySearchWorkspace.tsx | lines: 11, 12, 81, 84, 85, 86, 87, 110, 111, 113, 117, 120
- SHARED_UI | apps/web/src/pages/community/connection-management.css | lines: 2, 3, 4, 5, 11, 12
- DESIGN_SYSTEM | apps/web/src/pages/community/connection-management.css | lines: 12
- NAVIGATION | apps/web/src/pages/community/ConnectionManagement.tsx | lines: 13, 96, 99
- SHARED_UI | apps/web/src/pages/community/ConnectionManagement.tsx | lines: 2, 3, 8, 74, 76, 78, 83, 86, 87, 89, 90, 91
- LAYOUT | apps/web/src/pages/community/FriendsPage.tsx | lines: 25, 44, 47
- NAVIGATION | apps/web/src/pages/community/FriendsPage.tsx | lines: 8, 36
- SHARED_UI | apps/web/src/pages/community/FriendsPage.tsx | lines: 5, 23, 27, 37, 38, 41, 43
- LAYOUT | apps/web/src/pages/community/HandoverWorkspace.tsx | lines: 35, 37
- SHARED_UI | apps/web/src/pages/community/HandoverWorkspace.tsx | lines: 38, 39, 40, 41, 45, 46, 54
- SHARED_UI | apps/web/src/pages/community/InteractiveAidMap.tsx | lines: 12, 13, 15, 199, 200, 201, 205, 213, 257, 263, 337, 340
- LAYOUT | apps/web/src/pages/community/location-directory.css | lines: 14, 15, 16, 235, 242, 341, 346, 473, 478, 954, 963, 981
- SHARED_UI | apps/web/src/pages/community/location-directory.css | lines: 50, 51, 115, 131, 135, 251, 263, 639, 653, 679, 1041, 1048
- DESIGN_SYSTEM | apps/web/src/pages/community/location-directory.css | lines: 26, 33, 46, 88, 95, 103, 111, 124, 154, 170, 176, 188
- LAYOUT | apps/web/src/pages/community/LocationDirectory.tsx | lines: 657, 677, 738, 771, 803, 1019, 1059, 1108, 1122
- SHARED_UI | apps/web/src/pages/community/LocationDirectory.tsx | lines: 543, 562, 568, 572, 580, 661, 663, 675, 781, 783, 785, 801
- LAYOUT | apps/web/src/pages/community/MemberProfile.tsx | lines: 104
- NAVIGATION | apps/web/src/pages/community/MemberProfile.tsx | lines: 17, 47, 108, 109, 110, 111, 112, 113, 114, 117, 130
- SHARED_UI | apps/web/src/pages/community/MemberProfile.tsx | lines: 13, 14, 99, 103, 107, 108, 109, 110, 111, 112, 113, 114
- LAYOUT | apps/web/src/pages/community/mutual-aid.css | lines: 1, 4, 60
- SHARED_UI | apps/web/src/pages/community/mutual-aid.css | lines: 5, 6, 14, 22, 23, 24, 31, 32, 62, 66, 68, 70
- DESIGN_SYSTEM | apps/web/src/pages/community/mutual-aid.css | lines: 2, 12, 19, 20, 23, 25, 37, 38, 50, 51, 52, 53
- LAYOUT | apps/web/src/pages/community/MutualAidAttachments.tsx | lines: 18, 19
- SHARED_UI | apps/web/src/pages/community/MutualAidAttachments.tsx | lines: 36, 37
- LAYOUT | apps/web/src/pages/community/MutualAidFormFields.tsx | lines: 82
- SHARED_UI | apps/web/src/pages/community/MutualAidFormFields.tsx | lines: 9, 10, 11, 18, 108, 110
- LAYOUT | apps/web/src/pages/community/mutual-aid-v2.css | lines: 1, 2, 16, 21, 22, 34, 35, 36, 49, 50, 51, 52
- SHARED_UI | apps/web/src/pages/community/mutual-aid-v2.css | lines: 5, 6, 7, 8, 20, 22, 37, 38, 41, 62, 68
- DESIGN_SYSTEM | apps/web/src/pages/community/mutual-aid-v2.css | lines: 4, 10, 19, 20, 22, 24, 31, 36, 52, 58, 64, 68
- LAYOUT | apps/web/src/pages/community/MutualAidWorkspace.tsx | lines: 303, 304, 366, 1005, 1035, 1457, 1495, 1722, 1727, 1742, 2011, 2018
- SHARED_UI | apps/web/src/pages/community/MutualAidWorkspace.tsx | lines: 33, 47, 298, 354, 372, 375, 482, 484, 1023, 1025, 1033, 1049
- LAYOUT | apps/web/src/pages/community/my-activities-dashboard.css | lines: 32
- SHARED_UI | apps/web/src/pages/community/my-activities-dashboard.css | lines: 48, 60, 172
- DESIGN_SYSTEM | apps/web/src/pages/community/my-activities-dashboard.css | lines: 12, 21, 28, 55, 74, 80, 124, 129, 136, 142, 161, 168
- LAYOUT | apps/web/src/pages/community/my-activities-list.css | lines: 407, 414, 420, 553
- SHARED_UI | apps/web/src/pages/community/my-activities-list.css | lines: 163, 311, 344, 378, 434, 446
- DESIGN_SYSTEM | apps/web/src/pages/community/my-activities-list.css | lines: 13, 21, 76, 82, 88, 99, 135, 159, 173, 179, 191, 266
- LAYOUT | apps/web/src/pages/community/my-activities-progress.css | lines: 11, 14, 22, 85, 96, 110, 114
- DESIGN_SYSTEM | apps/web/src/pages/community/my-activities-progress.css | lines: 23, 27, 52, 60, 87, 105
- SHARED_UI | apps/web/src/pages/community/my-activities-v3.css | lines: 12, 26, 31
- DESIGN_SYSTEM | apps/web/src/pages/community/my-activities-v3.css | lines: 19, 60, 65, 72, 85
- SHARED_UI | apps/web/src/pages/community/my-activities-v4.css | lines: 31, 50, 56, 60, 75, 87, 160, 199, 223, 224, 235, 246
- DESIGN_SYSTEM | apps/web/src/pages/community/my-activities-v4.css | lines: 11, 44, 83, 102, 109, 136, 143, 150, 187, 195, 213, 219
- LAYOUT | apps/web/src/pages/community/my-activities-v5.css | lines: 46, 301
- SHARED_UI | apps/web/src/pages/community/my-activities-v5.css | lines: 71, 86, 90, 296
- DESIGN_SYSTEM | apps/web/src/pages/community/my-activities-v5.css | lines: 18, 26, 32, 39, 65, 82, 124, 130, 135, 140, 191, 195
- SHARED_UI | apps/web/src/pages/community/my-activities-v6.css | lines: 56, 70, 110
- DESIGN_SYSTEM | apps/web/src/pages/community/my-activities-v6.css | lines: 18, 24, 43, 47, 122, 126, 134
- LAYOUT | apps/web/src/pages/community/nova-chat.css | lines: 1, 2, 5
- DESIGN_SYSTEM | apps/web/src/pages/community/nova-chat.css | lines: 5, 8
- LAYOUT | apps/web/src/pages/community/NovaChatWorkspace.tsx | lines: 171, 203, 206, 261, 589, 669
- SHARED_UI | apps/web/src/pages/community/NovaChatWorkspace.tsx | lines: 45, 46, 47, 54, 108, 110, 125, 166, 208, 209, 210, 217
- LAYOUT | apps/web/src/pages/community/nova-redesign.css | lines: 1, 28, 32, 33, 34, 38, 42, 337, 631, 642, 651, 661
- SHARED_UI | apps/web/src/pages/community/nova-redesign.css | lines: 32, 34, 38, 42, 104, 118, 204, 222, 227, 323, 331, 429
- DESIGN_SYSTEM | apps/web/src/pages/community/nova-redesign.css | lines: 2, 3, 4, 5, 6, 7, 8, 66, 73, 95, 115, 178
- LAYOUT | apps/web/src/pages/community/personal-profile.css | lines: 2, 62
- SHARED_UI | apps/web/src/pages/community/personal-profile.css | lines: 1, 9, 12, 13, 14, 15, 23, 41, 44, 45, 46, 48
- DESIGN_SYSTEM | apps/web/src/pages/community/personal-profile.css | lines: 1, 6, 10, 13, 19, 26, 28, 31, 32, 36, 40, 45
- LAYOUT | apps/web/src/pages/community/PersonalProfile.tsx | lines: 208
- NAVIGATION | apps/web/src/pages/community/PersonalProfile.tsx | lines: 162, 172, 197
- SHARED_UI | apps/web/src/pages/community/PersonalProfile.tsx | lines: 22, 23, 77, 79, 95, 160, 206, 211, 212, 213, 218, 219
- DESIGN_SYSTEM | apps/web/src/pages/community/public-aid-media.css | lines: 9, 10, 11, 12
- SHARED_UI | apps/web/src/pages/community/PublicAidMedia.tsx | lines: 2, 25
- LAYOUT | apps/web/src/pages/community/VolunteerCenter.tsx | lines: 106
- SHARED_UI | apps/web/src/pages/community/VolunteerCenter.tsx | lines: 35, 36, 37, 39, 109, 110, 112, 113, 118, 119, 120, 121
- SHARED_UI | apps/web/src/pages/community/VolunteerCoordinator.tsx | lines: 32, 33, 38, 49, 64, 67, 68, 69, 70, 73, 74, 75
- SHARED_UI | apps/web/src/pages/community/volunteer-detail.css | lines: 8
- DESIGN_SYSTEM | apps/web/src/pages/community/volunteer-detail.css | lines: 5
- LAYOUT | apps/web/src/pages/dev/components/CollectionExamples.tsx | lines: 24, 25
- SHARED_UI | apps/web/src/pages/dev/components/CollectionExamples.tsx | lines: 2, 4, 5, 6, 15, 18, 32, 33, 50, 54, 56, 57
- LAYOUT | apps/web/src/pages/dev/components/ComponentShowcase.tsx | lines: 26, 29, 30
- SHARED_UI | apps/web/src/pages/dev/components/FeedbackExamples.tsx | lines: 2, 3, 11, 12, 13, 17
- SHARED_UI | apps/web/src/pages/dev/components/FormExamples.tsx | lines: 2, 10, 12, 13, 15, 19
- SHARED_UI | apps/web/src/pages/dev/components/UiExamples.tsx | lines: 2, 11, 12, 13, 14, 15, 16, 18, 22, 23, 24, 25
- LAYOUT | apps/web/src/pages/dev/design-system.css | lines: 5, 6, 7, 15, 18, 25, 104
- SHARED_UI | apps/web/src/pages/dev/design-system.css | lines: 4, 55, 67, 68, 71, 76, 77, 78, 84
- DESIGN_SYSTEM | apps/web/src/pages/dev/design-system.css | lines: 23, 43, 44, 70, 73, 82, 83, 88, 91, 102
- LAYOUT | apps/web/src/pages/dev/DesignSystemPreview.tsx | lines: 9, 54, 60, 61, 156
- SHARED_UI | apps/web/src/pages/dev/DesignSystemPreview.tsx | lines: 128, 129, 134, 135, 136, 139, 152
- LAYOUT | apps/web/src/pages/dev/DevNavigation.tsx | lines: 4
- LAYOUT | apps/web/src/pages/dev/layoutExamples.ts | lines: 2, 40
- LAYOUT | apps/web/src/pages/dev/layout-showcase.css | lines: 4
- LAYOUT | apps/web/src/pages/dev/LayoutShowcase.tsx | lines: 5, 6, 7, 8, 10, 11, 32, 34, 51, 53, 54, 55
- SHARED_UI | apps/web/src/pages/dev/LayoutShowcase.tsx | lines: 2, 3, 33, 46, 49, 81
- SHARED_UI | apps/web/src/pages/errors/ForbiddenPage.tsx | lines: 1, 4
- SHARED_UI | apps/web/src/pages/groups/group-detail.css | lines: 5
- DESIGN_SYSTEM | apps/web/src/pages/groups/group-detail.css | lines: 5
- LAYOUT | apps/web/src/pages/groups/GroupDetailPage.tsx | lines: 11, 21, 91, 93, 98
- SHARED_UI | apps/web/src/pages/groups/GroupDetailPage.tsx | lines: 13, 42, 86, 88, 91, 92, 94, 101
- LAYOUT | apps/web/src/pages/groups/group-list.css | lines: 1, 36, 37, 38
- SHARED_UI | apps/web/src/pages/groups/group-list.css | lines: 7, 8, 9, 10, 13, 14, 20, 21, 22, 37, 41, 42
- DESIGN_SYSTEM | apps/web/src/pages/groups/group-list.css | lines: 4, 5, 9, 18, 19, 21, 32, 33, 34, 35, 37, 38
- LAYOUT | apps/web/src/pages/groups/GroupListPage.tsx | lines: 21
- SHARED_UI | apps/web/src/pages/groups/GroupListPage.tsx | lines: 14, 15, 21, 22
- LAYOUT | apps/web/src/pages/groups/group-responsive.css | lines: 1, 14, 15, 16, 20, 21, 44, 57
- SHARED_UI | apps/web/src/pages/groups/group-responsive.css | lines: 3, 4, 8, 10, 11, 15, 19, 26, 27, 31, 32, 37
- DESIGN_SYSTEM | apps/web/src/pages/groups/group-responsive.css | lines: 19, 22, 23, 40, 66, 68
- LAYOUT | apps/web/src/pages/groups/group-workspace-v2.css | lines: 1, 2, 3, 4, 5, 12, 13, 20, 21
- SHARED_UI | apps/web/src/pages/groups/group-workspace-v2.css | lines: 21, 23
- DESIGN_SYSTEM | apps/web/src/pages/groups/group-workspace-v2.css | lines: 2, 6, 7, 11, 13, 14, 18, 19, 20, 24, 25, 26
- LAYOUT | apps/web/src/pages/home/home-page.css | lines: 1, 12, 13, 21, 25, 97, 98, 99, 100, 101, 102, 103
- SHARED_UI | apps/web/src/pages/home/home-page.css | lines: 5, 6, 39, 105
- DESIGN_SYSTEM | apps/web/src/pages/home/home-page.css | lines: 2, 14, 15, 22, 26, 29, 31, 32, 34, 40, 43, 45
- LAYOUT | apps/web/src/pages/home/HomePage.tsx | lines: 91, 92, 99, 108, 139
- SHARED_UI | apps/web/src/pages/home/HomePage.tsx | lines: 94, 103
- LAYOUT | apps/web/src/pages/messages/MessengerPage.tsx | lines: 21, 58, 90, 92, 98
- SHARED_UI | apps/web/src/pages/messages/MessengerPage.tsx | lines: 20, 58, 59, 61, 62, 65, 67, 76, 91, 94, 98
- LAYOUT | apps/web/src/pages/organizations/campaign-activity.css | lines: 16, 17, 18, 142, 167
- SHARED_UI | apps/web/src/pages/organizations/campaign-activity.css | lines: 42, 54, 61, 122, 232, 251, 267, 276, 282
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-activity.css | lines: 30, 50, 79, 91, 99, 154, 190, 194, 207, 217
- LAYOUT | apps/web/src/pages/organizations/CampaignActivityDrafts.tsx | lines: 209, 214, 290, 308, 350, 363, 383, 399
- SHARED_UI | apps/web/src/pages/organizations/CampaignActivityDrafts.tsx | lines: 218, 219, 226, 228, 229, 236, 240, 263, 294, 296, 306, 316
- SHARED_UI | apps/web/src/pages/organizations/campaign-card-actions.css | lines: 63
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-card-actions.css | lines: 28, 72
- SHARED_UI | apps/web/src/pages/organizations/CampaignCardActions.tsx | lines: 193, 195, 216, 222, 224, 232
- SHARED_UI | apps/web/src/pages/organizations/CampaignContentForm.tsx | lines: 18, 70, 73, 221, 239, 259, 381, 383, 387, 393, 395, 399
- LAYOUT | apps/web/src/pages/organizations/campaign-create-v2.css | lines: 8, 23, 29, 36, 287, 300, 305, 309, 367, 383, 387
- SHARED_UI | apps/web/src/pages/organizations/campaign-create-v2.css | lines: 81, 83, 102, 104, 342
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-create-v2.css | lines: 18, 24, 31, 59, 76, 93, 112, 118, 144, 155, 161, 189
- LAYOUT | apps/web/src/pages/organizations/campaign-demo-donation.css | lines: 291, 542
- SHARED_UI | apps/web/src/pages/organizations/campaign-demo-donation.css | lines: 62, 72, 77, 94, 201, 207, 339, 348, 357, 362, 367, 496
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-demo-donation.css | lines: 19, 31, 68, 110, 115, 141, 181, 188, 197, 241, 262, 284
- LAYOUT | apps/web/src/pages/organizations/CampaignDemoDonation.tsx | lines: 306, 310, 1583, 1596, 1684
- SHARED_UI | apps/web/src/pages/organizations/CampaignDemoDonation.tsx | lines: 31, 312, 316, 332, 351, 353, 359, 434, 436, 438, 446, 448
- LAYOUT | apps/web/src/pages/organizations/CampaignDraftForm.tsx | lines: 269, 298, 302, 803, 843
- SHARED_UI | apps/web/src/pages/organizations/CampaignDraftForm.tsx | lines: 22, 91, 95, 180, 184, 219, 227, 290, 291, 296, 322, 323
- SHARED_UI | apps/web/src/pages/organizations/campaign-evidence-test.css | lines: 1
- SHARED_UI | apps/web/src/pages/organizations/campaign-gallery.css | lines: 60, 72, 76
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-gallery.css | lines: 40, 51, 81
- SHARED_UI | apps/web/src/pages/organizations/CampaignGallery.tsx | lines: 370, 374, 390
- LAYOUT | apps/web/src/pages/organizations/campaign-gallery-manager.css | lines: 8
- SHARED_UI | apps/web/src/pages/organizations/campaign-gallery-manager.css | lines: 66, 79, 91
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-gallery-manager.css | lines: 17, 37, 61, 74, 104
- LAYOUT | apps/web/src/pages/organizations/CampaignGalleryManager.tsx | lines: 439, 453, 480, 488
- SHARED_UI | apps/web/src/pages/organizations/CampaignGalleryManager.tsx | lines: 1, 240, 245, 366, 367, 372, 384, 385, 386, 399, 407, 425
- LAYOUT | apps/web/src/pages/organizations/campaign-management.css | lines: 1, 17, 25, 32, 153
- SHARED_UI | apps/web/src/pages/organizations/campaign-management.css | lines: 1, 39, 48, 59, 100, 102, 120, 122, 142
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-management.css | lines: 1, 27, 34, 76, 96, 129, 138, 147, 154
- LAYOUT | apps/web/src/pages/organizations/CampaignManagementCard.tsx | lines: 549
- SHARED_UI | apps/web/src/pages/organizations/CampaignManagementCard.tsx | lines: 366, 367, 368, 375, 382, 514, 515, 521, 570, 571, 572, 579
- LAYOUT | apps/web/src/pages/organizations/CampaignManagementPage.tsx | lines: 126, 140, 531, 532, 618, 622
- SHARED_UI | apps/web/src/pages/organizations/CampaignManagementPage.tsx | lines: 1, 48, 49, 108, 109, 110, 115, 124, 160, 163, 164, 170
- LAYOUT | apps/web/src/pages/organizations/campaign-management-v2.css | lines: 119
- SHARED_UI | apps/web/src/pages/organizations/campaign-management-v2.css | lines: 132, 143, 171
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-management-v2.css | lines: 36, 57, 63, 85, 95, 109, 115, 139, 163, 175
- SHARED_UI | apps/web/src/pages/organizations/campaign-media-display.css | lines: 34, 46, 103
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-media-display.css | lines: 93, 99, 102
- LAYOUT | apps/web/src/pages/organizations/campaign-media-editor.css | lines: 12, 21, 26
- SHARED_UI | apps/web/src/pages/organizations/campaign-media-editor.css | lines: 118, 132
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-media-editor.css | lines: 23, 28, 71, 76, 81, 109, 151, 155
- LAYOUT | apps/web/src/pages/organizations/CampaignMediaEditor.tsx | lines: 547, 573
- SHARED_UI | apps/web/src/pages/organizations/CampaignMediaEditor.tsx | lines: 497, 523, 525, 535, 557, 559, 561, 571, 589, 591, 593, 599
- SHARED_UI | apps/web/src/pages/organizations/campaign-progress.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-progress.css | lines: 1
- LAYOUT | apps/web/src/pages/organizations/CampaignProgressPage.tsx | lines: 25, 27, 28
- SHARED_UI | apps/web/src/pages/organizations/CampaignProgressPage.tsx | lines: 17, 18, 19, 22, 25, 26, 27
- SHARED_UI | apps/web/src/pages/organizations/campaign-public-view.css | lines: 21, 31, 41, 55, 63, 259, 265, 274, 352
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-public-view.css | lines: 13, 18, 119, 167, 172, 185, 195, 201, 231, 271, 284, 319
- LAYOUT | apps/web/src/pages/organizations/CampaignPublicView.tsx | lines: 238, 240, 395, 407
- SHARED_UI | apps/web/src/pages/organizations/CampaignPublicView.tsx | lines: 248, 256, 268, 270, 276, 292, 293, 296, 305, 308, 383, 389
- LAYOUT | apps/web/src/pages/organizations/CampaignPublishedActivity.tsx | lines: 144, 158, 189, 216
- SHARED_UI | apps/web/src/pages/organizations/CampaignPublishedActivity.tsx | lines: 148, 149, 156
- SHARED_UI | apps/web/src/pages/organizations/campaign-registration.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-registration.css | lines: 1
- LAYOUT | apps/web/src/pages/organizations/CampaignRegistrationPage.tsx | lines: 62, 63
- SHARED_UI | apps/web/src/pages/organizations/CampaignRegistrationPage.tsx | lines: 24, 25, 26, 44, 47, 48, 51, 53, 54, 57, 59, 60
- SHARED_UI | apps/web/src/pages/organizations/CampaignScheduleField.tsx | lines: 11, 101, 122, 138, 140, 156
- SHARED_UI | apps/web/src/pages/organizations/campaign-test-preview.css | lines: 148, 154
- DESIGN_SYSTEM | apps/web/src/pages/organizations/campaign-test-preview.css | lines: 24, 50, 58, 75, 80, 86, 113, 120, 153
- SHARED_UI | apps/web/src/pages/organizations/CampaignTestPreview.tsx | lines: 69, 70, 71, 77, 199, 200, 201, 210
- SHARED_UI | apps/web/src/pages/organizations/CampaignVerificationSubmit.tsx | lines: 122, 123, 124, 129, 161, 162, 163, 168, 172, 173, 174, 180
- SHARED_UI | apps/web/src/pages/organizations/CampaignVolunteerDemo.tsx | lines: 25, 26, 170, 284, 285, 292, 346, 347, 365
- LAYOUT | apps/web/src/pages/organizations/CampaignVolunteerManagement.tsx | lines: 220, 233, 376, 398
- SHARED_UI | apps/web/src/pages/organizations/CampaignVolunteerManagement.tsx | lines: 224, 225, 231, 294, 296, 307, 378, 379, 385, 389, 390, 396
- LAYOUT | apps/web/src/pages/organizations/CampaignVolunteerParticipants.tsx | lines: 141, 158, 211, 236
- SHARED_UI | apps/web/src/pages/organizations/CampaignVolunteerParticipants.tsx | lines: 150, 151, 156, 218, 219, 224, 228, 229, 234
- LAYOUT | apps/web/src/pages/organizations/FollowedOrganizations.tsx | lines: 235, 245
- SHARED_UI | apps/web/src/pages/organizations/FollowedOrganizations.tsx | lines: 265, 275, 280, 299, 300, 306, 372, 373, 382, 394, 397, 398
- SHARED_UI | apps/web/src/pages/organizations/ManagementAction.tsx | lines: 23, 33, 34, 35
- SHARED_UI | apps/web/src/pages/organizations/management-actions.css | lines: 2
- DESIGN_SYSTEM | apps/web/src/pages/organizations/management-actions.css | lines: 2
- LAYOUT | apps/web/src/pages/organizations/organization-action-menu.css | lines: 286, 352
- SHARED_UI | apps/web/src/pages/organizations/organization-action-menu.css | lines: 12, 44, 60, 62, 92, 97, 103, 110, 134, 157, 208, 209
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-action-menu.css | lines: 76, 140, 144, 182, 183, 231, 243, 373, 397, 425
- SHARED_UI | apps/web/src/pages/organizations/OrganizationActionMenu.tsx | lines: 168, 170, 240, 246, 251, 252, 268, 272, 273, 291, 313, 314
- SHARED_UI | apps/web/src/pages/organizations/organization-branding.css | lines: 90, 102
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-branding.css | lines: 18, 28, 57, 106
- SHARED_UI | apps/web/src/pages/organizations/OrganizationBranding.tsx | lines: 188, 200, 202, 205, 211, 212, 215
- SHARED_UI | apps/web/src/pages/organizations/organization-card-actions.css | lines: 62
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-card-actions.css | lines: 26, 67
- SHARED_UI | apps/web/src/pages/organizations/OrganizationCardActions.tsx | lines: 107, 109, 121, 125, 127, 135
- LAYOUT | apps/web/src/pages/organizations/organization-center.css | lines: 1
- SHARED_UI | apps/web/src/pages/organizations/organization-center.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-center.css | lines: 1
- LAYOUT | apps/web/src/pages/organizations/OrganizationCenterPage.tsx | lines: 606, 643, 668, 720
- SHARED_UI | apps/web/src/pages/organizations/OrganizationCenterPage.tsx | lines: 38, 60, 61, 62, 63, 64, 209, 269, 270, 271, 278, 280
- SHARED_UI | apps/web/src/pages/organizations/organization-dashboard.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-dashboard.css | lines: 1
- LAYOUT | apps/web/src/pages/organizations/OrganizationDashboardPage.tsx | lines: 61, 74, 76
- SHARED_UI | apps/web/src/pages/organizations/OrganizationDashboardPage.tsx | lines: 22, 43, 44, 51, 52, 61, 68, 73, 74
- SHARED_UI | apps/web/src/pages/organizations/organization-draft.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-draft.css | lines: 1, 27, 48, 60, 65, 91, 94
- SHARED_UI | apps/web/src/pages/organizations/OrganizationDraftForm.tsx | lines: 169, 187, 193, 424, 428, 450, 451, 452, 457, 475, 479, 501
- LAYOUT | apps/web/src/pages/organizations/OrganizationEvidenceForm.tsx | lines: 191, 220
- SHARED_UI | apps/web/src/pages/organizations/OrganizationEvidenceForm.tsx | lines: 239, 241, 320, 351, 391, 474, 532, 533, 534, 541, 543, 545
- SHARED_UI | apps/web/src/pages/organizations/OrganizationFollow.tsx | lines: 121, 126, 129, 130, 134, 137, 138, 140, 149
- LAYOUT | apps/web/src/pages/organizations/organization-management-center.css | lines: 29
- SHARED_UI | apps/web/src/pages/organizations/organization-management-center.css | lines: 128, 135, 148, 153, 204, 225, 229
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-management-center.css | lines: 16, 77, 87, 118, 125, 141, 172, 178, 209, 216, 222, 231
- LAYOUT | apps/web/src/pages/organizations/OrganizationManagementCenter.tsx | lines: 162, 167, 193, 198, 208, 243, 262, 518, 631
- SHARED_UI | apps/web/src/pages/organizations/OrganizationManagementCenter.tsx | lines: 125, 317, 318, 319, 324, 540, 541, 542, 547, 559, 560, 561
- SHARED_UI | apps/web/src/pages/organizations/organization-membership.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-membership.css | lines: 1
- LAYOUT | apps/web/src/pages/organizations/OrganizationMembershipPage.tsx | lines: 391, 410, 623, 624
- SHARED_UI | apps/web/src/pages/organizations/OrganizationMembershipPage.tsx | lines: 25, 27, 212, 214, 228, 246, 247, 254, 285, 286, 292, 298
- SHARED_UI | apps/web/src/pages/organizations/organization-members-v2.css | lines: 29, 37, 51, 57, 144, 176, 187, 191, 233
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-members-v2.css | lines: 20, 26, 47, 58, 90, 101, 107, 128, 183, 205, 218, 223
- SHARED_UI | apps/web/src/pages/organizations/OrganizationOwnerTools.tsx | lines: 122, 123, 129, 137, 139, 144, 146, 151, 153, 158, 170, 192
- LAYOUT | apps/web/src/pages/organizations/organization-public-v2.css | lines: 152, 156, 229, 1284, 1387, 1412
- SHARED_UI | apps/web/src/pages/organizations/organization-public-v2.css | lines: 48, 57, 67, 75, 308, 309, 330, 331, 374, 376, 385, 593
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-public-v2.css | lines: 2, 3, 4, 18, 22, 25, 27, 44, 129, 142, 154, 161
- SHARED_UI | apps/web/src/pages/organizations/OrganizationQuickCreate.tsx | lines: 153, 154, 155, 165, 237, 238, 239, 244
- SHARED_UI | apps/web/src/pages/organizations/organization-resources.css | lines: 1
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-resources.css | lines: 1
- LAYOUT | apps/web/src/pages/organizations/OrganizationResourcesPage.tsx | lines: 25, 26
- SHARED_UI | apps/web/src/pages/organizations/OrganizationResourcesPage.tsx | lines: 17, 18, 19, 22, 24, 25
- SHARED_UI | apps/web/src/pages/organizations/OrganizationVerificationForm.tsx | lines: 17
- SHARED_UI | apps/web/src/pages/organizations/organization-verification-submit.css | lines: 4, 6
- DESIGN_SYSTEM | apps/web/src/pages/organizations/organization-verification-submit.css | lines: 6
- LAYOUT | apps/web/src/pages/organizations/PublicOrganizationPage.tsx | lines: 596, 631, 1019, 1209, 1293
- SHARED_UI | apps/web/src/pages/organizations/PublicOrganizationPage.tsx | lines: 316, 317, 321, 322, 326, 334, 343, 344, 350, 354, 620, 621
- LAYOUT | apps/web/src/pages/RoutePlaceholder.tsx | lines: 1, 2, 3, 4, 20, 22, 42, 43, 44
- NAVIGATION | apps/web/src/pages/RoutePlaceholder.tsx | lines: 26, 27, 32, 33
- SHARED_UI | apps/web/src/pages/RoutePlaceholder.tsx | lines: 13, 26, 27, 28, 32, 33
- LAYOUT | apps/web/src/pages/settings/SessionManagementPage.tsx | lines: 88, 89
- SHARED_UI | apps/web/src/pages/settings/SessionManagementPage.tsx | lines: 4, 10, 93, 94, 98, 105, 113, 114, 118
- LAYOUT | apps/web/src/routes/access-policy.ts | lines: 36, 46
- LAYOUT | apps/web/src/routes/admin-navigation.ts | lines: 61
- ROUTER | apps/web/src/routes/AppRouter.tsx | lines: 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30
- LAYOUT | apps/web/src/routes/AppRouter.tsx | lines: 6, 15, 59, 82, 83, 84, 85, 86, 87, 105
- NAVIGATION | apps/web/src/routes/AppRouter.tsx | lines: 65
- LAYOUT | apps/web/src/routes/navigation.ts | lines: 1, 20
- NAVIGATION | apps/web/src/routes/ProtectedRoute.tsx | lines: 12
- SHARED_UI | apps/web/src/routes/ProtectedRoute.tsx | lines: 2, 24
- LAYOUT | apps/web/src/routes/return-target.ts | lines: 9
- LAYOUT | apps/web/src/routes/route-config.ts | lines: 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15
- SHARED_UI | apps/web/src/routes/RouteErrorBoundary.tsx | lines: 2, 18
- NAVIGATION | apps/web/src/routes/use-location.ts | lines: 9, 16, 26
- SHARED_UI | apps/web/src/routes/use-location.ts | lines: 20
- LAYOUT | apps/web/src/services/api-error.ts | lines: 78, 185
- LAYOUT | apps/web/src/services/auth.api.ts | lines: 48, 50, 77, 80, 82, 83, 85, 91, 98, 99, 100, 121
- SHARED_UI | apps/web/src/services/auth.api.ts | lines: 249, 256, 257, 258, 270, 277, 289, 296, 308, 311, 312, 314
- LAYOUT | apps/web/src/services/password-reset-otp.api.ts | lines: 8, 14
- LAYOUT | apps/web/src/shared/site-dialog.css | lines: 64, 71, 98
- SHARED_UI | apps/web/src/shared/site-dialog.css | lines: 1, 3, 18, 22, 31, 43, 48, 54, 64, 71, 82, 88
- DESIGN_SYSTEM | apps/web/src/shared/site-dialog.css | lines: 28, 39, 50, 57, 77
- LAYOUT | apps/web/src/shared/site-dialog.ts | lines: 61, 62, 115, 118, 121
- SHARED_UI | apps/web/src/shared/site-dialog.ts | lines: 1, 15, 25, 27, 28, 31, 34, 48, 51, 55, 57, 62
- DESIGN_SYSTEM | apps/web/src/styles/fonts.css | lines: 2, 10, 18, 26, 34
- DESIGN_SYSTEM | apps/web/src/styles/index.css | lines: 1, 8, 41, 58
- SHARED_UI | apps/web/src/styles/shared-components.css | lines: 2, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17
- LAYOUT | apps/web/src/styles/tokens.css | lines: 108
- SHARED_UI | apps/web/src/styles/tokens.css | lines: 54, 110
- DESIGN_SYSTEM | apps/web/src/styles/tokens.css | lines: 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13
- SHARED_UI | apps/web/tests/auth-form.test.mts | lines: 10
- DESIGN_SYSTEM | apps/web/vite.config.ts | lines: 2, 16
- LAYOUT | manifest.json | lines: 8, 23
- SHARED_UI | packages/api-contracts/index.d.ts | lines: 63, 372, 377, 382, 386

## Frontend literal path candidates
- /me/conversations | apps/backend/src/modules/conversations/conversation-http.controller.ts:11
- /me/conversations/:conversationId | apps/backend/src/modules/conversations/conversation-http.controller.ts:12
- /me/conversations | apps/backend/src/modules/conversations/conversation-http.controller.ts:13
- /me/conversations/:conversationId/read | apps/backend/src/modules/conversations/conversation-http.controller.ts:14
- /me/conversations/:conversationId/mute | apps/backend/src/modules/conversations/conversation-http.controller.ts:15
- /me/conversations/:conversationId/leave | apps/backend/src/modules/conversations/conversation-http.controller.ts:16
- /me/conversations/:conversationId/close | apps/backend/src/modules/conversations/conversation-http.controller.ts:17
- /incident-categories | apps/backend/src/modules/incidents/incident-fixture.http.ts:7
- /incidents | apps/backend/src/modules/incidents/incident-fixture.http.ts:7
- /incidents/:incidentId | apps/backend/src/modules/incidents/incident-fixture.http.ts:7
- /me/incidents | apps/backend/src/modules/incidents/incident-fixture.http.ts:7
- /me/incidents | apps/backend/src/modules/incidents/incident-fixture.http.ts:7
- /me/incidents/:incidentId | apps/backend/src/modules/incidents/incident-fixture.http.ts:7
- /incidents/:incidentId/confirmations | apps/backend/src/modules/incidents/incident-moderation.http.ts:6
- /admin/incidents/review/queue | apps/backend/src/modules/incidents/incident-moderation.http.ts:6
- /admin/incidents/:incidentId/decision | apps/backend/src/modules/incidents/incident-moderation.http.ts:6
- /admin/incidents/:incidentId/resolve | apps/backend/src/modules/incidents/incident-moderation.http.ts:6
- /admin/incidents/:incidentId/expire | apps/backend/src/modules/incidents/incident-moderation.http.ts:6
- /admin/incidents/:incidentId/updates | apps/backend/src/modules/incidents/incident-moderation.http.ts:6
- /location-categories | apps/backend/src/modules/locations/location-fixture.http.ts:8
- /locations | apps/backend/src/modules/locations/location-fixture.http.ts:9
- /locations/map-preview | apps/backend/src/modules/locations/location-fixture.http.ts:10
- /locations/:locationId | apps/backend/src/modules/locations/location-fixture.http.ts:11
- /me/location-suggestions | apps/backend/src/modules/locations/location-fixture.http.ts:12
- /me/location-suggestions | apps/backend/src/modules/locations/location-fixture.http.ts:13
- /locations/:locationId/reports | apps/backend/src/modules/locations/location-fixture.http.ts:14
- /me/location-reports | apps/backend/src/modules/locations/location-fixture.http.ts:15
- /admin/location-suggestions/queue | apps/backend/src/modules/locations/location-fixture.http.ts:16
- /admin/location-suggestions/:suggestionId/decision | apps/backend/src/modules/locations/location-fixture.http.ts:17
- /admin/location-reports/queue | apps/backend/src/modules/locations/location-fixture.http.ts:18
- /admin/location-reports/:reportId/decision | apps/backend/src/modules/locations/location-fixture.http.ts:19
- /me/location-suggestions | apps/backend/src/modules/locations/location-suggestion.routes.ts:26
- /admin/message-reports/queue | apps/backend/src/modules/messages/message-http.controller.ts:19
- /admin/message-reports/:reportId/decision | apps/backend/src/modules/messages/message-http.controller.ts:20
- /mutual-aid/:kind/:recordId/interactions | apps/backend/src/modules/mutual-aid/aid-social-interactions.routes.ts:266
- /mutual-aid/:kind/:recordId/attachments | apps/backend/src/modules/mutual-aid/attachments.routes.ts:368
- /me/nova/conversations | apps/backend/src/modules/nova/nova-fixture.http.ts:6
- /me/nova/conversations | apps/backend/src/modules/nova/nova-fixture.http.ts:6
- /me/nova/conversations/:conversationId | apps/backend/src/modules/nova/nova-fixture.http.ts:6
- /me/nova/conversations/:conversationId | apps/backend/src/modules/nova/nova-fixture.http.ts:6
- /me/nova/conversations/:conversationId/messages | apps/backend/src/modules/nova/nova-fixture.http.ts:6
- /me/nova/conversations/:conversationId/messages | apps/backend/src/modules/nova/nova-fixture.http.ts:6
- /me/nova/suggestions | apps/backend/src/modules/nova/nova-fixture.http.ts:6
- /me/organizations/:organizationId/branding/:slot | apps/backend/src/modules/organizations/organization.routes.ts:52
- /organizations | apps/web/src/features/organizations/organization-navigation.ts:4
- /organization-memberships | apps/web/src/features/organizations/organization-navigation.ts:5
- /campaigns | apps/web/src/features/organizations/organization-navigation.ts:6
- /campaign-registrations | apps/web/src/features/organizations/organization-navigation.ts:7
- /organization-resources | apps/web/src/features/organizations/organization-navigation.ts:8
- /campaign-progress | apps/web/src/features/organizations/organization-navigation.ts:9
- /organization-dashboard | apps/web/src/features/organizations/organization-navigation.ts:10
- /admin/organization-review | apps/web/src/features/organizations/organization-navigation.ts:12
- /organizations | apps/web/src/features/organizations/OrganizationNavigation.tsx:22
- /campaigns | apps/web/src/features/organizations/OrganizationNavigation.tsx:26
- /admin/mutual-aid/media | apps/web/src/pages/admin/AdminAidMedia.tsx:8
- /admin/mutual-aid/reports | apps/web/src/pages/admin/AdminAidReports.tsx:10
- /mutual-aid/ | apps/web/src/pages/community/AidSocialActions.tsx:10
- /me/profile | apps/web/src/pages/community/CommunityReadPage.tsx:66
- /mutual-aid/ | apps/web/src/pages/community/MutualAidWorkspace.tsx:4326
- /me/support/requests | apps/web/src/pages/community/MutualAidWorkspace.tsx:6089
- /me/resources | apps/web/src/pages/community/MutualAidWorkspace.tsx:6090
- /me/support/pledges | apps/web/src/pages/community/MutualAidWorkspace.tsx:6091
- /me/resource-requests | apps/web/src/pages/community/MutualAidWorkspace.tsx:6092
- /me/volunteer-registrations | apps/web/src/pages/community/MutualAidWorkspace.tsx:6093
- /support/coordinator/requests | apps/web/src/pages/community/MutualAidWorkspace.tsx:6095
- /support/coordinator/pledges | apps/web/src/pages/community/MutualAidWorkspace.tsx:6096
- /resources/review/registrations | apps/web/src/pages/community/MutualAidWorkspace.tsx:6097
- /resources/review/queue | apps/web/src/pages/community/MutualAidWorkspace.tsx:6098
- /volunteer/registrations/ | apps/web/src/pages/community/VolunteerCoordinator.tsx:17
- /me/organizations/ | apps/web/src/pages/organizations/CampaignActivityDrafts.tsx:85
- /campaigns/ | apps/web/src/pages/organizations/CampaignDemoDonation.tsx:1066
- /campaigns/ | apps/web/src/pages/organizations/CampaignDemoDonation.tsx:1383
- /me/organizations/ | apps/web/src/pages/organizations/CampaignManagementCard.tsx:121
- /campaigns/ | apps/web/src/pages/organizations/CampaignVolunteerDemo.tsx:83
- /me/organizations/ | apps/web/src/pages/organizations/CampaignVolunteerManagement.tsx:101
- /campaigns/ | apps/web/src/pages/organizations/CampaignVolunteerParticipants.tsx:100
- /organizations/ | apps/web/src/pages/organizations/OrganizationFollow.tsx:51
- /me/organizations/ | apps/web/src/pages/organizations/OrganizationOwnerTools.tsx:56

## Classified source references
### apps/backend/.password-reset-cleanup.mts
- SHARED_UI | hits: 2 | first lines: 3, 8
- AUTH_RBAC | hits: 2 | first lines: 12, 13
- PRISMA_DATABASE | hits: 3 | first lines: 1, 7, 8
- TESTS | hits: 1 | first lines: 6

### apps/backend/.password-reset-grants.mts
- PRISMA_DATABASE | hits: 2 | first lines: 1, 3

### apps/backend/package.json
- VALIDATOR | hits: 2 | first lines: 19, 35
- REALTIME | hits: 1 | first lines: 34

### apps/backend/prisma/schema.prisma
- AUTH_RBAC | hits: 33 | first lines: 903, 910, 1149, 1152, 1154, 1155, 1157, 1158, 1169, 1447, 1452, 1460
- MESSENGER_NOTIFICATION | hits: 96 | first lines: 62, 68, 76, 80, 82, 319, 320, 322, 327, 328, 329, 330
- PRISMA_DATABASE | hits: 1 | first lines: 7

### apps/backend/prisma7.config.ts
- PRISMA_DATABASE | hits: 1 | first lines: 18
- PRODUCTION_FLAGS | hits: 1 | first lines: 18

### apps/backend/src/app.ts
- LAYOUT | hits: 5 | first lines: 15, 16, 44, 50, 64
- API_ROUTE | hits: 6 | first lines: 63, 71, 79, 89, 99, 107
- AUTH_RBAC | hits: 5 | first lines: 16, 20, 24, 60, 68
- DEPLOYMENT_STORAGE_EMAIL | hits: 2 | first lines: 50, 54
- ERROR_HANDLING | hits: 2 | first lines: 19, 108

### apps/backend/src/config/allowed-origins.ts
- VALIDATOR | hits: 2 | first lines: 70, 140
- PRODUCTION_FLAGS | hits: 4 | first lines: 11, 20, 120, 141

### apps/backend/src/config/auth.ts
- AUTH_RBAC | hits: 1 | first lines: 44
- PRODUCTION_FLAGS | hits: 3 | first lines: 26, 35, 39
- TESTS | hits: 2 | first lines: 19, 28

### apps/backend/src/config/cors.ts
- LAYOUT | hits: 5 | first lines: 29, 84, 87, 99, 102

### apps/backend/src/config/database.ts
- SHARED_UI | hits: 1 | first lines: 9
- PRISMA_DATABASE | hits: 2 | first lines: 1, 9

### apps/backend/src/config/env.ts
- VALIDATOR | hits: 3 | first lines: 1, 3, 13
- PRISMA_DATABASE | hits: 1 | first lines: 7
- PRODUCTION_FLAGS | hits: 2 | first lines: 4, 13

### apps/backend/src/config/mfa.ts
- AUTH_RBAC | hits: 1 | first lines: 22
- PRODUCTION_FLAGS | hits: 3 | first lines: 23, 30, 79
- ERROR_HANDLING | hits: 13 | first lines: 4, 7, 25, 37, 41, 43, 46, 50, 56, 62, 67, 73
- TESTS | hits: 4 | first lines: 19, 36, 49, 59

### apps/backend/src/config/prisma.ts
- AUTH_RBAC | hits: 1 | first lines: 37
- PRISMA_DATABASE | hits: 10 | first lines: 5, 13, 16, 17, 21, 25, 46, 58, 63, 64
- PRODUCTION_FLAGS | hits: 3 | first lines: 8, 23, 46
- ERROR_HANDLING | hits: 3 | first lines: 10, 17, 57

### apps/backend/src/config/storage.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 47
- PRODUCTION_FLAGS | hits: 6 | first lines: 13, 18, 34, 35, 36, 46
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 15
- TESTS | hits: 4 | first lines: 19, 37, 39, 42

### apps/backend/src/config/trusted-proxy.ts
- LAYOUT | hits: 1 | first lines: 26
- VALIDATOR | hits: 1 | first lines: 51
- PRODUCTION_FLAGS | hits: 2 | first lines: 16, 31

### apps/backend/src/constants/permissions.ts
- VALIDATOR | hits: 1 | first lines: 159
- AUTH_RBAC | hits: 25 | first lines: 2, 5, 74, 77, 78, 98, 101, 102, 134, 137, 138, 141

### apps/backend/src/constants/roles.ts
- VALIDATOR | hits: 1 | first lines: 41

### apps/backend/src/errors/auth.error.ts
- AUTH_RBAC | hits: 1 | first lines: 15

### apps/backend/src/errors/community.error.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 3

### apps/backend/src/integrations/email/email.service.ts
- LAYOUT | hits: 2 | first lines: 94, 170
- SHARED_UI | hits: 6 | first lines: 138, 144, 153, 154, 155, 188
- API_CLIENT | hits: 2 | first lines: 90, 166
- CONTROLLER_SERVICE | hits: 2 | first lines: 4, 252
- AUTH_RBAC | hits: 8 | first lines: 64, 80, 84, 89, 100, 164, 171, 194
- PRODUCTION_FLAGS | hits: 14 | first lines: 21, 33, 34, 36, 37, 39, 57, 58, 78, 79, 80, 81
- DEPLOYMENT_STORAGE_EMAIL | hits: 24 | first lines: 40, 43, 44, 51, 55, 64, 77, 78, 79, 80, 81, 82
- ERROR_HANDLING | hits: 17 | first lines: 3, 6, 25, 49, 55, 59, 86, 109, 110, 119, 125, 145
- TESTS | hits: 7 | first lines: 29, 47, 48, 52, 85, 225, 266

### apps/backend/src/middlewares/authentication.middleware.ts
- LAYOUT | hits: 11 | first lines: 37, 56, 57, 62, 65, 66, 67, 68, 72, 77, 78
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 5, 6
- VALIDATOR | hits: 2 | first lines: 19, 42
- AUTH_RBAC | hits: 24 | first lines: 3, 4, 5, 6, 9, 19, 20, 25, 26, 31, 32, 35

### apps/backend/src/middlewares/authorization.middleware.ts
- LAYOUT | hits: 1 | first lines: 285
- CONTROLLER_SERVICE | hits: 3 | first lines: 27, 31, 40
- VALIDATOR | hits: 8 | first lines: 35, 70, 73, 100, 103, 296, 347, 387
- AUTH_RBAC | hits: 85 | first lines: 18, 19, 22, 23, 34, 36, 39, 40, 51, 100, 103, 104

### apps/backend/src/middlewares/community-error-handler.ts
- LAYOUT | hits: 3 | first lines: 63, 76, 85
- SHARED_UI | hits: 1 | first lines: 35
- VALIDATOR | hits: 1 | first lines: 7
- ERROR_HANDLING | hits: 3 | first lines: 6, 34, 62

### apps/backend/src/middlewares/community-http.middleware.ts
- LAYOUT | hits: 3 | first lines: 28, 34, 35
- CONTROLLER_SERVICE | hits: 1 | first lines: 88
- VALIDATOR | hits: 2 | first lines: 15, 88
- AUTH_RBAC | hits: 8 | first lines: 8, 9, 13, 74, 83, 88, 89, 99
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 68, 78, 80, 94
- TESTS | hits: 1 | first lines: 36

### apps/backend/src/middlewares/community-rate-limit.middleware.ts
- LAYOUT | hits: 3 | first lines: 55, 67, 68
- SHARED_UI | hits: 1 | first lines: 99
- VALIDATOR | hits: 1 | first lines: 72
- AUTH_RBAC | hits: 8 | first lines: 3, 4, 11, 13, 99, 106, 110, 114
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 27, 28, 29, 127, 128, 129
- PRODUCTION_FLAGS | hits: 1 | first lines: 80
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 78

### apps/backend/src/middlewares/error-handler.ts
- LAYOUT | hits: 3 | first lines: 47, 58, 72
- CONTROLLER_SERVICE | hits: 1 | first lines: 15
- AUTH_RBAC | hits: 1 | first lines: 231
- PRODUCTION_FLAGS | hits: 2 | first lines: 157, 254
- ERROR_HANDLING | hits: 7 | first lines: 35, 152, 206, 207, 238, 249, 255
- TESTS | hits: 5 | first lines: 28, 182, 220, 228, 275

### apps/backend/src/middlewares/rate-limit.middleware.ts
- LAYOUT | hits: 4 | first lines: 7, 8, 15, 16

### apps/backend/src/middlewares/security-headers.ts
- LAYOUT | hits: 9 | first lines: 6, 9, 20, 30, 40, 50, 60, 73, 94
- AUTH_RBAC | hits: 1 | first lines: 51
- PRODUCTION_FLAGS | hits: 1 | first lines: 89

### apps/backend/src/modules/admin-dashboard/admin-dashboard.routes.ts
- LAYOUT | hits: 3 | first lines: 20, 36, 42
- API_ROUTE | hits: 3 | first lines: 11, 34, 40
- CONTROLLER_SERVICE | hits: 3 | first lines: 1, 6, 7
- VALIDATOR | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 5 | first lines: 3, 4, 13, 34, 40

### apps/backend/src/modules/admin-dashboard/admin-dashboard.service.ts
- SHARED_UI | hits: 6 | first lines: 43, 47, 51, 58, 113, 119
- AUTH_RBAC | hits: 5 | first lines: 41, 104, 105, 108, 109
- PRISMA_DATABASE | hits: 9 | first lines: 1, 39, 43, 47, 51, 58, 96, 113, 119
- PRODUCTION_FLAGS | hits: 4 | first lines: 12, 21, 24, 78

### apps/backend/src/modules/administration/administration.policy.ts
- SHARED_UI | hits: 1 | first lines: 5
- CONTROLLER_SERVICE | hits: 1 | first lines: 48
- AUTH_RBAC | hits: 20 | first lines: 1, 4, 5, 6, 8, 15, 26, 28, 33, 37, 38, 39
- TESTS | hits: 3 | first lines: 19, 22, 66

### apps/backend/src/modules/administration/administration-analytics.core.ts
- SHARED_UI | hits: 2 | first lines: 31, 35
- AUTH_RBAC | hits: 8 | first lines: 1, 2, 33, 40, 41, 66, 77, 78

### apps/backend/src/modules/administration/administration-analytics.routes.ts
- LAYOUT | hits: 1 | first lines: 8
- API_ROUTE | hits: 1 | first lines: 7
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 3 | first lines: 2, 3, 7

### apps/backend/src/modules/administration/administration-analytics.service.ts
- SHARED_UI | hits: 6 | first lines: 7, 39, 40, 42, 63, 66
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 38
- AUTH_RBAC | hits: 2 | first lines: 5, 61
- PRISMA_DATABASE | hits: 4 | first lines: 1, 39, 42, 59
- PRODUCTION_FLAGS | hits: 7 | first lines: 12, 15, 16, 17, 29, 31, 70

### apps/backend/src/modules/administration/administration-audit.dto.ts
- SHARED_UI | hits: 1 | first lines: 38
- AUTH_RBAC | hits: 5 | first lines: 1, 5, 7, 29, 58
- TESTS | hits: 1 | first lines: 47

### apps/backend/src/modules/administration/administration-operations.core.ts
- SHARED_UI | hits: 1 | first lines: 15
- AUTH_RBAC | hits: 12 | first lines: 1, 3, 9, 10, 11, 12, 15, 19, 54, 58, 60, 62
- REALTIME | hits: 2 | first lines: 39, 42
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 42
- PRODUCTION_FLAGS | hits: 1 | first lines: 51
- TESTS | hits: 1 | first lines: 51

### apps/backend/src/modules/administration/administration-operations.routes.ts
- LAYOUT | hits: 2 | first lines: 8, 11
- API_ROUTE | hits: 2 | first lines: 7, 10
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 4 | first lines: 2, 3, 7, 10

### apps/backend/src/modules/administration/administration-operations.service.ts
- SHARED_UI | hits: 3 | first lines: 11, 12, 16
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 2 | first lines: 5, 16
- PRISMA_DATABASE | hits: 3 | first lines: 1, 11, 15
- PRODUCTION_FLAGS | hits: 2 | first lines: 9, 24

### apps/backend/src/modules/administration/administration-verification.core.ts
- AUTH_RBAC | hits: 8 | first lines: 1, 8, 9, 23, 28, 29, 35, 47
- ERROR_HANDLING | hits: 5 | first lines: 3, 6, 7, 12, 14

### apps/backend/src/modules/administration/administration-verification.routes.ts
- LAYOUT | hits: 1 | first lines: 8
- API_ROUTE | hits: 1 | first lines: 7
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 3 | first lines: 2, 3, 7

### apps/backend/src/modules/administration/administration-verification.service.ts
- SHARED_UI | hits: 1 | first lines: 22
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 2 | first lines: 4, 16
- PRISMA_DATABASE | hits: 2 | first lines: 1, 14
- PRODUCTION_FLAGS | hits: 1 | first lines: 9
- ERROR_HANDLING | hits: 2 | first lines: 6, 28

### apps/backend/src/modules/admin-users/account-action.policy.ts
- AUTH_RBAC | hits: 4 | first lines: 1, 13, 18, 19

### apps/backend/src/modules/admin-users/admin-account-action.service.ts
- SHARED_UI | hits: 24 | first lines: 44, 56, 63, 85, 87, 88, 89, 94, 96, 193, 226, 309
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 6
- VALIDATOR | hits: 2 | first lines: 1, 4
- AUTH_RBAC | hits: 28 | first lines: 5, 10, 18, 51, 66, 79, 80, 84, 144, 216, 217, 226
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 107, 125, 126, 127, 275, 279
- PRISMA_DATABASE | hits: 5 | first lines: 2, 65, 85, 225, 354
- PRODUCTION_FLAGS | hits: 8 | first lines: 24, 27, 28, 39, 55, 73, 98, 365

### apps/backend/src/modules/admin-users/admin-role-revocation.core.ts
- SHARED_UI | hits: 11 | first lines: 16, 17, 21, 22, 23, 49, 56, 63, 64, 67, 71
- AUTH_RBAC | hits: 15 | first lines: 2, 3, 25, 27, 28, 40, 45, 48, 49, 52, 65, 66
- ERROR_HANDLING | hits: 4 | first lines: 8, 9, 10, 12

### apps/backend/src/modules/admin-users/admin-role-revocation.routes.ts
- LAYOUT | hits: 2 | first lines: 9, 13
- API_ROUTE | hits: 2 | first lines: 8, 12
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 6
- VALIDATOR | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 4 | first lines: 2, 3, 8, 12

### apps/backend/src/modules/admin-users/admin-role-revocation.service.ts
- SHARED_UI | hits: 6 | first lines: 47, 49, 50, 79, 84, 85
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 13 | first lines: 5, 7, 36, 38, 40, 42, 43, 77, 79, 80, 81, 84
- PRISMA_DATABASE | hits: 7 | first lines: 1, 36, 45, 47, 57, 72, 79
- PRODUCTION_FLAGS | hits: 7 | first lines: 15, 18, 19, 29, 30, 64, 90
- ERROR_HANDLING | hits: 2 | first lines: 9, 33

### apps/backend/src/modules/admin-users/admin-user-invite.service.ts
- SHARED_UI | hits: 8 | first lines: 53, 58, 80, 81, 83, 84, 89, 102
- CONTROLLER_SERVICE | hits: 4 | first lines: 7, 8, 10, 11
- VALIDATOR | hits: 2 | first lines: 1, 9
- AUTH_RBAC | hits: 9 | first lines: 11, 14, 41, 51, 52, 63, 76, 77, 90
- PRISMA_DATABASE | hits: 2 | first lines: 2, 62
- PRODUCTION_FLAGS | hits: 8 | first lines: 21, 24, 25, 26, 37, 45, 70, 93

### apps/backend/src/modules/admin-users/admin-users.routes.ts
- LAYOUT | hits: 3 | first lines: 11, 16, 19
- API_ROUTE | hits: 4 | first lines: 9, 15, 18, 21
- CONTROLLER_SERVICE | hits: 3 | first lines: 4, 5, 6
- VALIDATOR | hits: 1 | first lines: 7
- AUTH_RBAC | hits: 6 | first lines: 2, 3, 9, 15, 18, 21

### apps/backend/src/modules/admin-users/admin-users.service.ts
- SHARED_UI | hits: 11 | first lines: 33, 34, 52, 60, 61, 68, 70, 71, 125, 127, 128
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 7
- VALIDATOR | hits: 3 | first lines: 1, 5, 57
- AUTH_RBAC | hits: 13 | first lines: 6, 40, 51, 58, 75, 87, 114, 133, 134, 135, 136, 148
- PRISMA_DATABASE | hits: 6 | first lines: 2, 39, 52, 60, 61, 113
- PRODUCTION_FLAGS | hits: 8 | first lines: 23, 24, 44, 81, 102, 118, 142, 155

### apps/backend/src/modules/advanced/advanced.constants.ts
- SHARED_UI | hits: 1 | first lines: 23
- AUTH_RBAC | hits: 2 | first lines: 38, 39
- REALTIME | hits: 1 | first lines: 48
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 3, 4, 5, 25, 47
- PRISMA_DATABASE | hits: 1 | first lines: 2
- PRODUCTION_FLAGS | hits: 2 | first lines: 46, 53

### apps/backend/src/modules/advanced/advanced.contracts.ts
- MESSENGER_NOTIFICATION | hits: 7 | first lines: 2, 7, 8, 9, 10, 20, 21

### apps/backend/src/modules/advanced/advanced.dto.ts
- SHARED_UI | hits: 2 | first lines: 2, 44
- MESSENGER_NOTIFICATION | hits: 13 | first lines: 51, 52, 55, 57, 59, 60, 61, 63, 64, 68, 71, 92
- TESTS | hits: 3 | first lines: 23, 37, 47

### apps/backend/src/modules/advanced/advanced.types.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 30
- VALIDATOR | hits: 1 | first lines: 31
- AUTH_RBAC | hits: 2 | first lines: 2, 25
- MESSENGER_NOTIFICATION | hits: 13 | first lines: 10, 11, 12, 32, 34, 36, 39, 40, 41, 45, 54, 118
- PRODUCTION_FLAGS | hits: 1 | first lines: 24

### apps/backend/src/modules/advanced/advanced.validator.ts
- SHARED_UI | hits: 7 | first lines: 3, 58, 59, 60, 61, 62, 63
- CONTROLLER_SERVICE | hits: 1 | first lines: 19
- VALIDATOR | hits: 1 | first lines: 2
- MESSENGER_NOTIFICATION | hits: 11 | first lines: 3, 12, 13, 16, 17, 20, 25, 26, 27, 58, 59

### apps/backend/src/modules/advanced/advanced-access.policy.ts
- SHARED_UI | hits: 1 | first lines: 3
- CONTROLLER_SERVICE | hits: 2 | first lines: 52, 53
- AUTH_RBAC | hits: 13 | first lines: 5, 13, 14, 15, 30, 32, 33, 54, 58, 77, 92, 93
- REALTIME | hits: 2 | first lines: 86, 98
- MESSENGER_NOTIFICATION | hits: 19 | first lines: 5, 48, 49, 50, 56, 57, 58, 61, 68, 69, 70, 71

### apps/backend/src/modules/advanced/advanced-validation.rules.ts
- SHARED_UI | hits: 3 | first lines: 1, 2, 8
- TESTS | hits: 6 | first lines: 5, 8, 12, 19, 27, 28

### apps/backend/src/modules/appeals/appeal-fixture.service.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 50
- AUTH_RBAC | hits: 17 | first lines: 1, 3, 33, 34, 36, 37, 54, 55, 57, 58, 61, 69
- TESTS | hits: 2 | first lines: 32, 43

### apps/backend/src/modules/audit/own-moderation-audit.service.ts
- SHARED_UI | hits: 4 | first lines: 6, 23, 25, 38
- VALIDATOR | hits: 2 | first lines: 1, 5
- PRISMA_DATABASE | hits: 2 | first lines: 2, 28
- PRODUCTION_FLAGS | hits: 1 | first lines: 19

### apps/backend/src/modules/audit/rbac-audit.service.ts
- SHARED_UI | hits: 20 | first lines: 27, 30, 43, 46, 69, 74, 83, 87, 90, 93, 97, 110
- AUTH_RBAC | hits: 23 | first lines: 10, 11, 14, 22, 23, 43, 46, 53, 55, 57, 59, 104
- PRISMA_DATABASE | hits: 2 | first lines: 67, 108

### apps/backend/src/modules/auth/access-policy.ts
- AUTH_RBAC | hits: 12 | first lines: 2, 8, 17, 18, 22, 23, 24, 25, 26, 32, 33, 38

### apps/backend/src/modules/auth/auth.constants.ts
- AUTH_RBAC | hits: 1 | first lines: 7

### apps/backend/src/modules/auth/auth.controller.ts
- CONTROLLER_SERVICE | hits: 10 | first lines: 12, 16, 19, 22, 29, 68, 71, 92, 95, 102
- ERROR_HANDLING | hits: 2 | first lines: 50, 122

### apps/backend/src/modules/auth/auth.dto.ts
- AUTH_RBAC | hits: 2 | first lines: 40, 47

### apps/backend/src/modules/auth/auth.repository.ts
- SHARED_UI | hits: 13 | first lines: 53, 92, 113, 214, 238, 254, 354, 391, 410, 426, 458, 526
- VALIDATOR | hits: 2 | first lines: 248, 275
- AUTH_RBAC | hits: 1 | first lines: 532
- PRISMA_DATABASE | hits: 9 | first lines: 2, 51, 84, 210, 230, 235, 387, 402, 407

### apps/backend/src/modules/auth/auth.routes.ts
- LAYOUT | hits: 5 | first lines: 123, 125, 150, 533, 540
- API_ROUTE | hits: 15 | first lines: 322, 326, 330, 338, 356, 374, 392, 412, 432, 452, 468, 478
- CONTROLLER_SERVICE | hits: 30 | first lines: 4, 26, 34, 38, 41, 42, 43, 44, 47, 48, 49, 50
- VALIDATOR | hits: 3 | first lines: 18, 133, 546
- AUTH_RBAC | hits: 36 | first lines: 29, 30, 51, 54, 55, 56, 57, 62, 97, 98, 99, 246
- PRODUCTION_FLAGS | hits: 1 | first lines: 703
- ERROR_HANDLING | hits: 5 | first lines: 25, 521, 595, 706, 733

### apps/backend/src/modules/auth/auth.service.ts
- SHARED_UI | hits: 13 | first lines: 14, 15, 16, 68, 71, 73, 150, 153, 155, 189, 192, 194
- CONTROLLER_SERVICE | hits: 2 | first lines: 11, 24
- VALIDATOR | hits: 10 | first lines: 14, 15, 16, 17, 71, 73, 153, 155, 192, 194

### apps/backend/src/modules/auth/auth.types.ts
- AUTH_RBAC | hits: 3 | first lines: 1, 3, 6
- PRISMA_DATABASE | hits: 1 | first lines: 18

### apps/backend/src/modules/auth/auth.validator.ts
- SHARED_UI | hits: 13 | first lines: 55, 56, 58, 80, 81, 83, 96, 97, 99, 146, 149, 150
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- VALIDATOR | hits: 8 | first lines: 2, 5, 38, 55, 80, 96, 146, 149

### apps/backend/src/modules/auth/login.repository.ts
- SHARED_UI | hits: 10 | first lines: 53, 67, 85, 90, 97, 99, 116, 123, 126, 133
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 34 | first lines: 5, 7, 11, 19, 21, 22, 33, 36, 43, 45, 46, 71
- PRISMA_DATABASE | hits: 5 | first lines: 1, 51, 62, 83, 84

### apps/backend/src/modules/auth/login.service.ts
- SHARED_UI | hits: 9 | first lines: 20, 67, 70, 71, 218, 246, 457, 464, 468
- CONTROLLER_SERVICE | hits: 9 | first lines: 12, 17, 25, 32, 36, 116, 121, 214, 453
- VALIDATOR | hits: 8 | first lines: 20, 21, 67, 70, 71, 218, 464, 468
- AUTH_RBAC | hits: 25 | first lines: 15, 16, 29, 31, 62, 301, 314, 316, 318, 321, 328, 337

### apps/backend/src/modules/auth/mfa/admin-provision.controller.ts
- SHARED_UI | hits: 11 | first lines: 24, 28, 34, 36, 37, 46, 60, 67, 68, 74, 75
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 9, 16
- VALIDATOR | hits: 2 | first lines: 2, 13
- AUTH_RBAC | hits: 11 | first lines: 3, 6, 8, 18, 20, 22, 31, 33, 68, 69, 70
- PRISMA_DATABASE | hits: 4 | first lines: 4, 23, 28, 68

### apps/backend/src/modules/auth/mfa/mfa.constants.ts
- AUTH_RBAC | hits: 1 | first lines: 19

### apps/backend/src/modules/auth/mfa/mfa.controller.ts
- CONTROLLER_SERVICE | hits: 10 | first lines: 4, 5, 6, 7, 10, 15, 20, 25, 36, 41
- AUTH_RBAC | hits: 5 | first lines: 3, 6, 32, 33, 34

### apps/backend/src/modules/auth/mfa/mfa.repository.ts
- SHARED_UI | hits: 30 | first lines: 29, 31, 32, 36, 37, 40, 48, 99, 109, 122, 138, 174
- CONTROLLER_SERVICE | hits: 13 | first lines: 2, 3, 4, 14, 15, 17, 84, 129, 374, 377, 392, 393
- AUTH_RBAC | hits: 43 | first lines: 2, 3, 10, 17, 18, 48, 49, 86, 93, 106, 120, 121
- PRISMA_DATABASE | hits: 11 | first lines: 5, 31, 36, 40, 89, 107, 122, 377, 380, 381, 391
- PRODUCTION_FLAGS | hits: 2 | first lines: 397, 400
- TESTS | hits: 3 | first lines: 184, 196, 260

### apps/backend/src/modules/auth/mfa/mfa.routes.ts
- LAYOUT | hits: 7 | first lines: 31, 47, 80, 81, 82, 84, 110
- SHARED_UI | hits: 1 | first lines: 89
- API_ROUTE | hits: 13 | first lines: 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 77
- CONTROLLER_SERVICE | hits: 13 | first lines: 2, 10, 13, 14, 15, 16, 69, 70, 71, 72, 73, 74
- VALIDATOR | hits: 2 | first lines: 6, 33
- AUTH_RBAC | hits: 3 | first lines: 1, 11, 75
- PRODUCTION_FLAGS | hits: 1 | first lines: 42
- ERROR_HANDLING | hits: 2 | first lines: 8, 87

### apps/backend/src/modules/auth/mfa/mfa-bootstrap.service.ts
- SHARED_UI | hits: 3 | first lines: 17, 23, 25
- CONTROLLER_SERVICE | hits: 4 | first lines: 2, 3, 8, 9
- AUTH_RBAC | hits: 1 | first lines: 6

### apps/backend/src/modules/auth/mfa/mfa-crypto.service.ts
- AUTH_RBAC | hits: 1 | first lines: 87
- TESTS | hits: 1 | first lines: 104

### apps/backend/src/modules/auth/mfa/mfa-email.config.ts
- VALIDATOR | hits: 2 | first lines: 30, 38
- PRODUCTION_FLAGS | hits: 6 | first lines: 7, 11, 15, 21, 24, 49
- DEPLOYMENT_STORAGE_EMAIL | hits: 7 | first lines: 32, 36, 41, 42, 43, 44, 60
- ERROR_HANDLING | hits: 4 | first lines: 1, 33, 52, 65
- TESTS | hits: 1 | first lines: 32

### apps/backend/src/modules/auth/mfa/mfa-enrollment.service.ts
- SHARED_UI | hits: 8 | first lines: 114, 115, 116, 120, 134, 135, 136, 140
- CONTROLLER_SERVICE | hits: 20 | first lines: 5, 7, 8, 10, 11, 18, 32, 33, 35, 40, 43, 45
- VALIDATOR | hits: 4 | first lines: 1, 4, 14, 16
- AUTH_RBAC | hits: 3 | first lines: 33, 111, 121
- ERROR_HANDLING | hits: 2 | first lines: 56, 95

### apps/backend/src/modules/auth/mfa/mfa-login.dto.ts
- AUTH_RBAC | hits: 1 | first lines: 2

### apps/backend/src/modules/auth/mfa/mfa-login.service.ts
- SHARED_UI | hits: 4 | first lines: 20, 21, 22, 30
- CONTROLLER_SERVICE | hits: 8 | first lines: 3, 5, 6, 7, 25, 27, 28, 30
- VALIDATOR | hits: 2 | first lines: 8, 20
- AUTH_RBAC | hits: 4 | first lines: 13, 15, 48, 50

### apps/backend/src/modules/auth/mfa/mfa-login.validator.ts
- SHARED_UI | hits: 4 | first lines: 21, 22, 24, 27
- CONTROLLER_SERVICE | hits: 1 | first lines: 14
- VALIDATOR | hits: 5 | first lines: 1, 2, 16, 24, 27
- AUTH_RBAC | hits: 1 | first lines: 14
- TESTS | hits: 1 | first lines: 9

### apps/backend/src/modules/auth/mfa/mfa-password.service.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 4, 17

### apps/backend/src/modules/auth/mfa/mfa-recovery.dto.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 1

### apps/backend/src/modules/auth/mfa/mfa-recovery.service.ts
- SHARED_UI | hits: 7 | first lines: 12, 13, 14, 37, 38, 44, 48
- CONTROLLER_SERVICE | hits: 13 | first lines: 2, 3, 4, 5, 16, 17, 18, 41, 42, 44, 48, 50
- VALIDATOR | hits: 3 | first lines: 6, 12, 37
- AUTH_RBAC | hits: 4 | first lines: 5, 9, 32, 53

### apps/backend/src/modules/auth/mfa/mfa-recovery.validator.ts
- SHARED_UI | hits: 4 | first lines: 15, 16, 18, 22
- VALIDATOR | hits: 6 | first lines: 1, 2, 4, 9, 18, 22

### apps/backend/src/modules/auth/mfa/mfa-session.service.ts
- SHARED_UI | hits: 3 | first lines: 14, 16, 25
- CONTROLLER_SERVICE | hits: 5 | first lines: 4, 5, 7, 8, 24
- VALIDATOR | hits: 2 | first lines: 6, 14
- AUTH_RBAC | hits: 8 | first lines: 4, 10, 18, 25, 27, 30, 32, 33

### apps/backend/src/modules/auth/mfa/mfa-session-assurance.ts
- SHARED_UI | hits: 1 | first lines: 26
- AUTH_RBAC | hits: 10 | first lines: 5, 14, 16, 17, 18, 19, 20, 21, 23, 26
- PRISMA_DATABASE | hits: 1 | first lines: 16
- ERROR_HANDLING | hits: 2 | first lines: 1, 41

### apps/backend/src/modules/auth/mfa/mfa-totp.service.ts
- SHARED_UI | hits: 1 | first lines: 26
- CONTROLLER_SERVICE | hits: 3 | first lines: 4, 48, 75
- AUTH_RBAC | hits: 1 | first lines: 74
- TESTS | hits: 2 | first lines: 57, 79

### apps/backend/src/modules/auth/password.service.ts
- VALIDATOR | hits: 2 | first lines: 5, 23

### apps/backend/src/modules/auth/password-reset.controller.ts
- LAYOUT | hits: 2 | first lines: 16, 28
- CONTROLLER_SERVICE | hits: 8 | first lines: 2, 3, 5, 7, 11, 13, 24, 25

### apps/backend/src/modules/auth/password-reset.repository.ts
- SHARED_UI | hits: 17 | first lines: 18, 21, 23, 29, 35, 42, 50, 58, 64, 65, 74, 80
- CONTROLLER_SERVICE | hits: 1 | first lines: 14
- AUTH_RBAC | hits: 6 | first lines: 79, 80, 81, 82, 83, 87
- PRISMA_DATABASE | hits: 12 | first lines: 1, 2, 10, 20, 21, 41, 42, 63, 64, 80, 96, 97

### apps/backend/src/modules/auth/password-reset.service.ts
- SHARED_UI | hits: 6 | first lines: 76, 77, 102, 103, 118, 119
- CONTROLLER_SERVICE | hits: 15 | first lines: 4, 5, 6, 8, 9, 11, 18, 24, 25, 51, 58, 111
- VALIDATOR | hits: 4 | first lines: 10, 77, 103, 119

### apps/backend/src/modules/auth/password-reset.validator.ts
- SHARED_UI | hits: 6 | first lines: 14, 15, 18, 19, 27, 28
- VALIDATOR | hits: 8 | first lines: 1, 2, 5, 9, 14, 18, 22, 27

### apps/backend/src/modules/auth/session.controller.ts
- LAYOUT | hits: 6 | first lines: 74, 79, 110, 178, 244, 289
- CONTROLLER_SERVICE | hits: 11 | first lines: 23, 27, 31, 36, 96, 99, 167, 170, 233, 236, 281
- VALIDATOR | hits: 2 | first lines: 7, 49
- AUTH_RBAC | hits: 14 | first lines: 18, 19, 34, 35, 36, 42, 131, 197, 201, 260, 278, 295

### apps/backend/src/modules/auth/session.repository.ts
- SHARED_UI | hits: 17 | first lines: 108, 134, 136, 139, 141, 229, 230, 237, 238, 246, 316, 335
- CONTROLLER_SERVICE | hits: 1 | first lines: 8
- VALIDATOR | hits: 2 | first lines: 324, 491
- AUTH_RBAC | hits: 129 | first lines: 2, 15, 20, 23, 25, 26, 33, 34, 36, 37, 41, 44
- PRISMA_DATABASE | hits: 15 | first lines: 3, 95, 206, 215, 223, 229, 230, 237, 238, 265, 328, 362
- PRODUCTION_FLAGS | hits: 1 | first lines: 366
- ERROR_HANDLING | hits: 2 | first lines: 6, 60

### apps/backend/src/modules/auth/session.service.ts
- SHARED_UI | hits: 8 | first lines: 87, 90, 95, 156, 164, 326, 332, 338
- CONTROLLER_SERVICE | hits: 4 | first lines: 17, 23, 27, 31
- VALIDATOR | hits: 5 | first lines: 83, 86, 124, 160, 164
- AUTH_RBAC | hits: 58 | first lines: 12, 13, 14, 15, 16, 20, 21, 22, 23, 26, 27, 30

### apps/backend/src/modules/auth/session-http.middleware.ts
- LAYOUT | hits: 20 | first lines: 31, 41, 44, 154, 155, 158, 162, 164, 165, 181, 276, 281
- API_CLIENT | hits: 1 | first lines: 29
- VALIDATOR | hits: 2 | first lines: 158, 412
- AUTH_RBAC | hits: 7 | first lines: 38, 41, 44, 314, 334, 340, 345

### apps/backend/src/modules/auth/session-logout.repository.ts
- SHARED_UI | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 3
- AUTH_RBAC | hits: 5 | first lines: 3, 5, 8, 12, 14
- PRISMA_DATABASE | hits: 2 | first lines: 1, 8

### apps/backend/src/modules/auth/session-management.controller.ts
- LAYOUT | hits: 3 | first lines: 21, 36, 53
- CONTROLLER_SERVICE | hits: 4 | first lines: 10, 15, 30, 47
- VALIDATOR | hits: 2 | first lines: 2, 13
- AUTH_RBAC | hits: 15 | first lines: 4, 5, 7, 8, 9, 10, 15, 22, 23, 30, 37, 39

### apps/backend/src/modules/auth/session-management.dto.ts
- AUTH_RBAC | hits: 6 | first lines: 4, 9, 10, 11, 12, 13

### apps/backend/src/modules/auth/session-management.repository.ts
- SHARED_UI | hits: 3 | first lines: 60, 138, 183
- CONTROLLER_SERVICE | hits: 2 | first lines: 10, 20
- AUTH_RBAC | hits: 57 | first lines: 6, 8, 9, 10, 13, 14, 15, 16, 17, 23, 24, 25
- PRISMA_DATABASE | hits: 5 | first lines: 1, 39, 97, 122, 163

### apps/backend/src/modules/auth/session-management.service.ts
- SHARED_UI | hits: 4 | first lines: 35, 37, 46, 48
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 15
- VALIDATOR | hits: 5 | first lines: 8, 9, 10, 37, 48
- AUTH_RBAC | hits: 38 | first lines: 2, 4, 5, 6, 8, 9, 10, 12, 13, 14, 15, 17

### apps/backend/src/modules/auth/session-management.validator.ts
- SHARED_UI | hits: 4 | first lines: 96, 99, 107, 110
- VALIDATOR | hits: 6 | first lines: 2, 83, 92, 95, 103, 106
- AUTH_RBAC | hits: 19 | first lines: 5, 6, 9, 12, 19, 23, 26, 38, 74, 79, 82, 87

### apps/backend/src/modules/auth/token.service.ts
- SHARED_UI | hits: 16 | first lines: 96, 97, 100, 102, 104, 107, 116, 117, 120, 122, 125, 134
- VALIDATOR | hits: 13 | first lines: 59, 92, 112, 130, 158, 216, 256, 289, 304, 319, 338, 360
- AUTH_RBAC | hits: 25 | first lines: 25, 26, 36, 38, 40, 80, 95, 105, 115, 123, 141, 151
- TESTS | hits: 4 | first lines: 69, 107, 125, 143

### apps/backend/src/modules/blocks/block.authorization.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- AUTH_RBAC | hits: 5 | first lines: 2, 6, 12, 19, 29

### apps/backend/src/modules/blocks/block.repository.ts
- SHARED_UI | hits: 5 | first lines: 17, 31, 46, 81, 105
- CONTROLLER_SERVICE | hits: 6 | first lines: 9, 10, 21, 61, 64, 70
- AUTH_RBAC | hits: 11 | first lines: 9, 10, 12, 21, 25, 40, 54, 68, 76, 91, 111
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 1, 74, 103, 107
- PRISMA_DATABASE | hits: 4 | first lines: 5, 15, 67, 80
- PRODUCTION_FLAGS | hits: 2 | first lines: 78, 114

### apps/backend/src/modules/blocks/block.service.ts
- SHARED_UI | hits: 6 | first lines: 10, 11, 16, 17, 24, 25
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 7
- VALIDATOR | hits: 2 | first lines: 5, 11

### apps/backend/src/modules/blocks/block-error.policy.ts
- PRISMA_DATABASE | hits: 1 | first lines: 2
- ERROR_HANDLING | hits: 3 | first lines: 2, 6, 7

### apps/backend/src/modules/blocks/block-write.config.ts
- PRODUCTION_FLAGS | hits: 4 | first lines: 9, 12, 19, 20

### apps/backend/src/modules/campaigns/campaign.dto.ts
- AUTH_RBAC | hits: 1 | first lines: 8

### apps/backend/src/modules/campaigns/campaign.policy.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 11

### apps/backend/src/modules/campaigns/campaign.repository.ts
- SHARED_UI | hits: 5 | first lines: 9, 12, 21, 22, 37
- CONTROLLER_SERVICE | hits: 2 | first lines: 3, 4
- PRISMA_DATABASE | hits: 6 | first lines: 9, 10, 18, 36, 41, 43
- PRODUCTION_FLAGS | hits: 1 | first lines: 26

### apps/backend/src/modules/campaigns/campaign.routes.ts
- LAYOUT | hits: 7 | first lines: 88, 364, 392, 456, 545, 559, 622
- API_ROUTE | hits: 40 | first lines: 93, 103, 115, 127, 138, 153, 164, 180, 198, 236, 256, 282
- CONTROLLER_SERVICE | hits: 15 | first lines: 1, 2, 12, 30, 38, 41, 42, 47, 52, 56, 60, 64
- VALIDATOR | hits: 2 | first lines: 62, 63
- AUTH_RBAC | hits: 8 | first lines: 58, 81, 82, 215, 315, 354, 355, 356
- REALTIME | hits: 3 | first lines: 1, 196, 203
- PRODUCTION_FLAGS | hits: 21 | first lines: 72, 75, 76, 77, 78, 178, 196, 220, 221, 222, 223, 224

### apps/backend/src/modules/campaigns/campaign.service.ts
- SHARED_UI | hits: 9 | first lines: 21, 27, 31, 59, 60, 63, 96, 97, 100
- CONTROLLER_SERVICE | hits: 3 | first lines: 10, 14, 19
- VALIDATOR | hits: 2 | first lines: 15, 16
- PRISMA_DATABASE | hits: 3 | first lines: 30, 31, 67
- TESTS | hits: 1 | first lines: 33

### apps/backend/src/modules/campaigns/campaign.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/campaigns/campaign-activity-draft.service.ts
- SHARED_UI | hits: 15 | first lines: 98, 122, 127, 140, 144, 167, 219, 223, 245, 295, 299, 320
- CONTROLLER_SERVICE | hits: 3 | first lines: 20, 23, 31
- VALIDATOR | hits: 2 | first lines: 3, 34
- REALTIME | hits: 8 | first lines: 40, 192, 233, 252, 279, 348, 390, 402
- PRISMA_DATABASE | hits: 4 | first lines: 59, 97, 255, 405
- PRODUCTION_FLAGS | hits: 1 | first lines: 66

### apps/backend/src/modules/campaigns/campaign-category.service.ts
- SHARED_UI | hits: 3 | first lines: 8, 9, 11
- CONTROLLER_SERVICE | hits: 1 | first lines: 2
- VALIDATOR | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 1 | first lines: 7

### apps/backend/src/modules/campaigns/campaign-content.service.ts
- SHARED_UI | hits: 4 | first lines: 63, 69, 87, 120
- CONTROLLER_SERVICE | hits: 3 | first lines: 14, 20, 27
- VALIDATOR | hits: 2 | first lines: 3, 17
- PRISMA_DATABASE | hits: 2 | first lines: 84, 196
- PRODUCTION_FLAGS | hits: 1 | first lines: 141

### apps/backend/src/modules/campaigns/campaign-contribution.policy.ts
- SHARED_UI | hits: 11 | first lines: 46, 50, 51, 53, 86, 89, 93, 95, 107, 111, 113
- VALIDATOR | hits: 1 | first lines: 1

### apps/backend/src/modules/campaigns/campaign-contribution.repository.ts
- SHARED_UI | hits: 9 | first lines: 37, 112, 130, 151, 155, 167, 177, 211, 235
- CONTROLLER_SERVICE | hits: 2 | first lines: 87, 88
- AUTH_RBAC | hits: 2 | first lines: 88, 140
- PRISMA_DATABASE | hits: 2 | first lines: 15, 36

### apps/backend/src/modules/campaigns/campaign-delete.service.ts
- SHARED_UI | hits: 10 | first lines: 34, 38, 61, 92, 94, 99, 104, 109, 114, 138
- CONTROLLER_SERVICE | hits: 1 | first lines: 18
- VALIDATOR | hits: 1 | first lines: 3
- AUTH_RBAC | hits: 1 | first lines: 51
- PRISMA_DATABASE | hits: 7 | first lines: 57, 88, 130, 208, 216, 234, 256

### apps/backend/src/modules/campaigns/campaign-draft.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/campaigns/campaign-evidence-test.policy.ts
- TESTS | hits: 1 | first lines: 11

### apps/backend/src/modules/campaigns/campaign-evidence-test.service.ts
- SHARED_UI | hits: 12 | first lines: 22, 26, 37, 47, 48, 65, 66, 76, 77, 85, 86, 91
- CONTROLLER_SERVICE | hits: 4 | first lines: 5, 6, 11, 12
- VALIDATOR | hits: 2 | first lines: 1, 10
- PRISMA_DATABASE | hits: 11 | first lines: 20, 22, 25, 26, 29, 31, 36, 57, 59, 93, 94
- PRODUCTION_FLAGS | hits: 1 | first lines: 21
- TESTS | hits: 1 | first lines: 27

### apps/backend/src/modules/campaigns/campaign-gallery.service.ts
- SHARED_UI | hits: 6 | first lines: 67, 84, 116, 134, 154, 159
- CONTROLLER_SERVICE | hits: 8 | first lines: 14, 24, 29, 30, 39, 180, 231, 404
- VALIDATOR | hits: 2 | first lines: 3, 17
- REALTIME | hits: 2 | first lines: 298, 334
- PRISMA_DATABASE | hits: 3 | first lines: 51, 66, 107

### apps/backend/src/modules/campaigns/campaign-lifecycle.service.ts
- SHARED_UI | hits: 6 | first lines: 19, 20, 35, 36, 37, 38
- CONTROLLER_SERVICE | hits: 5 | first lines: 1, 5, 6, 7, 8
- VALIDATOR | hits: 1 | first lines: 12
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 1
- PRISMA_DATABASE | hits: 2 | first lines: 46, 48

### apps/backend/src/modules/campaigns/campaign-lifecycle.validator.ts
- VALIDATOR | hits: 1 | first lines: 1

### apps/backend/src/modules/campaigns/campaign-media.repository.ts
- SHARED_UI | hits: 6 | first lines: 94, 109, 144, 169, 179, 333
- CONTROLLER_SERVICE | hits: 7 | first lines: 1, 12, 13, 19, 208, 251, 349
- AUTH_RBAC | hits: 1 | first lines: 45
- PRISMA_DATABASE | hits: 2 | first lines: 50, 140
- PRODUCTION_FLAGS | hits: 1 | first lines: 123

### apps/backend/src/modules/campaigns/campaign-media.service.ts
- SHARED_UI | hits: 8 | first lines: 89, 91, 99, 101, 190, 421, 475, 481
- CONTROLLER_SERVICE | hits: 8 | first lines: 16, 23, 24, 28, 40, 45, 174, 430
- VALIDATOR | hits: 2 | first lines: 3, 20
- AUTH_RBAC | hits: 1 | first lines: 375
- PRISMA_DATABASE | hits: 3 | first lines: 238, 258, 326
- PRODUCTION_FLAGS | hits: 1 | first lines: 63

### apps/backend/src/modules/campaigns/campaign-progress.policy.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 34
- PRODUCTION_FLAGS | hits: 8 | first lines: 9, 12, 13, 14, 15, 16, 17, 18

### apps/backend/src/modules/campaigns/campaign-progress.routes.ts
- LAYOUT | hits: 1 | first lines: 15
- API_ROUTE | hits: 7 | first lines: 25, 26, 27, 28, 29, 39, 50
- CONTROLLER_SERVICE | hits: 4 | first lines: 3, 6, 7, 8
- AUTH_RBAC | hits: 3 | first lines: 2, 21, 35
- PRODUCTION_FLAGS | hits: 1 | first lines: 12

### apps/backend/src/modules/campaigns/campaign-progress.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/campaigns/campaign-progress-http.config.ts
- PRODUCTION_FLAGS | hits: 5 | first lines: 6, 8, 9, 10, 11

### apps/backend/src/modules/campaigns/campaign-progress-statistics.service.ts
- SHARED_UI | hits: 2 | first lines: 16, 18
- CONTROLLER_SERVICE | hits: 4 | first lines: 3, 4, 6, 7

### apps/backend/src/modules/campaigns/campaign-publication.service.ts
- SHARED_UI | hits: 16 | first lines: 36, 39, 64, 99, 104, 144, 145, 148, 151, 154, 209, 212
- CONTROLLER_SERVICE | hits: 4 | first lines: 4, 7, 9, 25
- VALIDATOR | hits: 1 | first lines: 12
- AUTH_RBAC | hits: 2 | first lines: 49, 241
- REALTIME | hits: 12 | first lines: 28, 85, 126, 133, 200, 201, 205, 212, 222, 327, 381, 391
- PRISMA_DATABASE | hits: 9 | first lines: 54, 119, 141, 166, 179, 257, 329, 357, 373
- PRODUCTION_FLAGS | hits: 7 | first lines: 88, 217, 218, 219, 220, 221, 222

### apps/backend/src/modules/campaigns/campaign-registration.dto.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 17
- AUTH_RBAC | hits: 2 | first lines: 18, 19

### apps/backend/src/modules/campaigns/campaign-registration.policy.ts
- REALTIME | hits: 1 | first lines: 21
- PRODUCTION_FLAGS | hits: 9 | first lines: 14, 17, 18, 19, 20, 21, 22, 23, 24

### apps/backend/src/modules/campaigns/campaign-registration.repository.ts
- SHARED_UI | hits: 7 | first lines: 12, 14, 17, 21, 30, 31, 48
- CONTROLLER_SERVICE | hits: 5 | first lines: 3, 4, 5, 6, 39
- PRISMA_DATABASE | hits: 12 | first lines: 12, 13, 16, 20, 27, 42, 82, 89, 94, 96, 101, 103
- PRODUCTION_FLAGS | hits: 1 | first lines: 33

### apps/backend/src/modules/campaigns/campaign-registration.routes.ts
- LAYOUT | hits: 1 | first lines: 16
- API_ROUTE | hits: 8 | first lines: 33, 34, 35, 36, 37, 38, 45, 54
- CONTROLLER_SERVICE | hits: 3 | first lines: 4, 8, 9
- VALIDATOR | hits: 1 | first lines: 6
- AUTH_RBAC | hits: 3 | first lines: 2, 22, 26
- PRODUCTION_FLAGS | hits: 1 | first lines: 13

### apps/backend/src/modules/campaigns/campaign-registration.service.ts
- SHARED_UI | hits: 6 | first lines: 18, 19, 83, 84, 96, 97
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 8, 9
- VALIDATOR | hits: 1 | first lines: 6

### apps/backend/src/modules/campaigns/campaign-registration.validator.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- VALIDATOR | hits: 2 | first lines: 1, 2
- AUTH_RBAC | hits: 1 | first lines: 5

### apps/backend/src/modules/campaigns/campaign-registration-http.config.ts
- PRODUCTION_FLAGS | hits: 4 | first lines: 6, 8, 9, 10

### apps/backend/src/modules/campaigns/campaign-registration-review.repository.ts
- SHARED_UI | hits: 3 | first lines: 9, 12, 42
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 4, 14
- PRISMA_DATABASE | hits: 6 | first lines: 8, 11, 15, 59, 64, 66

### apps/backend/src/modules/campaigns/campaign-registration-review.service.ts
- SHARED_UI | hits: 4 | first lines: 26, 27, 43, 44
- CONTROLLER_SERVICE | hits: 4 | first lines: 5, 6, 7, 11
- VALIDATOR | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 5 | first lines: 13, 29, 37, 46, 47
- PRISMA_DATABASE | hits: 1 | first lines: 13

### apps/backend/src/modules/campaigns/campaign-report.repository.ts
- SHARED_UI | hits: 3 | first lines: 11, 14, 22
- CONTROLLER_SERVICE | hits: 1 | first lines: 3
- PRISMA_DATABASE | hits: 7 | first lines: 8, 13, 17, 21, 22, 29, 32
- TESTS | hits: 2 | first lines: 10, 24

### apps/backend/src/modules/campaigns/campaign-report.service.ts
- SHARED_UI | hits: 4 | first lines: 26, 27, 43, 44
- CONTROLLER_SERVICE | hits: 6 | first lines: 5, 6, 7, 8, 9, 14
- VALIDATOR | hits: 1 | first lines: 12
- PRISMA_DATABASE | hits: 1 | first lines: 16
- PRODUCTION_FLAGS | hits: 1 | first lines: 50

### apps/backend/src/modules/campaigns/campaign-update.repository.ts
- SHARED_UI | hits: 3 | first lines: 11, 14, 22
- CONTROLLER_SERVICE | hits: 1 | first lines: 3
- PRISMA_DATABASE | hits: 7 | first lines: 8, 13, 17, 21, 22, 29, 32
- TESTS | hits: 2 | first lines: 10, 24

### apps/backend/src/modules/campaigns/campaign-update.service.ts
- SHARED_UI | hits: 4 | first lines: 26, 27, 43, 44
- CONTROLLER_SERVICE | hits: 6 | first lines: 5, 6, 7, 8, 9, 14
- VALIDATOR | hits: 1 | first lines: 12
- PRISMA_DATABASE | hits: 1 | first lines: 16
- PRODUCTION_FLAGS | hits: 1 | first lines: 50

### apps/backend/src/modules/campaigns/campaign-verification.policy.ts
- AUTH_RBAC | hits: 1 | first lines: 9

### apps/backend/src/modules/campaigns/campaign-verification.repository.ts
- SHARED_UI | hits: 8 | first lines: 5, 7, 11, 24, 27, 29, 30, 31
- CONTROLLER_SERVICE | hits: 1 | first lines: 3
- PRISMA_DATABASE | hits: 12 | first lines: 5, 6, 9, 10, 11, 16, 17, 19, 21, 23, 26, 27
- TESTS | hits: 1 | first lines: 13

### apps/backend/src/modules/campaigns/campaign-verification.service.ts
- SHARED_UI | hits: 10 | first lines: 14, 15, 29, 30, 33, 38, 39, 43, 56, 57
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 5, 9
- VALIDATOR | hits: 1 | first lines: 8
- PRISMA_DATABASE | hits: 1 | first lines: 64

### apps/backend/src/modules/campaigns/campaign-verification.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/campaigns/organization-resource.dto.ts
- SHARED_UI | hits: 1 | first lines: 4
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 3 | first lines: 10, 11, 18

### apps/backend/src/modules/campaigns/organization-resource.repository.ts
- SHARED_UI | hits: 5 | first lines: 12, 14, 16, 25, 28
- PRISMA_DATABASE | hits: 3 | first lines: 11, 21, 27

### apps/backend/src/modules/campaigns/organization-resource.routes.ts
- LAYOUT | hits: 1 | first lines: 13
- API_ROUTE | hits: 3 | first lines: 23, 25, 26
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 5, 6
- AUTH_RBAC | hits: 2 | first lines: 2, 20
- PRODUCTION_FLAGS | hits: 1 | first lines: 10

### apps/backend/src/modules/campaigns/organization-resource.service.ts
- SHARED_UI | hits: 2 | first lines: 11, 12
- CONTROLLER_SERVICE | hits: 2 | first lines: 3, 6
- VALIDATOR | hits: 1 | first lines: 4

### apps/backend/src/modules/campaigns/organization-resource.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/campaigns/organization-resource-http.config.ts
- PRODUCTION_FLAGS | hits: 3 | first lines: 5, 7, 8

### apps/backend/src/modules/campaigns/organization-resource-statistics.dto.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 5

### apps/backend/src/modules/campaigns/organization-resource-statistics.service.ts
- SHARED_UI | hits: 1 | first lines: 12
- CONTROLLER_SERVICE | hits: 2 | first lines: 3, 4

### apps/backend/src/modules/comments/comment.authorization.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 12
- VALIDATOR | hits: 2 | first lines: 7, 15
- AUTH_RBAC | hits: 1 | first lines: 14

### apps/backend/src/modules/comments/comment.dto.ts
- TESTS | hits: 1 | first lines: 80

### apps/backend/src/modules/comments/comment.repository.ts
- SHARED_UI | hits: 19 | first lines: 9, 13, 24, 25, 28, 32, 58, 65, 67, 76, 84, 96
- CONTROLLER_SERVICE | hits: 16 | first lines: 3, 14, 17, 18, 55, 87, 108, 152, 160, 161, 175, 218
- VALIDATOR | hits: 2 | first lines: 12, 108
- AUTH_RBAC | hits: 8 | first lines: 17, 18, 87, 160, 175, 223, 234, 244
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 3, 193
- PRISMA_DATABASE | hits: 6 | first lines: 4, 21, 32, 160, 220, 233
- PRODUCTION_FLAGS | hits: 5 | first lines: 228, 229, 239, 240, 246

### apps/backend/src/modules/comments/comment.routes.ts
- API_ROUTE | hits: 6 | first lines: 12, 13, 14, 15, 16, 17
- CONTROLLER_SERVICE | hits: 11 | first lines: 4, 5, 6, 8, 9, 12, 13, 14, 15, 16, 17
- AUTH_RBAC | hits: 7 | first lines: 3, 12, 13, 14, 15, 16, 17

### apps/backend/src/modules/comments/comment.service.ts
- CONTROLLER_SERVICE | hits: 4 | first lines: 2, 9, 20, 30
- AUTH_RBAC | hits: 4 | first lines: 13, 30, 41, 44

### apps/backend/src/modules/comments/comment.types.ts
- SHARED_UI | hits: 2 | first lines: 5, 10

### apps/backend/src/modules/comments/comment.validator.ts
- SHARED_UI | hits: 13 | first lines: 10, 19, 20, 27, 28, 31, 32, 40, 41, 44, 45, 48
- VALIDATOR | hits: 3 | first lines: 2, 9, 12

### apps/backend/src/modules/comments/comment-create.controller.ts
- LAYOUT | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 8
- VALIDATOR | hits: 2 | first lines: 4, 5
- AUTH_RBAC | hits: 2 | first lines: 3, 12

### apps/backend/src/modules/comments/comment-create.service.ts
- SHARED_UI | hits: 2 | first lines: 18, 22
- CONTROLLER_SERVICE | hits: 2 | first lines: 12, 14
- VALIDATOR | hits: 1 | first lines: 13
- AUTH_RBAC | hits: 1 | first lines: 19

### apps/backend/src/modules/comments/comment-delete.controller.ts
- LAYOUT | hits: 1 | first lines: 11
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 9
- VALIDATOR | hits: 2 | first lines: 4, 6
- AUTH_RBAC | hits: 2 | first lines: 3, 13

### apps/backend/src/modules/comments/comment-delete.service.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 12, 13
- AUTH_RBAC | hits: 1 | first lines: 17

### apps/backend/src/modules/comments/comment-error.policy.ts
- PRISMA_DATABASE | hits: 1 | first lines: 2
- ERROR_HANDLING | hits: 3 | first lines: 2, 8, 9

### apps/backend/src/modules/comments/comment-list.controller.ts
- LAYOUT | hits: 2 | first lines: 10, 22
- CONTROLLER_SERVICE | hits: 3 | first lines: 5, 8, 20
- VALIDATOR | hits: 1 | first lines: 6
- AUTH_RBAC | hits: 1 | first lines: 3

### apps/backend/src/modules/comments/comment-list.service.ts
- SHARED_UI | hits: 6 | first lines: 33, 34, 36, 37, 41, 42
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 10
- VALIDATOR | hits: 2 | first lines: 5, 9
- AUTH_RBAC | hits: 1 | first lines: 22

### apps/backend/src/modules/comments/comment-list-query.ts
- SHARED_UI | hits: 2 | first lines: 3, 9
- CONTROLLER_SERVICE | hits: 5 | first lines: 2, 13, 14, 15, 21
- AUTH_RBAC | hits: 5 | first lines: 14, 15, 20, 33, 47

### apps/backend/src/modules/comments/comment-management.service.ts
- SHARED_UI | hits: 11 | first lines: 6, 16, 17, 23, 25, 31, 32, 36, 37, 40, 42
- CONTROLLER_SERVICE | hits: 1 | first lines: 7
- VALIDATOR | hits: 2 | first lines: 1, 5
- AUTH_RBAC | hits: 4 | first lines: 7, 18, 21, 33
- PRISMA_DATABASE | hits: 3 | first lines: 2, 20, 38
- PRODUCTION_FLAGS | hits: 1 | first lines: 14

### apps/backend/src/modules/comments/comment-reply.controller.ts
- LAYOUT | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 8
- VALIDATOR | hits: 2 | first lines: 4, 5
- AUTH_RBAC | hits: 2 | first lines: 3, 12

### apps/backend/src/modules/comments/comment-reply.service.ts
- SHARED_UI | hits: 2 | first lines: 19, 24
- CONTROLLER_SERVICE | hits: 2 | first lines: 12, 14
- VALIDATOR | hits: 1 | first lines: 13
- AUTH_RBAC | hits: 1 | first lines: 20

### apps/backend/src/modules/comments/comment-update.controller.ts
- LAYOUT | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 8
- VALIDATOR | hits: 2 | first lines: 4, 5
- AUTH_RBAC | hits: 2 | first lines: 3, 12

### apps/backend/src/modules/comments/comment-update.service.ts
- SHARED_UI | hits: 2 | first lines: 18, 23
- CONTROLLER_SERVICE | hits: 2 | first lines: 13, 15
- VALIDATOR | hits: 1 | first lines: 14
- AUTH_RBAC | hits: 3 | first lines: 13, 19, 50

### apps/backend/src/modules/community/community.constants.ts
- SHARED_UI | hits: 2 | first lines: 14, 15
- AUTH_RBAC | hits: 1 | first lines: 29
- PRISMA_DATABASE | hits: 1 | first lines: 6

### apps/backend/src/modules/community/community.dto.ts
- AUTH_RBAC | hits: 4 | first lines: 3, 53, 57, 66
- TESTS | hits: 1 | first lines: 62

### apps/backend/src/modules/community/community.types.ts
- SHARED_UI | hits: 3 | first lines: 13, 36, 43
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- VALIDATOR | hits: 1 | first lines: 13
- AUTH_RBAC | hits: 4 | first lines: 6, 28, 32, 33

### apps/backend/src/modules/community/community.validator.ts
- SHARED_UI | hits: 3 | first lines: 7, 41, 46
- VALIDATOR | hits: 1 | first lines: 3
- PRISMA_DATABASE | hits: 2 | first lines: 20, 83
- TESTS | hits: 1 | first lines: 26

### apps/backend/src/modules/community/community-access.policy.ts
- SHARED_UI | hits: 1 | first lines: 14
- CONTROLLER_SERVICE | hits: 1 | first lines: 7
- AUTH_RBAC | hits: 11 | first lines: 4, 7, 84, 88, 99, 100, 117, 123, 172, 187, 190
- PRODUCTION_FLAGS | hits: 5 | first lines: 126, 127, 128, 129, 130
- TESTS | hits: 1 | first lines: 74

### apps/backend/src/modules/community/community-action.constants.ts
- AUTH_RBAC | hits: 1 | first lines: 2

### apps/backend/src/modules/community/community-action.policy.ts
- SHARED_UI | hits: 1 | first lines: 33
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 34
- AUTH_RBAC | hits: 2 | first lines: 2, 7

### apps/backend/src/modules/community/community-action-session.repository.ts
- SHARED_UI | hits: 1 | first lines: 5
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 9
- VALIDATOR | hits: 3 | first lines: 11, 22, 23
- AUTH_RBAC | hits: 24 | first lines: 5, 8, 9, 13, 14, 18, 20, 23, 24, 25, 27, 28
- PRISMA_DATABASE | hits: 1 | first lines: 37

### apps/backend/src/modules/community/community-pagination.ts
- SHARED_UI | hits: 5 | first lines: 2, 4, 14, 15, 24
- CONTROLLER_SERVICE | hits: 1 | first lines: 24
- VALIDATOR | hits: 1 | first lines: 6
- AUTH_RBAC | hits: 3 | first lines: 3, 25, 29

### apps/backend/src/modules/community/community-router.ts
- API_ROUTE | hits: 1 | first lines: 16
- CONTROLLER_SERVICE | hits: 1 | first lines: 32
- VALIDATOR | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 4 | first lines: 6, 7, 29, 32
- ERROR_HANDLING | hits: 2 | first lines: 6, 16

### apps/backend/src/modules/community/community-social.routes.ts
- LAYOUT | hits: 1 | first lines: 24
- API_ROUTE | hits: 17 | first lines: 24, 25, 27, 28, 30, 35, 38, 46, 47, 48, 49, 50
- CONTROLLER_SERVICE | hits: 13 | first lines: 3, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19
- VALIDATOR | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 19 | first lines: 7, 8, 24, 25, 27, 28, 30, 35, 38, 46, 47, 48
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 23
- PRODUCTION_FLAGS | hits: 1 | first lines: 34

### apps/backend/src/modules/conversations/conversation.repository.ts
- SHARED_UI | hits: 8 | first lines: 4, 21, 48, 56, 62, 79, 85, 87
- CONTROLLER_SERVICE | hits: 5 | first lines: 1, 21, 22, 53, 102
- AUTH_RBAC | hits: 3 | first lines: 2, 45, 101
- MESSENGER_NOTIFICATION | hits: 34 | first lines: 4, 6, 10, 13, 14, 15, 16, 21, 22, 34, 35, 40
- PRISMA_DATABASE | hits: 6 | first lines: 8, 11, 48, 61, 78, 84
- PRODUCTION_FLAGS | hits: 1 | first lines: 45
- TESTS | hits: 1 | first lines: 33

### apps/backend/src/modules/conversations/conversation.routes.ts
- LAYOUT | hits: 1 | first lines: 20
- CONTROLLER_SERVICE | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 9 | first lines: 5, 6, 7, 11, 12, 25, 27, 28, 32
- MESSENGER_NOTIFICATION | hits: 7 | first lines: 9, 14, 15, 16, 18, 21, 28

### apps/backend/src/modules/conversations/conversation-create.service.ts
- SHARED_UI | hits: 9 | first lines: 41, 43, 44, 50, 54, 58, 60, 64, 68
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 9, 40
- AUTH_RBAC | hits: 7 | first lines: 2, 16, 19, 25, 33, 38, 48
- MESSENGER_NOTIFICATION | hits: 24 | first lines: 7, 8, 9, 10, 11, 19, 20, 24, 25, 28, 29, 32
- PRISMA_DATABASE | hits: 11 | first lines: 12, 50, 54, 58, 60, 64, 67, 68, 70, 71, 72
- PRODUCTION_FLAGS | hits: 1 | first lines: 32
- TESTS | hits: 1 | first lines: 46

### apps/backend/src/modules/conversations/conversation-http.controller.ts
- SHARED_UI | hits: 5 | first lines: 4, 21, 55, 58, 62
- CONTROLLER_SERVICE | hits: 9 | first lines: 6, 7, 8, 24, 25, 26, 29, 52, 54
- AUTH_RBAC | hits: 3 | first lines: 2, 20, 50
- MESSENGER_NOTIFICATION | hits: 39 | first lines: 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 19
- PRODUCTION_FLAGS | hits: 3 | first lines: 38, 39, 40

### apps/backend/src/modules/conversations/conversation-lifecycle.service.ts
- SHARED_UI | hits: 9 | first lines: 34, 36, 56, 57, 61, 72, 73, 95, 96
- CONTROLLER_SERVICE | hits: 4 | first lines: 10, 11, 12, 54
- AUTH_RBAC | hits: 17 | first lines: 2, 11, 13, 15, 21, 28, 31, 46, 50, 58, 59, 74
- MESSENGER_NOTIFICATION | hits: 50 | first lines: 5, 7, 8, 10, 11, 12, 13, 14, 15, 18, 19, 20
- PRISMA_DATABASE | hits: 9 | first lines: 29, 34, 36, 61, 67, 78, 89, 91, 100
- PRODUCTION_FLAGS | hits: 1 | first lines: 20

### apps/backend/src/modules/conversations/conversation-prisma-test.adapter.ts
- SHARED_UI | hits: 2 | first lines: 30, 45
- CONTROLLER_SERVICE | hits: 7 | first lines: 5, 6, 9, 10, 11, 12, 24
- AUTH_RBAC | hits: 16 | first lines: 5, 6, 19, 26, 27, 28, 34, 35, 38, 39, 49, 51
- MESSENGER_NOTIFICATION | hits: 16 | first lines: 9, 10, 11, 12, 18, 20, 21, 24, 38, 39, 42, 44
- PRISMA_DATABASE | hits: 10 | first lines: 3, 19, 20, 21, 22, 26, 30, 41, 43, 45

### apps/backend/src/modules/conversations/conversation-query.service.ts
- SHARED_UI | hits: 4 | first lines: 4, 54, 65, 71
- CONTROLLER_SERVICE | hits: 4 | first lines: 1, 9, 54, 61
- AUTH_RBAC | hits: 13 | first lines: 13, 18, 20, 24, 29, 38, 39, 41, 42, 48, 55, 67
- MESSENGER_NOTIFICATION | hits: 30 | first lines: 5, 6, 8, 9, 11, 14, 15, 20, 21, 22, 28, 29
- PRODUCTION_FLAGS | hits: 1 | first lines: 37
- TESTS | hits: 1 | first lines: 36

### apps/backend/src/modules/friends/friendship.repository.ts
- SHARED_UI | hits: 7 | first lines: 5, 8, 13, 16, 21, 24, 27
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- PRISMA_DATABASE | hits: 1 | first lines: 4

### apps/backend/src/modules/friends/friendship.routes.ts
- LAYOUT | hits: 1 | first lines: 9
- API_ROUTE | hits: 4 | first lines: 16, 19, 23, 27
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 6
- VALIDATOR | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 6 | first lines: 2, 3, 16, 19, 23, 27
- PRODUCTION_FLAGS | hits: 1 | first lines: 15

### apps/backend/src/modules/friends/friendship.service.ts
- SHARED_UI | hits: 4 | first lines: 47, 50, 75, 103
- CONTROLLER_SERVICE | hits: 5 | first lines: 6, 10, 12, 90, 128
- VALIDATOR | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 8 | first lines: 1, 4, 6, 44, 55, 108, 126, 136
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 12, 102, 105
- PRISMA_DATABASE | hits: 4 | first lines: 2, 54, 74, 125
- PRODUCTION_FLAGS | hits: 10 | first lines: 16, 20, 21, 27, 36, 37, 64, 67, 113, 149

### apps/backend/src/modules/friends/friendship.validator.ts
- SHARED_UI | hits: 2 | first lines: 9, 10
- VALIDATOR | hits: 3 | first lines: 1, 2, 10

### apps/backend/src/modules/friends/friendship-block.ts
- SHARED_UI | hits: 1 | first lines: 16
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 11
- PRISMA_DATABASE | hits: 1 | first lines: 8

### apps/backend/src/modules/friends/friendship-list.service.ts
- SHARED_UI | hits: 7 | first lines: 17, 18, 37, 47, 48, 56, 57
- CONTROLLER_SERVICE | hits: 4 | first lines: 6, 8, 9, 26
- VALIDATOR | hits: 3 | first lines: 1, 5, 18
- AUTH_RBAC | hits: 3 | first lines: 6, 24, 60
- PRISMA_DATABASE | hits: 3 | first lines: 2, 23, 36
- PRODUCTION_FLAGS | hits: 2 | first lines: 63, 68
- ERROR_HANDLING | hits: 1 | first lines: 91
- TESTS | hits: 1 | first lines: 86

### apps/backend/src/modules/groups/group.authorization.ts
- SHARED_UI | hits: 1 | first lines: 31
- CONTROLLER_SERVICE | hits: 4 | first lines: 1, 4, 6, 9
- AUTH_RBAC | hits: 12 | first lines: 5, 6, 9, 16, 17, 55, 57, 59, 60, 61, 63, 64
- PRISMA_DATABASE | hits: 3 | first lines: 16, 20, 28
- PRODUCTION_FLAGS | hits: 1 | first lines: 26

### apps/backend/src/modules/groups/group.dto.ts
- SHARED_UI | hits: 2 | first lines: 2, 3
- PRISMA_DATABASE | hits: 1 | first lines: 3

### apps/backend/src/modules/groups/group.repository.ts
- SHARED_UI | hits: 5 | first lines: 3, 5, 6, 9, 12
- VALIDATOR | hits: 1 | first lines: 4
- PRISMA_DATABASE | hits: 3 | first lines: 4, 8, 11

### apps/backend/src/modules/groups/group.routes.ts
- API_ROUTE | hits: 15 | first lines: 12, 13, 14, 15, 16, 17, 18, 22, 43, 44, 45, 46
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- VALIDATOR | hits: 1 | first lines: 7
- AUTH_RBAC | hits: 6 | first lines: 3, 4, 5, 9, 10, 11
- ERROR_HANDLING | hits: 2 | first lines: 5, 49

### apps/backend/src/modules/groups/group.service.ts
- SHARED_UI | hits: 22 | first lines: 6, 148, 165, 178, 204, 211, 218, 225, 237, 247, 344, 367
- CONTROLLER_SERVICE | hits: 3 | first lines: 7, 9, 131
- VALIDATOR | hits: 4 | first lines: 7, 10, 373, 384
- AUTH_RBAC | hits: 12 | first lines: 5, 14, 39, 42, 88, 96, 382, 384, 385, 388, 389, 390
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 17, 367, 368, 378, 387
- PRISMA_DATABASE | hits: 8 | first lines: 1, 12, 14, 19, 37, 70, 85, 147
- PRODUCTION_FLAGS | hits: 10 | first lines: 11, 21, 27, 28, 56, 57, 58, 59, 75, 382
- ERROR_HANDLING | hits: 1 | first lines: 115

### apps/backend/src/modules/groups/group.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2
- TESTS | hits: 1 | first lines: 3

### apps/backend/src/modules/groups/group-admin-capabilities.ts
- AUTH_RBAC | hits: 1 | first lines: 4
- PRODUCTION_FLAGS | hits: 5 | first lines: 7, 10, 11, 13, 15

### apps/backend/src/modules/groups/group-admin-dashboard.service.ts
- SHARED_UI | hits: 2 | first lines: 31, 32
- CONTROLLER_SERVICE | hits: 3 | first lines: 6, 7, 18
- AUTH_RBAC | hits: 3 | first lines: 4, 20, 35
- PRISMA_DATABASE | hits: 4 | first lines: 1, 19, 31, 32
- PRODUCTION_FLAGS | hits: 8 | first lines: 8, 9, 11, 12, 13, 28, 37, 39

### apps/backend/src/modules/groups/group-comment-moderation.routes.ts
- LAYOUT | hits: 2 | first lines: 13, 16
- API_ROUTE | hits: 3 | first lines: 12, 15, 18
- CONTROLLER_SERVICE | hits: 1 | first lines: 8
- VALIDATOR | hits: 3 | first lines: 2, 6, 7
- AUTH_RBAC | hits: 5 | first lines: 3, 4, 5, 12, 15
- ERROR_HANDLING | hits: 2 | first lines: 5, 18

### apps/backend/src/modules/groups/group-comment-moderation.service.ts
- SHARED_UI | hits: 11 | first lines: 6, 13, 14, 19, 26, 28, 29, 34, 35, 36, 43
- CONTROLLER_SERVICE | hits: 2 | first lines: 1, 25
- VALIDATOR | hits: 2 | first lines: 5, 10
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 44
- PRISMA_DATABASE | hits: 2 | first lines: 11, 14

### apps/backend/src/modules/groups/group-discovery.routes.ts
- LAYOUT | hits: 1 | first lines: 14
- API_ROUTE | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- VALIDATOR | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 3 | first lines: 2, 3, 8

### apps/backend/src/modules/groups/group-discovery.service.ts
- SHARED_UI | hits: 6 | first lines: 25, 27, 33, 51, 53, 54
- CONTROLLER_SERVICE | hits: 1 | first lines: 9
- VALIDATOR | hits: 2 | first lines: 1, 6
- AUTH_RBAC | hits: 3 | first lines: 8, 31, 76
- PRISMA_DATABASE | hits: 3 | first lines: 2, 30, 33
- PRODUCTION_FLAGS | hits: 6 | first lines: 17, 18, 20, 21, 73, 79
- TESTS | hits: 1 | first lines: 11

### apps/backend/src/modules/groups/group-media.policy.ts
- AUTH_RBAC | hits: 3 | first lines: 6, 59, 72
- PRISMA_DATABASE | hits: 4 | first lines: 1, 65, 84, 89
- PRODUCTION_FLAGS | hits: 11 | first lines: 16, 18, 20, 21, 22, 32, 34, 35, 36, 37, 95

### apps/backend/src/modules/groups/group-media.routes.ts
- LAYOUT | hits: 2 | first lines: 16, 24
- API_ROUTE | hits: 3 | first lines: 12, 21, 29
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- VALIDATOR | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 5 | first lines: 2, 3, 4, 9, 10
- ERROR_HANDLING | hits: 2 | first lines: 4, 29

### apps/backend/src/modules/groups/group-media.service.ts
- SHARED_UI | hits: 2 | first lines: 36, 88
- CONTROLLER_SERVICE | hits: 5 | first lines: 5, 7, 51, 65, 100
- VALIDATOR | hits: 1 | first lines: 10
- REALTIME | hits: 1 | first lines: 28
- PRISMA_DATABASE | hits: 1 | first lines: 12
- PRODUCTION_FLAGS | hits: 1 | first lines: 28
- TESTS | hits: 1 | first lines: 40

### apps/backend/src/modules/groups/group-media.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/groups/group-member-identity.service.ts
- SHARED_UI | hits: 4 | first lines: 34, 51, 53, 61
- CONTROLLER_SERVICE | hits: 1 | first lines: 3
- AUTH_RBAC | hits: 5 | first lines: 3, 5, 15, 29, 31
- PRISMA_DATABASE | hits: 1 | first lines: 20

### apps/backend/src/modules/groups/group-member-search.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2
- TESTS | hits: 1 | first lines: 4

### apps/backend/src/modules/groups/group-membership.routes.ts
- LAYOUT | hits: 5 | first lines: 23, 24, 27, 29, 32
- API_ROUTE | hits: 15 | first lines: 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 33, 34
- CONTROLLER_SERVICE | hits: 1 | first lines: 10
- VALIDATOR | hits: 4 | first lines: 3, 7, 8, 9
- AUTH_RBAC | hits: 6 | first lines: 4, 5, 6, 12, 13, 14
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 1, 31, 35, 36
- ERROR_HANDLING | hits: 2 | first lines: 6, 37
- TESTS | hits: 1 | first lines: 30

### apps/backend/src/modules/groups/group-membership.service.ts
- SHARED_UI | hits: 21 | first lines: 45, 46, 51, 54, 57, 60, 65, 72, 73, 85, 96, 115
- CONTROLLER_SERVICE | hits: 5 | first lines: 2, 9, 12, 13, 75
- VALIDATOR | hits: 3 | first lines: 10, 11, 98
- AUTH_RBAC | hits: 15 | first lines: 7, 8, 9, 39, 41, 90, 102, 105, 123, 138, 154, 155
- MESSENGER_NOTIFICATION | hits: 12 | first lines: 1, 2, 13, 14, 68, 134, 150, 178, 179, 181, 182, 199
- PRISMA_DATABASE | hits: 6 | first lines: 3, 16, 38, 46, 73, 96
- PRODUCTION_FLAGS | hits: 6 | first lines: 29, 30, 32, 33, 34, 43
- TESTS | hits: 1 | first lines: 93

### apps/backend/src/modules/groups/group-moderation.authorization.ts
- SHARED_UI | hits: 1 | first lines: 52
- AUTH_RBAC | hits: 4 | first lines: 4, 5, 27, 33
- PRISMA_DATABASE | hits: 1 | first lines: 9
- PRODUCTION_FLAGS | hits: 1 | first lines: 13

### apps/backend/src/modules/groups/group-moderation.repository.ts
- SHARED_UI | hits: 7 | first lines: 13, 15, 32, 61, 64, 90, 92
- CONTROLLER_SERVICE | hits: 1 | first lines: 27
- VALIDATOR | hits: 2 | first lines: 4, 5
- PRISMA_DATABASE | hits: 2 | first lines: 8, 15

### apps/backend/src/modules/groups/group-moderation.service.ts
- SHARED_UI | hits: 4 | first lines: 8, 10, 14, 16
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 7
- VALIDATOR | hits: 1 | first lines: 2

### apps/backend/src/modules/groups/group-moderation-approval.routes.ts
- LAYOUT | hits: 1 | first lines: 13
- API_ROUTE | hits: 2 | first lines: 11, 16
- CONTROLLER_SERVICE | hits: 1 | first lines: 8
- VALIDATOR | hits: 3 | first lines: 2, 6, 7
- AUTH_RBAC | hits: 4 | first lines: 3, 4, 5, 11
- ERROR_HANDLING | hits: 2 | first lines: 5, 16

### apps/backend/src/modules/groups/group-moderation-approval.service.ts
- SHARED_UI | hits: 4 | first lines: 10, 11, 26, 30
- CONTROLLER_SERVICE | hits: 2 | first lines: 1, 7
- VALIDATOR | hits: 1 | first lines: 2
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 31

### apps/backend/src/modules/groups/group-moderation-decision.routes.ts
- LAYOUT | hits: 1 | first lines: 14
- API_ROUTE | hits: 2 | first lines: 12, 18
- CONTROLLER_SERVICE | hits: 1 | first lines: 8
- VALIDATOR | hits: 3 | first lines: 2, 6, 7
- AUTH_RBAC | hits: 4 | first lines: 3, 4, 5, 12
- ERROR_HANDLING | hits: 2 | first lines: 5, 18

### apps/backend/src/modules/groups/group-moderation-decision.service.ts
- SHARED_UI | hits: 5 | first lines: 15, 16, 22, 41, 45
- CONTROLLER_SERVICE | hits: 4 | first lines: 1, 6, 8, 25
- VALIDATOR | hits: 1 | first lines: 2
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 46

### apps/backend/src/modules/groups/group-moderation-history.routes.ts
- LAYOUT | hits: 1 | first lines: 12
- API_ROUTE | hits: 2 | first lines: 9, 17
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 14
- VALIDATOR | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 4 | first lines: 2, 3, 4, 9
- ERROR_HANDLING | hits: 2 | first lines: 4, 17

### apps/backend/src/modules/groups/group-moderation-history.service.ts
- SHARED_UI | hits: 5 | first lines: 5, 11, 14, 18, 30
- CONTROLLER_SERVICE | hits: 1 | first lines: 13
- VALIDATOR | hits: 2 | first lines: 1, 4

### apps/backend/src/modules/groups/group-moderation-preview.routes.ts
- LAYOUT | hits: 3 | first lines: 16, 20, 24
- API_ROUTE | hits: 4 | first lines: 15, 19, 23, 27
- CONTROLLER_SERVICE | hits: 1 | first lines: 9
- VALIDATOR | hits: 3 | first lines: 2, 6, 8
- AUTH_RBAC | hits: 4 | first lines: 3, 4, 5, 11
- ERROR_HANDLING | hits: 2 | first lines: 5, 27

### apps/backend/src/modules/groups/group-moderation-preview.service.ts
- SHARED_UI | hits: 1 | first lines: 28
- CONTROLLER_SERVICE | hits: 5 | first lines: 5, 7, 10, 21, 22
- PRISMA_DATABASE | hits: 1 | first lines: 12
- TESTS | hits: 1 | first lines: 30

### apps/backend/src/modules/groups/group-moderation-queue.routes.ts
- LAYOUT | hits: 2 | first lines: 15, 23
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- VALIDATOR | hits: 2 | first lines: 1, 5
- AUTH_RBAC | hits: 3 | first lines: 3, 4, 9

### apps/backend/src/modules/groups/group-permissions.policy.ts
- AUTH_RBAC | hits: 14 | first lines: 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 16, 17

### apps/backend/src/modules/groups/group-permissions.repository.ts
- SHARED_UI | hits: 1 | first lines: 8
- AUTH_RBAC | hits: 8 | first lines: 3, 4, 6, 7, 8, 9, 12, 13
- PRISMA_DATABASE | hits: 4 | first lines: 7, 8, 12, 13
- PRODUCTION_FLAGS | hits: 1 | first lines: 4

### apps/backend/src/modules/groups/group-permissions.service.ts
- SHARED_UI | hits: 1 | first lines: 42
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 34
- AUTH_RBAC | hits: 18 | first lines: 6, 7, 8, 9, 24, 26, 27, 28, 29, 34, 35, 36
- PRISMA_DATABASE | hits: 4 | first lines: 2, 17, 22, 24
- PRODUCTION_FLAGS | hits: 6 | first lines: 9, 10, 12, 13, 14, 24

### apps/backend/src/modules/groups/group-post.authorization.ts
- SHARED_UI | hits: 1 | first lines: 162
- AUTH_RBAC | hits: 6 | first lines: 8, 9, 52, 57, 82, 100
- PRISMA_DATABASE | hits: 4 | first lines: 43, 50, 65, 68
- PRODUCTION_FLAGS | hits: 7 | first lines: 23, 24, 26, 28, 29, 30, 61

### apps/backend/src/modules/groups/group-post.dto.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 1, 2, 3

### apps/backend/src/modules/groups/group-post.repository.ts
- SHARED_UI | hits: 14 | first lines: 19, 33, 94, 108, 147, 159, 170, 196, 236, 297, 352, 376
- CONTROLLER_SERVICE | hits: 1 | first lines: 128
- VALIDATOR | hits: 8 | first lines: 14, 49, 83, 177, 254, 319, 400, 543
- AUTH_RBAC | hits: 1 | first lines: 551
- PRISMA_DATABASE | hits: 3 | first lines: 17, 32, 136
- TESTS | hits: 1 | first lines: 60

### apps/backend/src/modules/groups/group-post.routes.ts
- LAYOUT | hits: 3 | first lines: 22, 37, 60
- CONTROLLER_SERVICE | hits: 3 | first lines: 6, 8, 69
- VALIDATOR | hits: 3 | first lines: 1, 3, 7
- AUTH_RBAC | hits: 5 | first lines: 4, 5, 13, 14, 15

### apps/backend/src/modules/groups/group-post.service.ts
- SHARED_UI | hits: 25 | first lines: 18, 23, 25, 27, 30, 33, 49, 51, 52, 62, 64, 65
- CONTROLLER_SERVICE | hits: 6 | first lines: 1, 2, 3, 5, 11, 22
- VALIDATOR | hits: 2 | first lines: 4, 8
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 3, 40

### apps/backend/src/modules/groups/group-post-controls.policy.ts
- AUTH_RBAC | hits: 1 | first lines: 4
- PRODUCTION_FLAGS | hits: 1 | first lines: 8

### apps/backend/src/modules/groups/group-post-controls.repository.ts
- SHARED_UI | hits: 1 | first lines: 8
- PRISMA_DATABASE | hits: 5 | first lines: 4, 8, 16, 17, 18

### apps/backend/src/modules/groups/group-post-controls.service.ts
- SHARED_UI | hits: 5 | first lines: 25, 26, 33, 34, 35
- CONTROLLER_SERVICE | hits: 4 | first lines: 10, 11, 13, 24
- VALIDATOR | hits: 1 | first lines: 1
- AUTH_RBAC | hits: 4 | first lines: 5, 9, 21, 26
- PRISMA_DATABASE | hits: 3 | first lines: 15, 34, 35
- PRODUCTION_FLAGS | hits: 2 | first lines: 20, 28

### apps/backend/src/modules/groups/group-post-media.routes.ts
- API_ROUTE | hits: 3 | first lines: 13, 18, 24
- CONTROLLER_SERVICE | hits: 1 | first lines: 8
- VALIDATOR | hits: 3 | first lines: 2, 6, 9
- AUTH_RBAC | hits: 4 | first lines: 3, 4, 5, 12
- ERROR_HANDLING | hits: 2 | first lines: 5, 24

### apps/backend/src/modules/groups/group-post-media.service.ts
- SHARED_UI | hits: 13 | first lines: 56, 63, 71, 79, 118, 120, 131, 133, 159, 178, 183, 185
- CONTROLLER_SERVICE | hits: 14 | first lines: 1, 6, 8, 9, 12, 27, 51, 81, 96, 113, 115, 116
- VALIDATOR | hits: 1 | first lines: 114
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 1, 186, 188
- PRISMA_DATABASE | hits: 1 | first lines: 15
- TESTS | hits: 1 | first lines: 73

### apps/backend/src/modules/groups/group-post-social.routes.ts
- LAYOUT | hits: 3 | first lines: 17, 18, 19
- CONTROLLER_SERVICE | hits: 2 | first lines: 1, 7
- VALIDATOR | hits: 2 | first lines: 2, 4
- AUTH_RBAC | hits: 7 | first lines: 5, 6, 11, 12, 13, 14, 17

### apps/backend/src/modules/groups/group-post-social.service.ts
- SHARED_UI | hits: 19 | first lines: 8, 19, 20, 21, 31, 35, 46, 47, 49, 55, 56, 58
- CONTROLLER_SERVICE | hits: 4 | first lines: 1, 2, 3, 45
- VALIDATOR | hits: 2 | first lines: 7, 9
- AUTH_RBAC | hits: 3 | first lines: 13, 56, 66
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 2, 59, 82
- PRISMA_DATABASE | hits: 3 | first lines: 16, 20, 21

### apps/backend/src/modules/groups/group-report.service.ts
- SHARED_UI | hits: 14 | first lines: 6, 17, 26, 28, 29, 33, 38, 39, 44, 50, 51, 55
- CONTROLLER_SERVICE | hits: 2 | first lines: 9, 37
- VALIDATOR | hits: 2 | first lines: 1, 5
- PRISMA_DATABASE | hits: 6 | first lines: 13, 26, 33, 44, 46, 60
- TESTS | hits: 1 | first lines: 16

### apps/backend/src/modules/groups/group-restrictions.policy.ts
- PRODUCTION_FLAGS | hits: 1 | first lines: 4

### apps/backend/src/modules/groups/group-restrictions.repository.ts
- SHARED_UI | hits: 1 | first lines: 7
- PRISMA_DATABASE | hits: 2 | first lines: 4, 7

### apps/backend/src/modules/groups/group-restrictions.service.ts
- SHARED_UI | hits: 7 | first lines: 26, 40, 43, 44, 48, 51, 54
- CONTROLLER_SERVICE | hits: 1 | first lines: 38
- VALIDATOR | hits: 2 | first lines: 1, 9
- AUTH_RBAC | hits: 3 | first lines: 7, 25, 34
- PRISMA_DATABASE | hits: 7 | first lines: 5, 10, 34, 40, 44, 46, 52
- PRODUCTION_FLAGS | hits: 6 | first lines: 15, 16, 18, 19, 20, 34
- TESTS | hits: 1 | first lines: 11

### apps/backend/src/modules/groups/group-role.routes.ts
- LAYOUT | hits: 4 | first lines: 48, 50, 52, 55
- API_ROUTE | hits: 17 | first lines: 21, 26, 32, 36, 40, 46, 47, 48, 49, 50, 51, 52
- CONTROLLER_SERVICE | hits: 23 | first lines: 1, 2, 10, 11, 13, 14, 15, 24, 29, 34, 38, 41
- VALIDATOR | hits: 3 | first lines: 4, 8, 9
- AUTH_RBAC | hits: 22 | first lines: 5, 6, 7, 11, 12, 17, 31, 32, 34, 36, 38, 40
- ERROR_HANDLING | hits: 2 | first lines: 7, 58

### apps/backend/src/modules/groups/group-role.service.ts
- SHARED_UI | hits: 6 | first lines: 39, 44, 52, 64, 65, 66
- CONTROLLER_SERVICE | hits: 2 | first lines: 1, 46
- AUTH_RBAC | hits: 3 | first lines: 6, 22, 24
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 1, 54, 70
- PRISMA_DATABASE | hits: 4 | first lines: 2, 8, 21, 43
- PRODUCTION_FLAGS | hits: 6 | first lines: 12, 13, 15, 16, 17, 26

### apps/backend/src/modules/groups/group-settings.policy.ts
- AUTH_RBAC | hits: 3 | first lines: 1, 9, 10

### apps/backend/src/modules/groups/group-settings.repository.ts
- SHARED_UI | hits: 1 | first lines: 6
- PRISMA_DATABASE | hits: 4 | first lines: 5, 6, 11, 12
- PRODUCTION_FLAGS | hits: 1 | first lines: 4

### apps/backend/src/modules/groups/group-settings.service.ts
- SHARED_UI | hits: 1 | first lines: 25
- CONTROLLER_SERVICE | hits: 2 | first lines: 9, 23
- VALIDATOR | hits: 1 | first lines: 2
- AUTH_RBAC | hits: 3 | first lines: 7, 21, 22
- PRISMA_DATABASE | hits: 3 | first lines: 3, 21, 22
- PRODUCTION_FLAGS | hits: 6 | first lines: 12, 13, 15, 16, 17, 22

### apps/backend/src/modules/groups/group-statistics.repository.ts
- PRISMA_DATABASE | hits: 1 | first lines: 7

### apps/backend/src/modules/handovers/repository.ts
- SHARED_UI | hits: 2 | first lines: 23, 27
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 3 | first lines: 5, 13, 19
- PRISMA_DATABASE | hits: 3 | first lines: 1, 8, 12

### apps/backend/src/modules/handovers/routes.ts
- API_ROUTE | hits: 11 | first lines: 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21
- CONTROLLER_SERVICE | hits: 13 | first lines: 3, 4, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20
- AUTH_RBAC | hits: 3 | first lines: 2, 8, 9

### apps/backend/src/modules/handovers/service.ts
- SHARED_UI | hits: 25 | first lines: 9, 17, 27, 28, 29, 30, 31, 40, 41, 42, 82, 83
- CONTROLLER_SERVICE | hits: 1 | first lines: 11
- VALIDATOR | hits: 1 | first lines: 12
- AUTH_RBAC | hits: 2 | first lines: 59, 105
- PRISMA_DATABASE | hits: 3 | first lines: 27, 40, 118
- PRODUCTION_FLAGS | hits: 3 | first lines: 68, 69, 70

### apps/backend/src/modules/handovers/validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/incidents/incident-fixture.http.ts
- SHARED_UI | hits: 4 | first lines: 12, 14, 15, 16
- CONTROLLER_SERVICE | hits: 4 | first lines: 5, 6, 12, 16
- AUTH_RBAC | hits: 1 | first lines: 14

### apps/backend/src/modules/incidents/incident-fixture.repository.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 1, 9, 10
- PRODUCTION_FLAGS | hits: 1 | first lines: 8

### apps/backend/src/modules/incidents/incident-fixture.service.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 18, 31
- AUTH_RBAC | hits: 1 | first lines: 20
- REALTIME | hits: 2 | first lines: 3, 17

### apps/backend/src/modules/incidents/incident-moderation.http.ts
- SHARED_UI | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 3 | first lines: 4, 5, 10
- AUTH_RBAC | hits: 1 | first lines: 9

### apps/backend/src/modules/incidents/incident-moderation.service.ts
- CONTROLLER_SERVICE | hits: 5 | first lines: 1, 8, 9, 22, 31
- AUTH_RBAC | hits: 2 | first lines: 13, 25
- PRODUCTION_FLAGS | hits: 1 | first lines: 12

### apps/backend/src/modules/interactions/interaction.authorization.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 2 | first lines: 4, 22

### apps/backend/src/modules/interactions/interaction.repository.ts
- SHARED_UI | hits: 11 | first lines: 21, 24, 25, 34, 35, 41, 43, 46, 54, 59, 83
- CONTROLLER_SERVICE | hits: 4 | first lines: 2, 3, 7, 12
- AUTH_RBAC | hits: 6 | first lines: 7, 9, 97, 102, 106, 110
- REALTIME | hits: 1 | first lines: 45
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 3, 28
- PRISMA_DATABASE | hits: 4 | first lines: 4, 15, 67, 95
- PRODUCTION_FLAGS | hits: 1 | first lines: 114

### apps/backend/src/modules/interactions/interaction.validator.ts
- SHARED_UI | hits: 4 | first lines: 4, 5, 11, 12
- VALIDATOR | hits: 4 | first lines: 3, 5, 11, 12

### apps/backend/src/modules/interactions/interaction-error.policy.ts
- PRISMA_DATABASE | hits: 1 | first lines: 2
- ERROR_HANDLING | hits: 3 | first lines: 2, 5, 6

### apps/backend/src/modules/interactions/interaction-read.service.ts
- SHARED_UI | hits: 5 | first lines: 20, 21, 22, 23, 24
- CONTROLLER_SERVICE | hits: 2 | first lines: 4, 6
- AUTH_RBAC | hits: 3 | first lines: 4, 10, 26
- PRISMA_DATABASE | hits: 4 | first lines: 1, 9, 20, 21
- PRODUCTION_FLAGS | hits: 2 | first lines: 16, 31

### apps/backend/src/modules/interactions/interaction-target.repository.ts
- SHARED_UI | hits: 5 | first lines: 10, 15, 17, 27, 34
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 6
- AUTH_RBAC | hits: 3 | first lines: 5, 6, 24
- PRISMA_DATABASE | hits: 1 | first lines: 9

### apps/backend/src/modules/interactions/interaction-write.config.ts
- PRODUCTION_FLAGS | hits: 5 | first lines: 6, 9, 10, 17, 18

### apps/backend/src/modules/interactions/post-like.service.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 5
- VALIDATOR | hits: 1 | first lines: 7

### apps/backend/src/modules/interactions/post-like-list.service.ts
- SHARED_UI | hits: 10 | first lines: 9, 14, 16, 20, 22, 31, 39, 44, 47, 51
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 11
- VALIDATOR | hits: 1 | first lines: 8
- AUTH_RBAC | hits: 6 | first lines: 4, 6, 17, 19, 36, 41
- PRISMA_DATABASE | hits: 4 | first lines: 2, 16, 22, 40
- PRODUCTION_FLAGS | hits: 1 | first lines: 45

### apps/backend/src/modules/interactions/post-repost.repository.ts
- SHARED_UI | hits: 7 | first lines: 11, 12, 14, 25, 47, 58, 62
- CONTROLLER_SERVICE | hits: 2 | first lines: 4, 9
- AUTH_RBAC | hits: 8 | first lines: 4, 7, 16, 21, 31, 33, 36, 41
- PRISMA_DATABASE | hits: 4 | first lines: 14, 16, 31, 43

### apps/backend/src/modules/interactions/post-repost.service.ts
- SHARED_UI | hits: 4 | first lines: 19, 35, 69, 81
- CONTROLLER_SERVICE | hits: 3 | first lines: 7, 14, 18
- VALIDATOR | hits: 1 | first lines: 19
- AUTH_RBAC | hits: 5 | first lines: 7, 40, 45, 75, 94
- REALTIME | hits: 1 | first lines: 60
- PRISMA_DATABASE | hits: 3 | first lines: 5, 39, 74
- PRODUCTION_FLAGS | hits: 5 | first lines: 24, 25, 31, 55, 95

### apps/backend/src/modules/interactions/post-repost.validator.ts
- SHARED_UI | hits: 2 | first lines: 1, 6
- VALIDATOR | hits: 3 | first lines: 3, 4, 8

### apps/backend/src/modules/interactions/post-save.service.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 5
- VALIDATOR | hits: 1 | first lines: 7

### apps/backend/src/modules/interactions/post-share.service.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- VALIDATOR | hits: 2 | first lines: 7, 10

### apps/backend/src/modules/locations/location-fixture.http.ts
- SHARED_UI | hits: 6 | first lines: 22, 37, 44, 45, 46, 47
- CONTROLLER_SERVICE | hits: 15 | first lines: 5, 6, 37, 53, 54, 55, 56, 57, 58, 59, 60, 61
- AUTH_RBAC | hits: 1 | first lines: 42

### apps/backend/src/modules/locations/location-fixture.repository.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 1, 16, 17
- PRODUCTION_FLAGS | hits: 1 | first lines: 14

### apps/backend/src/modules/locations/location-fixture.service.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 48, 92
- AUTH_RBAC | hits: 2 | first lines: 25, 27
- REALTIME | hits: 2 | first lines: 4, 39

### apps/backend/src/modules/locations/location-foundation.service.ts
- SHARED_UI | hits: 1 | first lines: 23
- PRISMA_DATABASE | hits: 1 | first lines: 1
- PRODUCTION_FLAGS | hits: 2 | first lines: 5, 11

### apps/backend/src/modules/locations/location-moderation.routes.ts
- LAYOUT | hits: 3 | first lines: 35, 58, 80
- API_ROUTE | hits: 3 | first lines: 30, 53, 75
- CONTROLLER_SERVICE | hits: 3 | first lines: 12, 15, 20
- AUTH_RBAC | hits: 7 | first lines: 5, 7, 8, 9, 39, 62, 84

### apps/backend/src/modules/locations/location-moderation.service.ts
- SHARED_UI | hits: 13 | first lines: 105, 112, 182, 187, 209, 347, 350, 383, 443, 463, 470, 497
- CONTROLLER_SERVICE | hits: 2 | first lines: 9, 15
- VALIDATOR | hits: 2 | first lines: 1, 240
- AUTH_RBAC | hits: 6 | first lines: 7, 9, 140, 144, 310, 325
- REALTIME | hits: 3 | first lines: 287, 575, 596
- PRISMA_DATABASE | hits: 6 | first lines: 2, 111, 126, 209, 296, 307
- TESTS | hits: 1 | first lines: 198

### apps/backend/src/modules/locations/location-publication.routes.ts
- LAYOUT | hits: 1 | first lines: 19
- API_ROUTE | hits: 4 | first lines: 32, 38, 48, 62
- CONTROLLER_SERVICE | hits: 3 | first lines: 7, 8, 15
- AUTH_RBAC | hits: 8 | first lines: 2, 4, 5, 6, 35, 41, 54, 68
- REALTIME | hits: 3 | first lines: 12, 39, 42

### apps/backend/src/modules/locations/location-publication.service.ts
- SHARED_UI | hits: 26 | first lines: 59, 63, 67, 83, 110, 130, 154, 158, 161, 364, 444, 528
- CONTROLLER_SERVICE | hits: 2 | first lines: 9, 10
- VALIDATOR | hits: 6 | first lines: 1, 7, 164, 190, 382, 454
- REALTIME | hits: 12 | first lines: 22, 186, 430, 438, 448, 455, 760, 774, 903, 939, 943, 949
- PRISMA_DATABASE | hits: 8 | first lines: 3, 158, 160, 250, 419, 535, 616, 958
- PRODUCTION_FLAGS | hits: 3 | first lines: 280, 601, 646
- TESTS | hits: 1 | first lines: 270

### apps/backend/src/modules/locations/location-report.routes.ts
- API_ROUTE | hits: 4 | first lines: 33, 53, 71, 89
- CONTROLLER_SERVICE | hits: 3 | first lines: 14, 18, 25
- AUTH_RBAC | hits: 8 | first lines: 5, 8, 9, 10, 37, 57, 75, 93

### apps/backend/src/modules/locations/location-report.service.ts
- SHARED_UI | hits: 21 | first lines: 93, 103, 115, 189, 228, 235, 245, 261, 289, 317, 334, 337
- CONTROLLER_SERVICE | hits: 4 | first lines: 18, 30, 34, 38
- VALIDATOR | hits: 2 | first lines: 1, 26
- AUTH_RBAC | hits: 4 | first lines: 16, 18, 162, 201
- PRISMA_DATABASE | hits: 6 | first lines: 4, 114, 149, 159, 244, 388

### apps/backend/src/modules/locations/location-suggestion.routes.ts
- API_ROUTE | hits: 2 | first lines: 28, 46
- CONTROLLER_SERVICE | hits: 3 | first lines: 11, 14, 18
- AUTH_RBAC | hits: 6 | first lines: 4, 6, 7, 8, 32, 50

### apps/backend/src/modules/locations/location-suggestion.service.ts
- SHARED_UI | hits: 13 | first lines: 64, 99, 104, 134, 147, 160, 172, 191, 251, 269, 301, 306
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 14
- VALIDATOR | hits: 1 | first lines: 1
- AUTH_RBAC | hits: 5 | first lines: 6, 8, 112, 273, 312
- PRISMA_DATABASE | hits: 4 | first lines: 2, 109, 146, 309
- TESTS | hits: 1 | first lines: 177

### apps/backend/src/modules/locations/location-verification.routes.ts
- LAYOUT | hits: 3 | first lines: 35, 56, 73
- API_ROUTE | hits: 3 | first lines: 30, 53, 68
- CONTROLLER_SERVICE | hits: 3 | first lines: 12, 15, 20
- AUTH_RBAC | hits: 7 | first lines: 5, 7, 8, 9, 39, 60, 77

### apps/backend/src/modules/locations/location-verification.service.ts
- SHARED_UI | hits: 26 | first lines: 76, 102, 105, 137, 176, 184, 185, 214, 227, 237, 257, 283
- CONTROLLER_SERVICE | hits: 1 | first lines: 15
- VALIDATOR | hits: 3 | first lines: 1, 7, 452
- REALTIME | hits: 3 | first lines: 373, 517, 542

### apps/backend/src/modules/media/media.dto.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 45
- VALIDATOR | hits: 1 | first lines: 16
- AUTH_RBAC | hits: 2 | first lines: 2, 45
- TESTS | hits: 1 | first lines: 33

### apps/backend/src/modules/media/media.repository.ts
- SHARED_UI | hits: 28 | first lines: 26, 27, 31, 32, 33, 58, 64, 72, 175, 201, 211, 216
- CONTROLLER_SERVICE | hits: 16 | first lines: 3, 9, 10, 23, 109, 495, 497, 498, 567, 585, 589, 590
- VALIDATOR | hits: 2 | first lines: 17, 84
- AUTH_RBAC | hits: 17 | first lines: 4, 9, 10, 12, 497, 501, 542, 568, 593, 595, 596, 597
- PRISMA_DATABASE | hits: 13 | first lines: 5, 25, 32, 33, 58, 64, 72, 249, 527, 557, 590, 598
- PRODUCTION_FLAGS | hits: 2 | first lines: 604, 619

### apps/backend/src/modules/media/media.types.ts
- AUTH_RBAC | hits: 1 | first lines: 8

### apps/backend/src/modules/media/media.validator.ts
- SHARED_UI | hits: 2 | first lines: 64, 65
- VALIDATOR | hits: 4 | first lines: 2, 4, 9, 11
- TESTS | hits: 1 | first lines: 32

### apps/backend/src/modules/media/media-access.policy.ts
- SHARED_UI | hits: 1 | first lines: 2
- CONTROLLER_SERVICE | hits: 1 | first lines: 8
- AUTH_RBAC | hits: 1 | first lines: 36

### apps/backend/src/modules/media/media-access.service.ts
- CONTROLLER_SERVICE | hits: 8 | first lines: 2, 9, 11, 15, 25, 38, 70, 111
- VALIDATOR | hits: 2 | first lines: 10, 28
- AUTH_RBAC | hits: 15 | first lines: 9, 11, 13, 21, 27, 29, 33, 81, 88, 90, 105, 109

### apps/backend/src/modules/media/media-file.limits.ts
- LAYOUT | hits: 2 | first lines: 68, 69
- REALTIME | hits: 2 | first lines: 22, 28
- PRODUCTION_FLAGS | hits: 12 | first lines: 15, 17, 18, 19, 20, 21, 22, 27, 28, 30, 37, 43

### apps/backend/src/modules/media/media-file.signature.ts
- SHARED_UI | hits: 2 | first lines: 3, 55
- VALIDATOR | hits: 1 | first lines: 41
- TESTS | hits: 1 | first lines: 29

### apps/backend/src/modules/media/media-file.validator.ts
- SHARED_UI | hits: 7 | first lines: 35, 36, 37, 38, 45, 49, 55
- VALIDATOR | hits: 7 | first lines: 2, 8, 12, 35, 36, 37, 44

### apps/backend/src/modules/media/media-local-storage.provider.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 16
- VALIDATOR | hits: 9 | first lines: 10, 11, 14, 15, 62, 67, 68, 69, 100
- REALTIME | hits: 1 | first lines: 135
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 135, 209

### apps/backend/src/modules/media/media-r2-delete-queue.service.ts
- SHARED_UI | hits: 6 | first lines: 112, 127, 219, 225, 301, 401
- CONTROLLER_SERVICE | hits: 1 | first lines: 23
- AUTH_RBAC | hits: 1 | first lines: 75
- PRISMA_DATABASE | hits: 4 | first lines: 8, 80, 179, 218
- PRODUCTION_FLAGS | hits: 10 | first lines: 41, 42, 43, 93, 94, 149, 150, 151, 152, 286
- DEPLOYMENT_STORAGE_EMAIL | hits: 6 | first lines: 2, 94, 150, 162, 164, 207
- ERROR_HANDLING | hits: 2 | first lines: 410, 464
- TESTS | hits: 5 | first lines: 63, 65, 69, 71, 156

### apps/backend/src/modules/media/media-r2-storage.provider.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 50
- VALIDATOR | hits: 4 | first lines: 19, 38, 311, 414
- REALTIME | hits: 1 | first lines: 464
- PRODUCTION_FLAGS | hits: 5 | first lines: 208, 209, 210, 216, 219
- DEPLOYMENT_STORAGE_EMAIL | hits: 7 | first lines: 8, 78, 81, 198, 205, 225, 228

### apps/backend/src/modules/media/media-repository.types.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 32

### apps/backend/src/modules/media/media-storage.service.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 8
- VALIDATOR | hits: 3 | first lines: 6, 35, 41
- PRODUCTION_FLAGS | hits: 3 | first lines: 17, 18, 36

### apps/backend/src/modules/media/media-storage.types.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- VALIDATOR | hits: 2 | first lines: 4, 14
- AUTH_RBAC | hits: 1 | first lines: 15

### apps/backend/src/modules/media/media-storage-key.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 2

### apps/backend/src/modules/media/media-storage-manifest.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 10
- VALIDATOR | hits: 4 | first lines: 5, 6, 7, 34

### apps/backend/src/modules/media/media-upload.authorization.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 10, 14
- VALIDATOR | hits: 2 | first lines: 12, 16
- AUTH_RBAC | hits: 6 | first lines: 5, 8, 14, 19, 26, 27

### apps/backend/src/modules/media/media-upload.controller.ts
- LAYOUT | hits: 1 | first lines: 39
- CONTROLLER_SERVICE | hits: 3 | first lines: 9, 11, 12
- VALIDATOR | hits: 2 | first lines: 6, 19
- AUTH_RBAC | hits: 1 | first lines: 5
- PRODUCTION_FLAGS | hits: 1 | first lines: 36

### apps/backend/src/modules/media/media-upload.multipart.ts
- LAYOUT | hits: 10 | first lines: 20, 21, 34, 89, 90, 91, 95, 96, 98, 99
- VALIDATOR | hits: 2 | first lines: 9, 111
- ERROR_HANDLING | hits: 3 | first lines: 48, 56, 71
- TESTS | hits: 1 | first lines: 36

### apps/backend/src/modules/media/media-upload.routes.ts
- LAYOUT | hits: 2 | first lines: 9, 13
- API_ROUTE | hits: 1 | first lines: 17
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 19
- AUTH_RBAC | hits: 3 | first lines: 4, 5, 18
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 12

### apps/backend/src/modules/media/media-upload.service.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 31
- AUTH_RBAC | hits: 6 | first lines: 6, 7, 21, 25, 27, 37
- ERROR_HANDLING | hits: 2 | first lines: 55, 58

### apps/backend/src/modules/media/media-video.validator.ts
- SHARED_UI | hits: 6 | first lines: 27, 28, 29, 30, 35, 36

### apps/backend/src/modules/media/media-video-response.ts
- LAYOUT | hits: 1 | first lines: 13
- AUTH_RBAC | hits: 1 | first lines: 5

### apps/backend/src/modules/media/media-write.config.ts
- PRODUCTION_FLAGS | hits: 6 | first lines: 4, 5, 6, 7, 8, 13

### apps/backend/src/modules/media/profile-media.service.ts
- SHARED_UI | hits: 4 | first lines: 52, 54, 112, 113
- CONTROLLER_SERVICE | hits: 8 | first lines: 9, 11, 12, 13, 19, 62, 77, 91
- VALIDATOR | hits: 1 | first lines: 15
- AUTH_RBAC | hits: 7 | first lines: 7, 11, 19, 20, 21, 55, 80

### apps/backend/src/modules/media/profile-media.types.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 3

### apps/backend/src/modules/media/profile-media.validator.ts
- SHARED_UI | hits: 2 | first lines: 14, 15
- VALIDATOR | hits: 3 | first lines: 3, 4, 15

### apps/backend/src/modules/media/profile-media-projection.ts
- CONTROLLER_SERVICE | hits: 5 | first lines: 9, 11, 12, 50, 68
- VALIDATOR | hits: 2 | first lines: 8, 42
- AUTH_RBAC | hits: 1 | first lines: 41

### apps/backend/src/modules/messages/message.repository.ts
- SHARED_UI | hits: 6 | first lines: 5, 14, 27, 48, 56, 74
- CONTROLLER_SERVICE | hits: 5 | first lines: 8, 9, 14, 15, 34
- AUTH_RBAC | hits: 12 | first lines: 2, 3, 9, 21, 22, 24, 36, 39, 46, 49, 68, 70
- MESSENGER_NOTIFICATION | hits: 24 | first lines: 4, 6, 8, 9, 11, 21, 22, 24, 27, 29, 35, 36
- PRISMA_DATABASE | hits: 2 | first lines: 55, 73
- PRODUCTION_FLAGS | hits: 1 | first lines: 22
- TESTS | hits: 1 | first lines: 19

### apps/backend/src/modules/messages/message.routes.ts
- LAYOUT | hits: 1 | first lines: 12
- CONTROLLER_SERVICE | hits: 1 | first lines: 7
- AUTH_RBAC | hits: 8 | first lines: 1, 3, 4, 5, 8, 13, 14, 15

### apps/backend/src/modules/messages/message-http.controller.ts
- SHARED_UI | hits: 9 | first lines: 3, 4, 42, 49, 51, 56, 57, 66, 74
- CONTROLLER_SERVICE | hits: 7 | first lines: 4, 5, 6, 7, 8, 24, 48
- AUTH_RBAC | hits: 13 | first lines: 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 45, 46
- MESSENGER_NOTIFICATION | hits: 9 | first lines: 4, 9, 23, 30, 32, 45, 48, 49, 55
- PRODUCTION_FLAGS | hits: 2 | first lines: 29, 30

### apps/backend/src/modules/messages/message-prisma-test.adapter.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 3, 6, 8

### apps/backend/src/modules/messages/message-query.service.ts
- SHARED_UI | hits: 3 | first lines: 3, 4, 36
- CONTROLLER_SERVICE | hits: 4 | first lines: 8, 9, 26, 32
- AUTH_RBAC | hits: 6 | first lines: 2, 8, 23, 24, 38, 53
- MESSENGER_NOTIFICATION | hits: 9 | first lines: 8, 21, 23, 30, 32, 34, 35, 51, 52
- PRODUCTION_FLAGS | hits: 1 | first lines: 21
- TESTS | hits: 1 | first lines: 17

### apps/backend/src/modules/messages/message-read-status.service.ts
- SHARED_UI | hits: 4 | first lines: 15, 51, 61, 62
- CONTROLLER_SERVICE | hits: 5 | first lines: 7, 8, 9, 29, 32
- AUTH_RBAC | hits: 8 | first lines: 2, 7, 9, 19, 20, 33, 40, 41
- MESSENGER_NOTIFICATION | hits: 17 | first lines: 1, 3, 7, 8, 12, 17, 19, 25, 29, 32, 38, 39
- PRISMA_DATABASE | hits: 1 | first lines: 50
- PRODUCTION_FLAGS | hits: 1 | first lines: 17

### apps/backend/src/modules/messages/message-report.service.ts
- SHARED_UI | hits: 14 | first lines: 4, 21, 35, 38, 39, 43, 46, 48, 59, 69, 70, 78
- CONTROLLER_SERVICE | hits: 5 | first lines: 10, 11, 12, 37, 68
- AUTH_RBAC | hits: 13 | first lines: 2, 10, 12, 17, 18, 23, 24, 40, 44, 53, 57, 71
- MESSENGER_NOTIFICATION | hits: 22 | first lines: 10, 11, 16, 17, 22, 23, 35, 36, 37, 38, 39, 41
- PRISMA_DATABASE | hits: 9 | first lines: 35, 36, 43, 46, 47, 48, 59, 82, 84
- PRODUCTION_FLAGS | hits: 1 | first lines: 22

### apps/backend/src/modules/messages/message-write.service.ts
- SHARED_UI | hits: 12 | first lines: 14, 29, 30, 40, 49, 56, 57, 62, 67, 68, 75, 76
- CONTROLLER_SERVICE | hits: 4 | first lines: 8, 9, 10, 55
- AUTH_RBAC | hits: 14 | first lines: 2, 10, 16, 27, 35, 38, 45, 52, 58, 59, 69, 70
- MESSENGER_NOTIFICATION | hits: 33 | first lines: 5, 8, 9, 10, 12, 15, 16, 26, 27, 28, 30, 32
- PRISMA_DATABASE | hits: 9 | first lines: 29, 30, 40, 49, 53, 61, 62, 71, 79
- PRODUCTION_FLAGS | hits: 1 | first lines: 15

### apps/backend/src/modules/messenger/messenger.routes.ts
- LAYOUT | hits: 5 | first lines: 31, 59, 215, 489, 493
- API_ROUTE | hits: 62 | first lines: 41, 42, 43, 90, 111, 134, 157, 180, 203, 204, 205, 206
- CONTROLLER_SERVICE | hits: 30 | first lines: 1, 5, 7, 12, 13, 14, 15, 16, 24, 25, 27, 28
- VALIDATOR | hits: 1 | first lines: 23
- AUTH_RBAC | hits: 13 | first lines: 19, 20, 21, 22, 40, 43, 81, 86, 230, 231, 329, 362
- MESSENGER_NOTIFICATION | hits: 117 | first lines: 1, 3, 4, 5, 13, 14, 15, 16, 24, 25, 27, 28
- PRODUCTION_FLAGS | hits: 11 | first lines: 47, 50, 51, 52, 53, 212, 327, 328, 471, 479, 486

### apps/backend/src/modules/messenger/messenger-aid-context.service.ts
- SHARED_UI | hits: 4 | first lines: 68, 75, 119, 126
- CONTROLLER_SERVICE | hits: 4 | first lines: 8, 10, 11, 27
- VALIDATOR | hits: 1 | first lines: 14
- MESSENGER_NOTIFICATION | hits: 14 | first lines: 7, 8, 10, 11, 14, 16, 20, 22, 26, 27, 28, 30
- PRODUCTION_FLAGS | hits: 2 | first lines: 37, 88

### apps/backend/src/modules/messenger/messenger-conversation.policy.ts
- MESSENGER_NOTIFICATION | hits: 14 | first lines: 1, 2, 3, 10, 13, 18, 19, 20, 23, 24, 25, 29

### apps/backend/src/modules/messenger/messenger-conversation.repository.ts
- SHARED_UI | hits: 11 | first lines: 12, 18, 21, 32, 59, 61, 62, 74, 83, 87, 88
- CONTROLLER_SERVICE | hits: 1 | first lines: 8
- MESSENGER_NOTIFICATION | hits: 31 | first lines: 4, 7, 8, 9, 12, 19, 21, 22, 23, 24, 25, 27
- PRISMA_DATABASE | hits: 2 | first lines: 8, 11
- PRODUCTION_FLAGS | hits: 1 | first lines: 55

### apps/backend/src/modules/messenger/messenger-conversation.service.ts
- SHARED_UI | hits: 10 | first lines: 217, 267, 268, 283, 287, 288, 295, 296, 300, 301
- CONTROLLER_SERVICE | hits: 12 | first lines: 5, 7, 9, 10, 114, 126, 240, 275, 277, 290, 297, 306
- VALIDATOR | hits: 2 | first lines: 12, 301
- AUTH_RBAC | hits: 9 | first lines: 5, 68, 72, 77, 78, 113, 118, 190, 233
- MESSENGER_NOTIFICATION | hits: 56 | first lines: 10, 11, 12, 15, 23, 25, 29, 33, 40, 42, 43, 53
- PRISMA_DATABASE | hits: 12 | first lines: 1, 71, 73, 76, 112, 186, 191, 196, 206, 216, 236, 280
- PRODUCTION_FLAGS | hits: 13 | first lines: 25, 31, 39, 40, 41, 42, 43, 54, 61, 74, 144, 210
- ERROR_HANDLING | hits: 1 | first lines: 167
- TESTS | hits: 1 | first lines: 162

### apps/backend/src/modules/messenger/messenger-conversation.validator.ts
- SHARED_UI | hits: 6 | first lines: 10, 11, 15, 16, 20, 21
- VALIDATOR | hits: 5 | first lines: 1, 2, 11, 16, 21
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 5, 18, 29

### apps/backend/src/modules/messenger/messenger-group.policy.ts
- TESTS | hits: 2 | first lines: 3, 4

### apps/backend/src/modules/messenger/messenger-group.service.ts
- SHARED_UI | hits: 7 | first lines: 16, 19, 21, 23, 26, 27, 30
- CONTROLLER_SERVICE | hits: 4 | first lines: 4, 5, 20, 32
- AUTH_RBAC | hits: 1 | first lines: 25
- REALTIME | hits: 4 | first lines: 9, 23, 27, 35
- MESSENGER_NOTIFICATION | hits: 21 | first lines: 4, 7, 8, 9, 10, 16, 19, 21, 22, 23, 24, 25
- PRISMA_DATABASE | hits: 12 | first lines: 16, 17, 19, 20, 21, 26, 27, 30, 31, 32, 33, 34
- PRODUCTION_FLAGS | hits: 1 | first lines: 10

### apps/backend/src/modules/messenger/messenger-media.policy.ts
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 1, 2, 4, 5, 6
- TESTS | hits: 2 | first lines: 6, 7

### apps/backend/src/modules/messenger/messenger-media.routes.ts
- LAYOUT | hits: 2 | first lines: 12, 15
- CONTROLLER_SERVICE | hits: 4 | first lines: 7, 9, 13, 14
- AUTH_RBAC | hits: 3 | first lines: 3, 7, 13
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 6, 7, 8, 12, 13
- TESTS | hits: 1 | first lines: 12

### apps/backend/src/modules/messenger/messenger-media.service.ts
- SHARED_UI | hits: 4 | first lines: 34, 35, 39, 49
- CONTROLLER_SERVICE | hits: 6 | first lines: 3, 4, 14, 33, 38, 48
- VALIDATOR | hits: 3 | first lines: 5, 8, 26
- AUTH_RBAC | hits: 2 | first lines: 12, 17
- REALTIME | hits: 2 | first lines: 7, 41
- MESSENGER_NOTIFICATION | hits: 34 | first lines: 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 16, 17
- PRISMA_DATABASE | hits: 2 | first lines: 37, 49
- PRODUCTION_FLAGS | hits: 3 | first lines: 13, 32, 38

### apps/backend/src/modules/messenger/messenger-media.storage.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 9
- MESSENGER_NOTIFICATION | hits: 7 | first lines: 6, 11, 21, 22, 23, 28, 29
- PRODUCTION_FLAGS | hits: 1 | first lines: 11

### apps/backend/src/modules/messenger/messenger-message.policy.ts
- SHARED_UI | hits: 3 | first lines: 6, 7, 8
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 17, 19, 31, 33, 43, 45

### apps/backend/src/modules/messenger/messenger-message.repository.ts
- SHARED_UI | hits: 5 | first lines: 10, 20, 35, 54, 61
- CONTROLLER_SERVICE | hits: 3 | first lines: 4, 6, 68
- AUTH_RBAC | hits: 1 | first lines: 4
- MESSENGER_NOTIFICATION | hits: 24 | first lines: 2, 4, 6, 8, 9, 10, 18, 20, 24, 26, 31, 32
- PRISMA_DATABASE | hits: 3 | first lines: 6, 9, 65
- PRODUCTION_FLAGS | hits: 1 | first lines: 67

### apps/backend/src/modules/messenger/messenger-message.service.ts
- SHARED_UI | hits: 1 | first lines: 72
- CONTROLLER_SERVICE | hits: 8 | first lines: 8, 9, 10, 18, 19, 27, 45, 60
- VALIDATOR | hits: 1 | first lines: 12
- REALTIME | hits: 2 | first lines: 1, 75
- MESSENGER_NOTIFICATION | hits: 35 | first lines: 1, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16
- PRODUCTION_FLAGS | hits: 3 | first lines: 34, 49, 52

### apps/backend/src/modules/messenger/messenger-message.validator.ts
- SHARED_UI | hits: 6 | first lines: 12, 13, 17, 18, 24, 25
- VALIDATOR | hits: 5 | first lines: 1, 2, 13, 18, 25
- MESSENGER_NOTIFICATION | hits: 11 | first lines: 4, 6, 7, 8, 12, 13, 15, 17, 18, 24, 25

### apps/backend/src/modules/messenger/messenger-message-actions.service.ts
- SHARED_UI | hits: 11 | first lines: 20, 21, 22, 25, 26, 27, 28, 32, 33, 44, 45
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 9, 38
- VALIDATOR | hits: 3 | first lines: 1, 4, 19
- REALTIME | hits: 2 | first lines: 11, 47
- MESSENGER_NOTIFICATION | hits: 19 | first lines: 6, 7, 8, 9, 10, 11, 12, 18, 20, 23, 24, 25
- PRISMA_DATABASE | hits: 3 | first lines: 25, 33, 34
- PRODUCTION_FLAGS | hits: 1 | first lines: 37

### apps/backend/src/modules/messenger/messenger-message-social.service.ts
- SHARED_UI | hits: 19 | first lines: 23, 24, 25, 30, 33, 44, 45, 48, 51, 52, 53, 55
- CONTROLLER_SERVICE | hits: 5 | first lines: 8, 9, 10, 27, 67
- VALIDATOR | hits: 3 | first lines: 1, 4, 21
- REALTIME | hits: 2 | first lines: 12, 94
- MESSENGER_NOTIFICATION | hits: 25 | first lines: 6, 7, 8, 9, 10, 11, 12, 13, 18, 20, 23, 26
- PRISMA_DATABASE | hits: 4 | first lines: 44, 49, 52, 53
- PRODUCTION_FLAGS | hits: 1 | first lines: 70

### apps/backend/src/modules/messenger/messenger-notice.service.ts
- SHARED_UI | hits: 1 | first lines: 7
- CONTROLLER_SERVICE | hits: 1 | first lines: 2
- AUTH_RBAC | hits: 1 | first lines: 3
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 2, 4, 5, 6, 7, 8
- PRISMA_DATABASE | hits: 2 | first lines: 5, 7
- PRODUCTION_FLAGS | hits: 1 | first lines: 6

### apps/backend/src/modules/messenger/messenger-preferences.service.ts
- SHARED_UI | hits: 1 | first lines: 20
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 9, 23
- VALIDATOR | hits: 1 | first lines: 10
- AUTH_RBAC | hits: 2 | first lines: 23, 26
- REALTIME | hits: 2 | first lines: 11, 42
- MESSENGER_NOTIFICATION | hits: 19 | first lines: 5, 6, 7, 8, 9, 10, 11, 18, 20, 23, 24, 26
- PRISMA_DATABASE | hits: 5 | first lines: 19, 20, 23, 36, 37
- TESTS | hits: 1 | first lines: 15

### apps/backend/src/modules/messenger/messenger-reading.service.ts
- SHARED_UI | hits: 8 | first lines: 18, 19, 20, 24, 36, 44, 45, 48
- CONTROLLER_SERVICE | hits: 4 | first lines: 7, 8, 30, 47
- VALIDATOR | hits: 1 | first lines: 9
- REALTIME | hits: 2 | first lines: 10, 41
- MESSENGER_NOTIFICATION | hits: 26 | first lines: 4, 5, 6, 7, 8, 9, 10, 11, 21, 24, 26, 28
- PRISMA_DATABASE | hits: 5 | first lines: 23, 24, 36, 38, 48
- TESTS | hits: 2 | first lines: 15, 20

### apps/backend/src/modules/messenger/messenger-realtime.events.ts
- REALTIME | hits: 7 | first lines: 4, 5, 6, 8, 9, 11, 12
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 1, 2, 3, 5, 11, 13

### apps/backend/src/modules/messenger/messenger-realtime.socket.ts
- SHARED_UI | hits: 3 | first lines: 69, 113, 114
- CONTROLLER_SERVICE | hits: 5 | first lines: 3, 6, 7, 9, 95
- VALIDATOR | hits: 2 | first lines: 8, 52
- AUTH_RBAC | hits: 14 | first lines: 6, 7, 8, 44, 45, 51, 53, 54, 59, 60, 66, 74
- REALTIME | hits: 18 | first lines: 5, 10, 14, 17, 28, 40, 45, 64, 80, 96, 97, 98
- MESSENGER_NOTIFICATION | hits: 40 | first lines: 2, 3, 9, 10, 14, 17, 18, 26, 27, 28, 39, 40
- PRODUCTION_FLAGS | hits: 12 | first lines: 17, 18, 19, 23, 25, 26, 27, 28, 33, 46, 92, 94
- TESTS | hits: 1 | first lines: 36

### apps/backend/src/modules/messenger/messenger-report-review.policy.ts
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 4, 11

### apps/backend/src/modules/messenger/messenger-report-review.service.ts
- SHARED_UI | hits: 4 | first lines: 38, 43, 46, 48
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 2 | first lines: 5, 32
- MESSENGER_NOTIFICATION | hits: 15 | first lines: 7, 9, 10, 13, 16, 17, 18, 25, 36, 38, 41, 43
- PRISMA_DATABASE | hits: 6 | first lines: 1, 31, 37, 38, 43, 48
- PRODUCTION_FLAGS | hits: 10 | first lines: 10, 12, 13, 14, 15, 16, 17, 18, 21, 34
- TESTS | hits: 2 | first lines: 30, 47

### apps/backend/src/modules/messenger/messenger-request.service.ts
- SHARED_UI | hits: 6 | first lines: 15, 22, 33, 36, 39, 41
- CONTROLLER_SERVICE | hits: 6 | first lines: 4, 5, 6, 23, 25, 41
- REALTIME | hits: 2 | first lines: 8, 41
- MESSENGER_NOTIFICATION | hits: 23 | first lines: 4, 5, 8, 9, 10, 17, 19, 21, 22, 24, 25, 26
- PRISMA_DATABASE | hits: 8 | first lines: 15, 20, 22, 23, 32, 36, 39, 40
- PRODUCTION_FLAGS | hits: 1 | first lines: 10
- TESTS | hits: 1 | first lines: 12

### apps/backend/src/modules/messenger/messenger-request-revocation.ts
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 5
- PRISMA_DATABASE | hits: 1 | first lines: 5

### apps/backend/src/modules/messenger/messenger-safety.service.ts
- SHARED_UI | hits: 6 | first lines: 28, 51, 53, 55, 56, 67
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 9, 26
- VALIDATOR | hits: 1 | first lines: 10
- AUTH_RBAC | hits: 3 | first lines: 26, 32, 71
- REALTIME | hits: 3 | first lines: 11, 45, 78
- MESSENGER_NOTIFICATION | hits: 34 | first lines: 5, 6, 7, 8, 9, 10, 11, 20, 26, 28, 31, 32
- PRISMA_DATABASE | hits: 10 | first lines: 26, 27, 28, 39, 41, 51, 66, 67, 75, 76
- TESTS | hits: 2 | first lines: 17, 63

### apps/backend/src/modules/moderation/admin-aid-management.service.ts
- SHARED_UI | hits: 25 | first lines: 7, 88, 89, 94, 95, 128, 137, 140, 142, 182, 194, 197
- VALIDATOR | hits: 3 | first lines: 2, 6, 104
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 43, 438, 628, 632
- PRISMA_DATABASE | hits: 5 | first lines: 3, 99, 287, 300, 505
- PRODUCTION_FLAGS | hits: 17 | first lines: 13, 14, 15, 69, 75, 76, 77, 230, 248, 259, 726, 741

### apps/backend/src/modules/moderation/admin-aid-monitor.service.ts
- SHARED_UI | hits: 22 | first lines: 12, 46, 47, 61, 62, 119, 126, 129, 157, 165, 168, 198
- VALIDATOR | hits: 2 | first lines: 1, 8
- PRISMA_DATABASE | hits: 2 | first lines: 2, 93
- PRODUCTION_FLAGS | hits: 10 | first lines: 50, 54, 55, 382, 390, 404, 405, 406, 407, 410

### apps/backend/src/modules/moderation/admin-catalog.service.ts
- SHARED_UI | hits: 46 | first lines: 15, 134, 158, 179, 211, 226, 311, 332, 359, 374, 453, 474
- VALIDATOR | hits: 2 | first lines: 2, 11
- PRISMA_DATABASE | hits: 4 | first lines: 5, 120, 139, 1395
- PRODUCTION_FLAGS | hits: 11 | first lines: 87, 88, 89, 1387, 1410, 1420, 1472, 1473, 1474, 1475, 1478

### apps/backend/src/modules/moderation/admin-group-management.service.ts
- SHARED_UI | hits: 31 | first lines: 7, 69, 73, 99, 109, 112, 156, 157, 161, 162, 183, 191
- VALIDATOR | hits: 4 | first lines: 2, 6, 82, 587
- AUTH_RBAC | hits: 1 | first lines: 292
- PRISMA_DATABASE | hits: 8 | first lines: 3, 77, 178, 182, 333, 573, 702, 706
- PRODUCTION_FLAGS | hits: 12 | first lines: 13, 14, 15, 47, 53, 54, 55, 58, 145, 169, 321, 668

### apps/backend/src/modules/moderation/admin-nova-chat.service.ts
- SHARED_UI | hits: 9 | first lines: 120, 126, 161, 164, 165, 185, 186, 225, 237
- CONTROLLER_SERVICE | hits: 1 | first lines: 18
- VALIDATOR | hits: 1 | first lines: 3
- AUTH_RBAC | hits: 3 | first lines: 78, 151, 251
- PRISMA_DATABASE | hits: 2 | first lines: 5, 80
- PRODUCTION_FLAGS | hits: 4 | first lines: 73, 74, 94, 187
- DEPLOYMENT_STORAGE_EMAIL | hits: 2 | first lines: 44, 189

### apps/backend/src/modules/moderation/admin-nova-provider.service.ts
- LAYOUT | hits: 3 | first lines: 87, 98, 100
- API_CLIENT | hits: 5 | first lines: 90, 234, 236, 246, 250
- VALIDATOR | hits: 1 | first lines: 1
- AUTH_RBAC | hits: 3 | first lines: 72, 272, 374
- PRISMA_DATABASE | hits: 2 | first lines: 3, 74
- PRODUCTION_FLAGS | hits: 6 | first lines: 60, 62, 134, 294, 299, 326
- DEPLOYMENT_STORAGE_EMAIL | hits: 9 | first lines: 34, 35, 46, 176, 195, 197, 198, 210, 214
- TESTS | hits: 1 | first lines: 201

### apps/backend/src/modules/moderation/admin-nova-statistics.service.ts
- AUTH_RBAC | hits: 2 | first lines: 47, 48
- PRISMA_DATABASE | hits: 3 | first lines: 1, 37, 260
- PRODUCTION_FLAGS | hits: 2 | first lines: 11, 13

### apps/backend/src/modules/moderation/admin-organization-management.service.ts
- SHARED_UI | hits: 52 | first lines: 7, 102, 107, 117, 189, 190, 195, 196, 230, 236, 278, 284
- VALIDATOR | hits: 4 | first lines: 2, 6, 206, 624
- PRISMA_DATABASE | hits: 10 | first lines: 3, 97, 101, 201, 356, 366, 491, 602, 787, 791
- PRODUCTION_FLAGS | hits: 19 | first lines: 13, 14, 15, 171, 177, 178, 179, 315, 331, 342, 390, 562

### apps/backend/src/modules/moderation/admin-post-policy.ts
- REALTIME | hits: 1 | first lines: 1

### apps/backend/src/modules/moderation/moderation.authorization.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 8
- VALIDATOR | hits: 3 | first lines: 10, 27, 28
- AUTH_RBAC | hits: 20 | first lines: 4, 7, 8, 12, 14, 17, 19, 20, 25, 28, 29, 30
- PRISMA_DATABASE | hits: 1 | first lines: 42

### apps/backend/src/modules/moderation/moderation.controller.ts
- LAYOUT | hits: 2 | first lines: 8, 15
- CONTROLLER_SERVICE | hits: 3 | first lines: 5, 6, 13
- VALIDATOR | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 1 | first lines: 3

### apps/backend/src/modules/moderation/moderation.dto.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 1, 4

### apps/backend/src/modules/moderation/moderation.repository.ts
- SHARED_UI | hits: 26 | first lines: 54, 55, 58, 59, 61, 63, 65, 68, 69, 70, 71, 98
- CONTROLLER_SERVICE | hits: 17 | first lines: 1, 2, 4, 13, 14, 95, 96, 145, 204, 206, 207, 209
- VALIDATOR | hits: 1 | first lines: 12
- AUTH_RBAC | hits: 4 | first lines: 206, 209, 216, 217
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 291
- PRISMA_DATABASE | hits: 6 | first lines: 6, 82, 95, 206, 301, 312
- PRODUCTION_FLAGS | hits: 2 | first lines: 322, 323
- TESTS | hits: 2 | first lines: 231, 254

### apps/backend/src/modules/moderation/moderation.routes.ts
- LAYOUT | hits: 28 | first lines: 57, 101, 137, 230, 322, 339, 356, 373, 388, 404, 420, 436
- API_ROUTE | hits: 35 | first lines: 39, 92, 122, 167, 318, 334, 352, 369, 383, 400, 415, 432
- CONTROLLER_SERVICE | hits: 31 | first lines: 5, 9, 11, 16, 17, 18, 19, 20, 21, 24, 25, 26
- VALIDATOR | hits: 1 | first lines: 33
- AUTH_RBAC | hits: 40 | first lines: 14, 30, 32, 43, 94, 124, 169, 180, 319, 335, 353, 370
- PRISMA_DATABASE | hits: 2 | first lines: 13, 178
- PRODUCTION_FLAGS | hits: 1 | first lines: 185
- DEPLOYMENT_STORAGE_EMAIL | hits: 8 | first lines: 194, 200, 201, 260, 261, 262, 264, 265
- TESTS | hits: 1 | first lines: 210

### apps/backend/src/modules/moderation/moderation.service.ts
- SHARED_UI | hits: 6 | first lines: 92, 93, 94, 95, 101, 105
- CONTROLLER_SERVICE | hits: 6 | first lines: 9, 10, 43, 60, 98, 125
- VALIDATOR | hits: 5 | first lines: 12, 38, 53, 90, 118
- AUTH_RBAC | hits: 2 | first lines: 113, 114
- PRODUCTION_FLAGS | hits: 3 | first lines: 19, 20, 89

### apps/backend/src/modules/moderation/moderation.types.ts
- AUTH_RBAC | hits: 1 | first lines: 18

### apps/backend/src/modules/moderation/moderation.validator.ts
- VALIDATOR | hits: 2 | first lines: 2, 3
- PRISMA_DATABASE | hits: 1 | first lines: 12

### apps/backend/src/modules/moderation/moderation-comment-admin.service.ts
- SHARED_UI | hits: 15 | first lines: 7, 25, 54, 57, 58, 59, 60, 93, 94, 117, 130, 151
- VALIDATOR | hits: 3 | first lines: 1, 6, 52
- REALTIME | hits: 1 | first lines: 24
- PRISMA_DATABASE | hits: 7 | first lines: 2, 25, 50, 54, 113, 116, 258
- PRODUCTION_FLAGS | hits: 13 | first lines: 21, 31, 37, 38, 39, 69, 76, 82, 83, 84, 85, 105

### apps/backend/src/modules/moderation/moderation-community-queue.service.ts
- SHARED_UI | hits: 20 | first lines: 9, 13, 17, 18, 19, 25, 51, 52, 56, 62, 63, 73
- CONTROLLER_SERVICE | hits: 1 | first lines: 1
- VALIDATOR | hits: 4 | first lines: 2, 8, 23, 55
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 112
- PRISMA_DATABASE | hits: 8 | first lines: 5, 13, 20, 53, 56, 74, 80, 103
- PRODUCTION_FLAGS | hits: 7 | first lines: 12, 35, 41, 42, 43, 69, 94

### apps/backend/src/modules/moderation/moderation-post-admin.service.ts
- SHARED_UI | hits: 13 | first lines: 7, 39, 40, 46, 77, 78, 101, 114, 133, 175, 402, 418
- CONTROLLER_SERVICE | hits: 1 | first lines: 1
- VALIDATOR | hits: 3 | first lines: 2, 6, 43
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 422
- PRISMA_DATABASE | hits: 4 | first lines: 3, 41, 97, 100
- PRODUCTION_FLAGS | hits: 13 | first lines: 17, 22, 28, 29, 30, 51, 60, 66, 67, 68, 69, 89

### apps/backend/src/modules/moderation/moderation-post-media.service.ts
- SHARED_UI | hits: 26 | first lines: 9, 37, 38, 41, 45, 60, 61, 100, 106, 107, 112, 119
- CONTROLLER_SERVICE | hits: 6 | first lines: 1, 12, 13, 43, 96, 102
- VALIDATOR | hits: 3 | first lines: 2, 10, 111
- REALTIME | hits: 1 | first lines: 45
- PRISMA_DATABASE | hits: 13 | first lines: 6, 39, 98, 108, 112, 159, 198, 206, 212, 218, 224, 232
- PRODUCTION_FLAGS | hits: 14 | first lines: 18, 21, 22, 31, 32, 49, 79, 82, 83, 84, 92, 132
- ERROR_HANDLING | hits: 2 | first lines: 562, 587
- TESTS | hits: 1 | first lines: 47

### apps/backend/src/modules/moderation/moderation-queue.controller.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 7
- VALIDATOR | hits: 2 | first lines: 4, 12
- AUTH_RBAC | hits: 1 | first lines: 2
- PRODUCTION_FLAGS | hits: 1 | first lines: 10

### apps/backend/src/modules/moderation/moderation-snapshot-token.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- AUTH_RBAC | hits: 11 | first lines: 10, 13, 20, 21, 22, 27, 32, 33, 36, 37, 53
- TESTS | hits: 1 | first lines: 48

### apps/backend/src/modules/moderation/moderation-transition.policy.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 42, 61
- VALIDATOR | hits: 1 | first lines: 60
- AUTH_RBAC | hits: 3 | first lines: 3, 41, 72

### apps/backend/src/modules/mutual-aid/aid-activity-progress.service.ts
- SHARED_UI | hits: 8 | first lines: 94, 101, 108, 119, 172, 180, 186, 199
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 360
- PRISMA_DATABASE | hits: 1 | first lines: 10

### apps/backend/src/modules/mutual-aid/aid-agreement.authorization.ts
- SHARED_UI | hits: 10 | first lines: 69, 73, 75, 174, 229, 235, 321, 327, 452, 458
- CONTROLLER_SERVICE | hits: 4 | first lines: 22, 23, 27, 201
- VALIDATOR | hits: 4 | first lines: 7, 19, 75, 430
- AUTH_RBAC | hits: 10 | first lines: 56, 185, 187, 193, 197, 411, 415, 418, 431, 469
- MESSENGER_NOTIFICATION | hits: 16 | first lines: 22, 23, 40, 51, 84, 85, 188, 200, 201, 205, 208, 212
- PRISMA_DATABASE | hits: 4 | first lines: 33, 412, 451, 457
- PRODUCTION_FLAGS | hits: 5 | first lines: 103, 104, 417, 422, 423

### apps/backend/src/modules/mutual-aid/aid-agreement.lifecycle.ts
- SHARED_UI | hits: 2 | first lines: 31, 100
- PRISMA_DATABASE | hits: 1 | first lines: 13

### apps/backend/src/modules/mutual-aid/aid-agreement.policy.ts
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 15

### apps/backend/src/modules/mutual-aid/aid-agreement.repository.ts
- SHARED_UI | hits: 25 | first lines: 30, 35, 162, 164, 166, 170, 188, 211, 213, 216, 219, 225
- CONTROLLER_SERVICE | hits: 1 | first lines: 154
- AUTH_RBAC | hits: 1 | first lines: 155
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 25, 52, 76, 204, 260, 261
- PRISMA_DATABASE | hits: 2 | first lines: 20, 32

### apps/backend/src/modules/mutual-aid/aid-agreement.service.ts
- SHARED_UI | hits: 14 | first lines: 143, 145, 157, 163, 276, 280, 334, 521, 533, 537, 607, 612
- CONTROLLER_SERVICE | hits: 4 | first lines: 4, 23, 28, 48
- VALIDATOR | hits: 3 | first lines: 7, 614, 700
- AUTH_RBAC | hits: 9 | first lines: 2, 23, 35, 40, 113, 441, 543, 626, 712
- REALTIME | hits: 5 | first lines: 31, 32, 673, 798, 801
- MESSENGER_NOTIFICATION | hits: 20 | first lines: 26, 27, 28, 31, 32, 128, 129, 460, 461, 539, 576, 577
- PRISMA_DATABASE | hits: 2 | first lines: 58, 114

### apps/backend/src/modules/mutual-aid/aid-completion.commands.ts
- SHARED_UI | hits: 22 | first lines: 29, 32, 33, 34, 35, 41, 42, 48, 49, 55, 56, 57

### apps/backend/src/modules/mutual-aid/aid-completion.history.ts
- SHARED_UI | hits: 1 | first lines: 81
- CONTROLLER_SERVICE | hits: 6 | first lines: 8, 11, 13, 14, 20, 59
- VALIDATOR | hits: 1 | first lines: 17
- AUTH_RBAC | hits: 3 | first lines: 8, 46, 76
- MESSENGER_NOTIFICATION | hits: 14 | first lines: 10, 11, 13, 14, 17, 53, 58, 59, 62, 66, 116, 168
- PRISMA_DATABASE | hits: 1 | first lines: 80
- PRODUCTION_FLAGS | hits: 2 | first lines: 69, 73

### apps/backend/src/modules/mutual-aid/aid-completion.integrity.ts
- SHARED_UI | hits: 6 | first lines: 110, 122, 128, 253, 280, 302
- CONTROLLER_SERVICE | hits: 1 | first lines: 12
- PRISMA_DATABASE | hits: 1 | first lines: 26

### apps/backend/src/modules/mutual-aid/aid-completion.integrity-policy.ts
- TESTS | hits: 2 | first lines: 28, 30

### apps/backend/src/modules/mutual-aid/aid-completion.ledger.ts
- TESTS | hits: 2 | first lines: 95, 139

### apps/backend/src/modules/mutual-aid/aid-completion.policy.ts
- SHARED_UI | hits: 11 | first lines: 19, 149, 152, 157, 158, 165, 168, 170, 173, 176, 237
- VALIDATOR | hits: 4 | first lines: 79, 122, 181, 185
- TESTS | hits: 1 | first lines: 102

### apps/backend/src/modules/mutual-aid/aid-completion.reconciliation.ts
- SHARED_UI | hits: 9 | first lines: 45, 50, 76, 106, 134, 140, 304, 334, 690
- CONTROLLER_SERVICE | hits: 1 | first lines: 15
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 522
- PRISMA_DATABASE | hits: 1 | first lines: 30

### apps/backend/src/modules/mutual-aid/aid-completion.repository.ts
- SHARED_UI | hits: 1 | first lines: 120
- CONTROLLER_SERVICE | hits: 2 | first lines: 22, 34
- AUTH_RBAC | hits: 5 | first lines: 2, 12, 35, 46, 49
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 36, 89, 90
- PRISMA_DATABASE | hits: 1 | first lines: 32

### apps/backend/src/modules/mutual-aid/aid-completion.retry.ts
- SHARED_UI | hits: 2 | first lines: 61, 197
- CONTROLLER_SERVICE | hits: 1 | first lines: 13
- VALIDATOR | hits: 2 | first lines: 1, 140
- PRISMA_DATABASE | hits: 1 | first lines: 21
- PRODUCTION_FLAGS | hits: 2 | first lines: 44, 45

### apps/backend/src/modules/mutual-aid/aid-completion.service.ts
- SHARED_UI | hits: 2 | first lines: 230, 236
- CONTROLLER_SERVICE | hits: 3 | first lines: 12, 16, 24
- AUTH_RBAC | hits: 2 | first lines: 12, 48
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 15, 16, 141, 142, 238
- PRODUCTION_FLAGS | hits: 2 | first lines: 113, 115

### apps/backend/src/modules/mutual-aid/aid-completion.withdrawal.ts
- SHARED_UI | hits: 3 | first lines: 55, 64, 256
- CONTROLLER_SERVICE | hits: 1 | first lines: 11
- AUTH_RBAC | hits: 1 | first lines: 29
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 137, 138
- PRISMA_DATABASE | hits: 2 | first lines: 21, 61

### apps/backend/src/modules/mutual-aid/aid-completion.writer.ts
- SHARED_UI | hits: 3 | first lines: 84, 189, 411
- CONTROLLER_SERVICE | hits: 1 | first lines: 18
- VALIDATOR | hits: 6 | first lines: 2, 119, 215, 243, 248, 253
- AUTH_RBAC | hits: 1 | first lines: 66
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 67
- PRISMA_DATABASE | hits: 2 | first lines: 24, 81

### apps/backend/src/modules/mutual-aid/aid-completion.write-service.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 14, 18, 30
- AUTH_RBAC | hits: 2 | first lines: 14, 73
- REALTIME | hits: 5 | first lines: 21, 22, 165, 294, 363
- MESSENGER_NOTIFICATION | hits: 15 | first lines: 17, 18, 21, 22, 113, 165, 171, 172, 213, 294, 300, 301
- PRODUCTION_FLAGS | hits: 2 | first lines: 48, 51
- TESTS | hits: 1 | first lines: 85

### apps/backend/src/modules/mutual-aid/aid-completion-v2.policy.ts
- SHARED_UI | hits: 1 | first lines: 62
- VALIDATOR | hits: 2 | first lines: 4, 8
- TESTS | hits: 1 | first lines: 52

### apps/backend/src/modules/mutual-aid/aid-completion-v2.service.ts
- SHARED_UI | hits: 26 | first lines: 50, 131, 137, 199, 205, 227, 240, 252, 264, 290, 353, 405
- CONTROLLER_SERVICE | hits: 4 | first lines: 8, 23, 28, 36
- VALIDATOR | hits: 1 | first lines: 115
- PRISMA_DATABASE | hits: 6 | first lines: 54, 250, 729, 812, 846, 970
- PRODUCTION_FLAGS | hits: 6 | first lines: 3, 83, 84, 92, 94, 99

### apps/backend/src/modules/mutual-aid/aid-contact.service.ts
- SHARED_UI | hits: 5 | first lines: 20, 21, 26, 38, 49
- CONTROLLER_SERVICE | hits: 5 | first lines: 4, 5, 7, 8, 13
- AUTH_RBAC | hits: 2 | first lines: 37, 48
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 8, 9, 12, 17, 19, 21, 35, 46
- PRISMA_DATABASE | hits: 4 | first lines: 11, 20, 21, 29
- PRODUCTION_FLAGS | hits: 2 | first lines: 12, 17

### apps/backend/src/modules/mutual-aid/aid-coverage.service.ts
- SHARED_UI | hits: 9 | first lines: 384, 392, 412, 420, 436, 651, 669, 684, 700
- CONTROLLER_SERVICE | hits: 1 | first lines: 11
- VALIDATOR | hits: 4 | first lines: 227, 230, 507, 754
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 268, 269
- PRISMA_DATABASE | hits: 1 | first lines: 22

### apps/backend/src/modules/mutual-aid/aid-read-v2.service.ts
- LAYOUT | hits: 1 | first lines: 95
- SHARED_UI | hits: 38 | first lines: 12, 119, 136, 159, 197, 206, 213, 222, 227, 242, 280, 342
- CONTROLLER_SERVICE | hits: 3 | first lines: 35, 38, 46
- VALIDATOR | hits: 2 | first lines: 4, 7
- AUTH_RBAC | hits: 2 | first lines: 307, 942
- PRISMA_DATABASE | hits: 6 | first lines: 51, 212, 401, 683, 820, 870
- PRODUCTION_FLAGS | hits: 6 | first lines: 1, 68, 72, 73, 79, 80

### apps/backend/src/modules/mutual-aid/aid-reconciliation.policy.ts
- SHARED_UI | hits: 6 | first lines: 30, 42, 44, 46, 49, 51

### apps/backend/src/modules/mutual-aid/aid-registration-v2.policy.ts
- SHARED_UI | hits: 5 | first lines: 67, 148, 156, 158, 160
- VALIDATOR | hits: 3 | first lines: 4, 9, 188
- TESTS | hits: 2 | first lines: 29, 30

### apps/backend/src/modules/mutual-aid/aid-registration-v2.service.ts
- SHARED_UI | hits: 38 | first lines: 42, 94, 97, 115, 125, 131, 197, 259, 283, 295, 334, 350
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 22, 27
- VALIDATOR | hits: 1 | first lines: 97
- AUTH_RBAC | hits: 1 | first lines: 269
- PRISMA_DATABASE | hits: 6 | first lines: 46, 282, 552, 655, 788, 924
- PRODUCTION_FLAGS | hits: 6 | first lines: 3, 57, 58, 68, 80, 82

### apps/backend/src/modules/mutual-aid/aid-review-v2.policy.ts
- VALIDATOR | hits: 1 | first lines: 4

### apps/backend/src/modules/mutual-aid/aid-review-v2.service.ts
- SHARED_UI | hits: 18 | first lines: 221, 251, 261, 357, 369, 389, 407, 506, 519, 730, 740, 760
- CONTROLLER_SERVICE | hits: 4 | first lines: 8, 23, 28, 37
- VALIDATOR | hits: 2 | first lines: 108, 1016
- AUTH_RBAC | hits: 1 | first lines: 441
- PRISMA_DATABASE | hits: 5 | first lines: 53, 367, 738, 908, 946
- PRODUCTION_FLAGS | hits: 6 | first lines: 3, 76, 77, 85, 87, 92

### apps/backend/src/modules/mutual-aid/aid-social-interactions.routes.ts
- LAYOUT | hits: 3 | first lines: 249, 267, 268
- SHARED_UI | hits: 15 | first lines: 40, 43, 50, 58, 61, 66, 74, 75, 92, 97, 127, 142
- API_ROUTE | hits: 3 | first lines: 242, 267, 268
- CONTROLLER_SERVICE | hits: 1 | first lines: 9
- VALIDATOR | hits: 3 | first lines: 3, 11, 268
- AUTH_RBAC | hits: 11 | first lines: 6, 7, 9, 55, 60, 79, 112, 213, 244, 267, 268
- PRISMA_DATABASE | hits: 16 | first lines: 4, 38, 47, 54, 61, 63, 66, 68, 71, 74, 75, 108
- PRODUCTION_FLAGS | hits: 10 | first lines: 19, 20, 21, 23, 28, 29, 83, 101, 176, 224

### apps/backend/src/modules/mutual-aid/aid-workflow-v2.guard.ts
- SHARED_UI | hits: 4 | first lines: 30, 38, 102, 150
- PRISMA_DATABASE | hits: 5 | first lines: 10, 63, 66, 101, 144
- PRODUCTION_FLAGS | hits: 19 | first lines: 54, 56, 63, 82, 83, 84, 85, 86, 87, 88, 89, 93
- TESTS | hits: 1 | first lines: 169

### apps/backend/src/modules/mutual-aid/attachments.routes.ts
- LAYOUT | hits: 3 | first lines: 160, 223, 350
- SHARED_UI | hits: 33 | first lines: 24, 105, 110, 122, 141, 144, 191, 196, 208, 239, 240, 253
- API_ROUTE | hits: 15 | first lines: 367, 369, 370, 371, 372, 373, 377, 389, 410, 421, 425, 434
- CONTROLLER_SERVICE | hits: 6 | first lines: 13, 18, 20, 26, 27, 167
- VALIDATOR | hits: 6 | first lines: 5, 23, 147, 175, 179, 186
- AUTH_RBAC | hits: 21 | first lines: 8, 9, 10, 13, 95, 100, 126, 175, 179, 184, 226, 361
- REALTIME | hits: 8 | first lines: 2, 161, 172, 187, 191, 199, 205, 367
- PRISMA_DATABASE | hits: 23 | first lines: 6, 95, 99, 104, 109, 139, 239, 240, 252, 253, 258, 267
- PRODUCTION_FLAGS | hits: 18 | first lines: 35, 37, 38, 39, 40, 46, 48, 58, 62, 64, 65, 72
- ERROR_HANDLING | hits: 2 | first lines: 217, 218

### apps/backend/src/modules/mutual-aid/dto.ts
- AUTH_RBAC | hits: 1 | first lines: 4

### apps/backend/src/modules/mutual-aid/notice.ts
- SHARED_UI | hits: 1 | first lines: 80
- CONTROLLER_SERVICE | hits: 1 | first lines: 2
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 2, 82
- PRISMA_DATABASE | hits: 1 | first lines: 75
- PRODUCTION_FLAGS | hits: 1 | first lines: 77

### apps/backend/src/modules/mutual-aid/proposed-transitions.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 1

### apps/backend/src/modules/mutual-aid/quantity.ts
- TESTS | hits: 1 | first lines: 7

### apps/backend/src/modules/mutual-aid/registration-applicant.ts
- SHARED_UI | hits: 3 | first lines: 42, 49, 53
- CONTROLLER_SERVICE | hits: 3 | first lines: 2, 3, 40
- PRISMA_DATABASE | hits: 4 | first lines: 11, 29, 41, 44

### apps/backend/src/modules/mutual-aid/remaining-support.policy.ts
- TESTS | hits: 2 | first lines: 15, 46

### apps/backend/src/modules/mutual-aid/scope.ts
- AUTH_RBAC | hits: 1 | first lines: 9

### apps/backend/src/modules/mutual-aid/validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2
- TESTS | hits: 1 | first lines: 7

### apps/backend/src/modules/mutual-aid/whole-package.ts
- SHARED_UI | hits: 4 | first lines: 8, 20, 28, 35
- PRISMA_DATABASE | hits: 3 | first lines: 6, 10, 38
- PRODUCTION_FLAGS | hits: 1 | first lines: 7

### apps/backend/src/modules/notifications/group-notification.events.ts
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 1, 3, 24

### apps/backend/src/modules/notifications/group-notification.service.ts
- SHARED_UI | hits: 11 | first lines: 21, 24, 27, 30, 42, 50, 62, 73, 79, 88, 102
- CONTROLLER_SERVICE | hits: 3 | first lines: 2, 3, 6
- AUTH_RBAC | hits: 8 | first lines: 3, 4, 30, 31, 32, 33, 34, 36
- MESSENGER_NOTIFICATION | hits: 12 | first lines: 1, 2, 6, 7, 8, 17, 38, 40, 75, 113, 118, 119
- PRISMA_DATABASE | hits: 2 | first lines: 10, 48

### apps/backend/src/modules/notifications/group-notification.types.ts
- SHARED_UI | hits: 1 | first lines: 7
- AUTH_RBAC | hits: 1 | first lines: 7
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 5, 8

### apps/backend/src/modules/notifications/group-notification-preferences.policy.ts
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 1, 2, 3, 4, 6, 7, 8, 9
- PRODUCTION_FLAGS | hits: 1 | first lines: 4

### apps/backend/src/modules/notifications/group-notification-preferences.repository.ts
- SHARED_UI | hits: 1 | first lines: 6
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 3, 4, 5, 6, 7, 8, 10, 11
- PRISMA_DATABASE | hits: 4 | first lines: 4, 6, 10, 11

### apps/backend/src/modules/notifications/notification.repository.ts
- SHARED_UI | hits: 8 | first lines: 11, 19, 29, 33, 40, 43, 45, 47
- CONTROLLER_SERVICE | hits: 1 | first lines: 7
- AUTH_RBAC | hits: 1 | first lines: 37
- MESSENGER_NOTIFICATION | hits: 15 | first lines: 7, 8, 9, 10, 15, 19, 21, 26, 29, 32, 38, 39
- PRISMA_DATABASE | hits: 4 | first lines: 1, 18, 39, 41

### apps/backend/src/modules/notifications/notification.routes.ts
- LAYOUT | hits: 1 | first lines: 14
- API_ROUTE | hits: 7 | first lines: 24, 27, 30, 33, 36, 39, 42
- CONTROLLER_SERVICE | hits: 7 | first lines: 5, 25, 28, 31, 34, 37, 40
- AUTH_RBAC | hits: 10 | first lines: 2, 3, 4, 23, 24, 27, 30, 33, 36, 39
- MESSENGER_NOTIFICATION | hits: 13 | first lines: 5, 7, 10, 23, 24, 27, 28, 30, 33, 34, 36, 39
- ERROR_HANDLING | hits: 2 | first lines: 4, 42

### apps/backend/src/modules/notifications/notification.service.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 64
- REALTIME | hits: 3 | first lines: 41, 42, 43
- MESSENGER_NOTIFICATION | hits: 13 | first lines: 2, 4, 6, 16, 21, 22, 29, 32, 57, 64, 67, 69
- TESTS | hits: 2 | first lines: 7, 18

### apps/backend/src/modules/notifications/organization-notification.service.ts
- SHARED_UI | hits: 9 | first lines: 9, 75, 81, 84, 91, 117, 160, 174, 189
- CONTROLLER_SERVICE | hits: 1 | first lines: 2
- MESSENGER_NOTIFICATION | hits: 7 | first lines: 2, 7, 46, 180, 183, 194, 196
- PRISMA_DATABASE | hits: 2 | first lines: 5, 113
- PRODUCTION_FLAGS | hits: 2 | first lines: 31, 56

### apps/backend/src/modules/nova/nova-chat.routes.ts
- LAYOUT | hits: 3 | first lines: 40, 57, 205
- SHARED_UI | hits: 10 | first lines: 55, 56, 66, 67, 73, 84, 85, 90, 136, 170
- API_ROUTE | hits: 2 | first lines: 38, 52
- CONTROLLER_SERVICE | hits: 2 | first lines: 18, 78
- VALIDATOR | hits: 3 | first lines: 11, 12, 55
- AUTH_RBAC | hits: 11 | first lines: 10, 15, 16, 17, 18, 38, 39, 52, 53, 143, 148
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 21, 73
- PRODUCTION_FLAGS | hits: 9 | first lines: 27, 28, 29, 30, 31, 33, 65, 68, 91
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 92
- ERROR_HANDLING | hits: 1 | first lines: 191

### apps/backend/src/modules/nova/nova-chat-selection.ts
- PRODUCTION_FLAGS | hits: 2 | first lines: 16, 19

### apps/backend/src/modules/nova/nova-fixture.http.ts
- SHARED_UI | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 3 | first lines: 4, 5, 10
- AUTH_RBAC | hits: 1 | first lines: 10
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 6, 10
- TESTS | hits: 1 | first lines: 10

### apps/backend/src/modules/nova/nova-fixture.repository.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 7
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 2, 5, 7
- PRODUCTION_FLAGS | hits: 1 | first lines: 4

### apps/backend/src/modules/nova/nova-fixture.service.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 7, 18, 28
- MESSENGER_NOTIFICATION | hits: 13 | first lines: 2, 3, 5, 12, 13, 15, 16, 17, 19, 20, 21, 22

### apps/backend/src/modules/nova/nova-history.routes.ts
- LAYOUT | hits: 1 | first lines: 100
- SHARED_UI | hits: 8 | first lines: 37, 80, 81, 88, 110, 117, 122, 124
- API_ROUTE | hits: 6 | first lines: 99, 106, 113, 120, 127, 132
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 7
- VALIDATOR | hits: 2 | first lines: 1, 8
- AUTH_RBAC | hits: 11 | first lines: 4, 5, 29, 30, 47, 52, 59, 64, 104, 105, 132
- MESSENGER_NOTIFICATION | hits: 17 | first lines: 80, 81, 88, 89, 91, 97, 108, 116, 117, 121, 122, 124
- PRISMA_DATABASE | hits: 4 | first lines: 2, 27, 28, 36
- PRODUCTION_FLAGS | hits: 10 | first lines: 12, 13, 14, 15, 16, 17, 18, 20, 31, 73

### apps/backend/src/modules/nova/nova-local-auto.ts
- LAYOUT | hits: 1 | first lines: 43
- AUTH_RBAC | hits: 1 | first lines: 194
- PRODUCTION_FLAGS | hits: 1 | first lines: 11
- TESTS | hits: 1 | first lines: 21

### apps/backend/src/modules/nova/nova-runtime.routes.ts
- API_ROUTE | hits: 1 | first lines: 12
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 6
- VALIDATOR | hits: 3 | first lines: 3, 15, 19
- AUTH_RBAC | hits: 9 | first lines: 2, 3, 4, 5, 12, 15, 16, 19, 20
- PRODUCTION_FLAGS | hits: 3 | first lines: 8, 14, 21

### apps/backend/src/modules/nova/nova-runtime.service.ts
- LAYOUT | hits: 2 | first lines: 24, 40
- PRODUCTION_FLAGS | hits: 1 | first lines: 5
- TESTS | hits: 1 | first lines: 7

### apps/backend/src/modules/nova/nova-system-prompt.ts
- AUTH_RBAC | hits: 1 | first lines: 47
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 18, 41

### apps/backend/src/modules/nova/providers/cloudflare.provider.ts
- SHARED_UI | hits: 4 | first lines: 96, 109, 170, 175
- VALIDATOR | hits: 4 | first lines: 63, 89, 99, 138
- DEPLOYMENT_STORAGE_EMAIL | hits: 21 | first lines: 15, 20, 27, 35, 36, 38, 46, 63, 64, 92, 94, 95
- TESTS | hits: 1 | first lines: 73

### apps/backend/src/modules/nova/providers/gemini.provider.ts
- SHARED_UI | hits: 18 | first lines: 84, 90, 91, 92, 93, 94, 95, 112, 116, 196, 452, 454
- VALIDATOR | hits: 3 | first lines: 65, 87, 446
- TESTS | hits: 1 | first lines: 70

### apps/backend/src/modules/nova/providers/groq.provider.ts
- SHARED_UI | hits: 17 | first lines: 71, 77, 78, 79, 80, 81, 82, 91, 130, 295, 297, 303
- VALIDATOR | hits: 3 | first lines: 52, 74, 289
- TESTS | hits: 1 | first lines: 57

### apps/backend/src/modules/nova/providers/ollama.provider.ts
- LAYOUT | hits: 2 | first lines: 269, 296
- SHARED_UI | hits: 17 | first lines: 74, 80, 81, 82, 83, 84, 85, 94, 140, 388, 390, 397
- API_CLIENT | hits: 2 | first lines: 13, 60
- VALIDATOR | hits: 3 | first lines: 54, 77, 382

### apps/backend/src/modules/nova/providers/provider.config.ts
- DEPLOYMENT_STORAGE_EMAIL | hits: 8 | first lines: 39, 104, 105, 131, 132, 135, 137, 139
- TESTS | hits: 3 | first lines: 61, 84, 136

### apps/backend/src/modules/nova/providers/provider.router.ts
- SHARED_UI | hits: 6 | first lines: 119, 125, 227, 235, 263, 320

### apps/backend/src/modules/nova/providers/provider.runtime.ts
- API_CLIENT | hits: 1 | first lines: 119
- PRODUCTION_FLAGS | hits: 2 | first lines: 43, 50
- DEPLOYMENT_STORAGE_EMAIL | hits: 8 | first lines: 24, 25, 35, 97, 101, 106, 107, 108

### apps/backend/src/modules/nova/providers/provider.transport.ts
- LAYOUT | hits: 3 | first lines: 9, 15, 18
- API_CLIENT | hits: 1 | first lines: 13
- DEPLOYMENT_STORAGE_EMAIL | hits: 5 | first lines: 106, 113, 118, 123, 124
- TESTS | hits: 1 | first lines: 117

### apps/backend/src/modules/nova/providers/provider.types.ts
- SHARED_UI | hits: 1 | first lines: 47
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 4

### apps/backend/src/modules/organizations/coordination.repository.ts
- SHARED_UI | hits: 3 | first lines: 9, 12, 19
- PRISMA_DATABASE | hits: 3 | first lines: 7, 17, 26

### apps/backend/src/modules/organizations/coordination.routes.ts
- LAYOUT | hits: 1 | first lines: 14
- API_ROUTE | hits: 4 | first lines: 24, 25, 26, 27
- CONTROLLER_SERVICE | hits: 4 | first lines: 3, 5, 6, 7
- AUTH_RBAC | hits: 2 | first lines: 2, 21
- PRODUCTION_FLAGS | hits: 1 | first lines: 11

### apps/backend/src/modules/organizations/coordination.service.ts
- SHARED_UI | hits: 2 | first lines: 8, 9
- CONTROLLER_SERVICE | hits: 2 | first lines: 3, 5
- VALIDATOR | hits: 1 | first lines: 4

### apps/backend/src/modules/organizations/coordination.validator.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/organizations/coordination-activity.repository.ts
- SHARED_UI | hits: 7 | first lines: 9, 10, 25, 30, 36, 41, 43
- PRISMA_DATABASE | hits: 5 | first lines: 22, 27, 34, 36, 41

### apps/backend/src/modules/organizations/coordination-activity.service.ts
- SHARED_UI | hits: 4 | first lines: 18, 19, 26, 27
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 4, 6
- VALIDATOR | hits: 1 | first lines: 5

### apps/backend/src/modules/organizations/coordination-activity.validator.ts
- VALIDATOR | hits: 3 | first lines: 1, 2, 10

### apps/backend/src/modules/organizations/coordination-dashboard.service.ts
- SHARED_UI | hits: 3 | first lines: 22, 23, 31
- CONTROLLER_SERVICE | hits: 2 | first lines: 4, 6
- VALIDATOR | hits: 1 | first lines: 5
- PRISMA_DATABASE | hits: 1 | first lines: 12

### apps/backend/src/modules/organizations/coordination-http.config.ts
- PRODUCTION_FLAGS | hits: 3 | first lines: 5, 7, 8

### apps/backend/src/modules/organizations/foundation.constants.ts
- AUTH_RBAC | hits: 1 | first lines: 10

### apps/backend/src/modules/organizations/foundation.dto.ts
- AUTH_RBAC | hits: 1 | first lines: 7

### apps/backend/src/modules/organizations/foundation.policy.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 27
- AUTH_RBAC | hits: 4 | first lines: 1, 8, 10, 13

### apps/backend/src/modules/organizations/foundation.types.ts
- AUTH_RBAC | hits: 1 | first lines: 15

### apps/backend/src/modules/organizations/foundation.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/organizations/membership.routes.ts
- LAYOUT | hits: 1 | first lines: 13
- API_ROUTE | hits: 6 | first lines: 28, 29, 30, 38, 39, 40
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 5, 6
- AUTH_RBAC | hits: 4 | first lines: 2, 20, 24, 36
- PRODUCTION_FLAGS | hits: 1 | first lines: 10

### apps/backend/src/modules/organizations/membership.service.ts
- SHARED_UI | hits: 13 | first lines: 4, 11, 12, 17, 20, 28, 29, 33, 77, 125, 126, 130
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 8
- VALIDATOR | hits: 2 | first lines: 5, 10
- AUTH_RBAC | hits: 1 | first lines: 39
- PRISMA_DATABASE | hits: 6 | first lines: 12, 15, 23, 25, 139, 148

### apps/backend/src/modules/organizations/membership.validator.ts
- VALIDATOR | hits: 1 | first lines: 1

### apps/backend/src/modules/organizations/membership-http.config.ts
- PRODUCTION_FLAGS | hits: 3 | first lines: 5, 7, 8

### apps/backend/src/modules/organizations/membership-registration.service.ts
- SHARED_UI | hits: 9 | first lines: 3, 10, 17, 18, 21, 30, 35, 36, 38
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 6
- VALIDATOR | hits: 1 | first lines: 4
- PRISMA_DATABASE | hits: 2 | first lines: 20, 24

### apps/backend/src/modules/organizations/organization.controller.ts
- VALIDATOR | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 1 | first lines: 2

### apps/backend/src/modules/organizations/organization.routes.ts
- LAYOUT | hits: 3 | first lines: 45, 359, 440
- API_ROUTE | hits: 39 | first lines: 53, 57, 62, 86, 96, 105, 118, 127, 153, 166, 181, 199
- CONTROLLER_SERVICE | hits: 7 | first lines: 12, 18, 24, 29, 30, 31, 215
- VALIDATOR | hits: 2 | first lines: 20, 33
- AUTH_RBAC | hits: 11 | first lines: 23, 75, 78, 80, 216, 249, 252, 318, 319, 320, 354
- PRODUCTION_FLAGS | hits: 16 | first lines: 61, 68, 70, 115, 150, 195, 196, 218, 254, 269, 287, 288

### apps/backend/src/modules/organizations/organization-branding.service.ts
- SHARED_UI | hits: 4 | first lines: 58, 95, 112, 117
- CONTROLLER_SERVICE | hits: 6 | first lines: 16, 20, 23, 134, 162, 253
- VALIDATOR | hits: 2 | first lines: 5, 19
- AUTH_RBAC | hits: 1 | first lines: 71
- REALTIME | hits: 3 | first lines: 209, 226, 230
- PRISMA_DATABASE | hits: 1 | first lines: 47
- PRODUCTION_FLAGS | hits: 3 | first lines: 41, 68, 255

### apps/backend/src/modules/organizations/organization-evidence-http.ts
- SHARED_UI | hits: 10 | first lines: 28, 30, 42, 44, 51, 53, 63, 73, 95, 101
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 32
- VALIDATOR | hits: 2 | first lines: 1, 5
- AUTH_RBAC | hits: 1 | first lines: 37
- PRODUCTION_FLAGS | hits: 5 | first lines: 23, 29, 43, 52, 66

### apps/backend/src/modules/organizations/organization-follow.service.ts
- SHARED_UI | hits: 4 | first lines: 22, 30, 60, 76
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- PRISMA_DATABASE | hits: 7 | first lines: 8, 55, 59, 71, 75, 121, 146
- PRODUCTION_FLAGS | hits: 1 | first lines: 42

### apps/backend/src/modules/organizations/organization-http.config.ts
- SHARED_UI | hits: 1 | first lines: 23
- CONTROLLER_SERVICE | hits: 1 | first lines: 23
- PRISMA_DATABASE | hits: 2 | first lines: 53, 55
- PRODUCTION_FLAGS | hits: 17 | first lines: 6, 11, 12, 15, 16, 17, 26, 34, 46, 72, 74, 75

### apps/backend/src/modules/organizations/private-evidence.policy.ts
- PRODUCTION_FLAGS | hits: 1 | first lines: 27
- TESTS | hits: 3 | first lines: 11, 15, 21

### apps/backend/src/modules/organizations/private-evidence.service.ts
- SHARED_UI | hits: 13 | first lines: 23, 37, 59, 73, 81, 94, 95, 120, 129, 130, 155, 170
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 8, 9
- VALIDATOR | hits: 2 | first lines: 4, 13
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 2, 3
- PRISMA_DATABASE | hits: 14 | first lines: 22, 23, 30, 35, 57, 72, 73, 76, 78, 80, 105, 107
- PRODUCTION_FLAGS | hits: 7 | first lines: 33, 49, 97, 117, 137, 139, 140
- TESTS | hits: 1 | first lines: 74

### apps/backend/src/modules/organizations/private-evidence.storage.ts
- PRODUCTION_FLAGS | hits: 13 | first lines: 18, 19, 20, 29, 38, 64, 65, 68, 69, 72, 73, 107
- DEPLOYMENT_STORAGE_EMAIL | hits: 4 | first lines: 2, 65, 85, 87
- TESTS | hits: 1 | first lines: 77

### apps/backend/src/modules/organizations/profile.repository.ts
- SHARED_UI | hits: 6 | first lines: 12, 55, 104, 106, 112, 117
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 4 | first lines: 4, 40, 67, 78
- PRISMA_DATABASE | hits: 10 | first lines: 1, 12, 16, 37, 103, 104, 110, 116, 120, 121
- PRODUCTION_FLAGS | hits: 2 | first lines: 22, 27

### apps/backend/src/modules/organizations/profile.service.ts
- SHARED_UI | hits: 35 | first lines: 7, 17, 18, 25, 32, 37, 38, 47, 59, 67, 72, 73
- CONTROLLER_SERVICE | hits: 1 | first lines: 11
- VALIDATOR | hits: 4 | first lines: 4, 8, 353, 1107
- AUTH_RBAC | hits: 2 | first lines: 118, 721
- PRISMA_DATABASE | hits: 22 | first lines: 23, 25, 29, 55, 92, 296, 364, 392, 404, 415, 648, 664
- PRODUCTION_FLAGS | hits: 2 | first lines: 115, 462
- TESTS | hits: 7 | first lines: 27, 335, 336, 946, 947, 1070, 1074

### apps/backend/src/modules/organizations/public-directory.routes.ts
- LAYOUT | hits: 20 | first lines: 815, 825, 844, 1621, 1631, 1643, 1657, 1673, 1989, 3093, 3111, 3137
- SHARED_UI | hits: 102 | first lines: 56, 67, 81, 84, 98, 114, 120, 122, 253, 262, 286, 433
- API_ROUTE | hits: 24 | first lines: 811, 821, 837, 1617, 1627, 1639, 1653, 1666, 1982, 3086, 3103, 3130
- CONTROLLER_SERVICE | hits: 10 | first lines: 2, 16, 22, 39, 42, 44, 53, 447, 555, 562
- VALIDATOR | hits: 2 | first lines: 46, 52
- AUTH_RBAC | hits: 15 | first lines: 35, 36, 40, 51, 639, 794, 803, 806, 894, 899, 1193, 1713
- REALTIME | hits: 16 | first lines: 4, 176, 191, 202, 267, 283, 291, 312, 591, 607, 642, 708
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 15, 16, 21, 22
- PRISMA_DATABASE | hits: 44 | first lines: 48, 98, 121, 253, 259, 283, 430, 479, 618, 657, 701, 762
- PRODUCTION_FLAGS | hits: 17 | first lines: 63, 180, 193, 204, 218, 235, 281, 378, 393, 595, 793, 859
- TESTS | hits: 2 | first lines: 2355, 3059

### apps/backend/src/modules/organizations/verification.repository.ts
- SHARED_UI | hits: 3 | first lines: 7, 9, 13
- CONTROLLER_SERVICE | hits: 1 | first lines: 3
- PRISMA_DATABASE | hits: 9 | first lines: 7, 8, 11, 12, 13, 18, 20, 24, 30
- TESTS | hits: 1 | first lines: 15

### apps/backend/src/modules/organizations/verification.service.ts
- SHARED_UI | hits: 9 | first lines: 18, 19, 24, 35, 60, 61, 66, 94, 152
- CONTROLLER_SERVICE | hits: 3 | first lines: 2, 5, 8
- VALIDATOR | hits: 1 | first lines: 7
- AUTH_RBAC | hits: 1 | first lines: 64
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 2
- PRISMA_DATABASE | hits: 1 | first lines: 75

### apps/backend/src/modules/organizations/verification.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/organizations/verification-review.policy.ts
- AUTH_RBAC | hits: 2 | first lines: 7, 30

### apps/backend/src/modules/organizations/verification-review.repository.ts
- SHARED_UI | hits: 5 | first lines: 8, 14, 18, 24, 29
- PRISMA_DATABASE | hits: 3 | first lines: 3, 7, 27

### apps/backend/src/modules/organizations/verification-review.service.ts
- SHARED_UI | hits: 3 | first lines: 19, 31, 35
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 4, 6
- VALIDATOR | hits: 1 | first lines: 5

### apps/backend/src/modules/organizations/verification-review.validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/modules/permissions/permissions.controller.ts
- SHARED_UI | hits: 4 | first lines: 14, 74, 75, 85
- CONTROLLER_SERVICE | hits: 5 | first lines: 21, 24, 27, 56, 59
- VALIDATOR | hits: 6 | first lines: 12, 14, 15, 38, 70, 75
- AUTH_RBAC | hits: 19 | first lines: 8, 9, 12, 14, 15, 18, 20, 21, 24, 27, 36, 38

### apps/backend/src/modules/permissions/permissions.dto.ts
- AUTH_RBAC | hits: 48 | first lines: 6, 7, 14, 15, 18, 19, 20, 23, 26, 29, 45, 48

### apps/backend/src/modules/permissions/permissions.repository.ts
- SHARED_UI | hits: 14 | first lines: 28, 31, 45, 47, 53, 56, 59, 67, 71, 77, 90, 91
- CONTROLLER_SERVICE | hits: 1 | first lines: 25
- AUTH_RBAC | hits: 42 | first lines: 6, 7, 14, 16, 17, 24, 25, 28, 31, 44, 53, 56
- PRISMA_DATABASE | hits: 7 | first lines: 3, 53, 77, 84, 107, 126, 157

### apps/backend/src/modules/permissions/permissions.routes.ts
- LAYOUT | hits: 3 | first lines: 61, 199, 205
- API_ROUTE | hits: 3 | first lines: 115, 137, 362
- CONTROLLER_SERVICE | hits: 5 | first lines: 34, 36, 37, 130, 156
- VALIDATOR | hits: 1 | first lines: 13
- AUTH_RBAC | hits: 41 | first lines: 20, 21, 24, 25, 30, 31, 34, 36, 37, 40, 41, 44
- ERROR_HANDLING | hits: 2 | first lines: 185, 363

### apps/backend/src/modules/permissions/permissions.service.ts
- SHARED_UI | hits: 6 | first lines: 67, 362, 396, 422, 424, 440
- CONTROLLER_SERVICE | hits: 3 | first lines: 37, 41, 49
- VALIDATOR | hits: 6 | first lines: 29, 118, 141, 170, 365, 467
- AUTH_RBAC | hits: 202 | first lines: 14, 15, 16, 17, 18, 21, 22, 30, 33, 34, 35, 37
- PRISMA_DATABASE | hits: 3 | first lines: 3, 402, 421
- PRODUCTION_FLAGS | hits: 3 | first lines: 374, 375, 731

### apps/backend/src/modules/permissions/permissions.types.ts
- SHARED_UI | hits: 2 | first lines: 43, 46
- AUTH_RBAC | hits: 22 | first lines: 2, 3, 6, 9, 17, 25, 28, 33, 34, 36, 43, 46

### apps/backend/src/modules/permissions/permissions.validator.ts
- SHARED_UI | hits: 4 | first lines: 15, 79, 82, 86
- VALIDATOR | hits: 13 | first lines: 3, 12, 30, 37, 46, 69, 72, 79, 82, 87, 92, 99
- AUTH_RBAC | hits: 27 | first lines: 6, 7, 8, 15, 16, 19, 22, 23, 26, 29, 33, 36

### apps/backend/src/modules/posts/post.authorization.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 9, 22
- VALIDATOR | hits: 2 | first lines: 8, 15
- AUTH_RBAC | hits: 2 | first lines: 2, 14

### apps/backend/src/modules/posts/post.dto.ts
- VALIDATOR | hits: 2 | first lines: 23, 32
- TESTS | hits: 1 | first lines: 92

### apps/backend/src/modules/posts/post.repository.ts
- SHARED_UI | hits: 39 | first lines: 22, 32, 39, 40, 44, 45, 46, 51, 53, 86, 111, 120
- CONTROLLER_SERVICE | hits: 23 | first lines: 5, 11, 16, 26, 27, 28, 67, 101, 103, 104, 183, 221
- VALIDATOR | hits: 7 | first lines: 31, 105, 223, 225, 231, 278, 433
- AUTH_RBAC | hits: 16 | first lines: 7, 11, 16, 84, 129, 252, 497, 498, 499, 502, 505, 513
- REALTIME | hits: 11 | first lines: 3, 14, 188, 293, 302, 340, 357, 374, 435, 463, 479
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 5, 38, 358, 479
- PRISMA_DATABASE | hits: 12 | first lines: 10, 35, 53, 86, 143, 162, 242, 290, 462, 495, 501, 518
- PRODUCTION_FLAGS | hits: 2 | first lines: 508, 526
- TESTS | hits: 2 | first lines: 190, 308

### apps/backend/src/modules/posts/post.routes.ts
- LAYOUT | hits: 3 | first lines: 24, 36, 44
- API_ROUTE | hits: 12 | first lines: 21, 22, 30, 31, 32, 33, 34, 42, 50, 51, 52, 53
- CONTROLLER_SERVICE | hits: 16 | first lines: 4, 8, 11, 12, 14, 15, 16, 18, 21, 30, 32, 33
- VALIDATOR | hits: 2 | first lines: 2, 6
- AUTH_RBAC | hits: 14 | first lines: 5, 10, 21, 22, 30, 31, 32, 33, 34, 42, 50, 51

### apps/backend/src/modules/posts/post.types.ts
- SHARED_UI | hits: 2 | first lines: 7, 16

### apps/backend/src/modules/posts/post.validator.ts
- SHARED_UI | hits: 9 | first lines: 9, 11, 12, 26, 27, 41, 42, 51, 52
- VALIDATOR | hits: 2 | first lines: 2, 8

### apps/backend/src/modules/posts/post-category.controller.ts
- LAYOUT | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 3 | first lines: 6, 8, 15
- VALIDATOR | hits: 2 | first lines: 4, 15
- AUTH_RBAC | hits: 1 | first lines: 3

### apps/backend/src/modules/posts/post-category.repository.ts
- SHARED_UI | hits: 5 | first lines: 8, 14, 31, 45, 58
- CONTROLLER_SERVICE | hits: 5 | first lines: 2, 39, 66, 69, 72
- AUTH_RBAC | hits: 1 | first lines: 23
- PRISMA_DATABASE | hits: 4 | first lines: 3, 12, 13, 71

### apps/backend/src/modules/posts/post-category.routes.ts
- API_ROUTE | hits: 1 | first lines: 7
- CONTROLLER_SERVICE | hits: 2 | first lines: 4, 10
- AUTH_RBAC | hits: 2 | first lines: 3, 9

### apps/backend/src/modules/posts/post-category.service.ts
- SHARED_UI | hits: 4 | first lines: 6, 21, 25, 27
- CONTROLLER_SERVICE | hits: 1 | first lines: 9
- VALIDATOR | hits: 2 | first lines: 8, 15
- AUTH_RBAC | hits: 2 | first lines: 14, 22

### apps/backend/src/modules/posts/post-create.controller.ts
- LAYOUT | hits: 1 | first lines: 11
- CONTROLLER_SERVICE | hits: 3 | first lines: 7, 9, 16
- VALIDATOR | hits: 2 | first lines: 5, 16
- AUTH_RBAC | hits: 2 | first lines: 4, 13

### apps/backend/src/modules/posts/post-create.service.ts
- SHARED_UI | hits: 2 | first lines: 27, 34
- CONTROLLER_SERVICE | hits: 3 | first lines: 13, 23, 48
- VALIDATOR | hits: 1 | first lines: 21
- AUTH_RBAC | hits: 2 | first lines: 23, 31
- REALTIME | hits: 2 | first lines: 17, 45

### apps/backend/src/modules/posts/post-delete.controller.ts
- LAYOUT | hits: 1 | first lines: 12
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 10
- VALIDATOR | hits: 2 | first lines: 4, 7
- AUTH_RBAC | hits: 2 | first lines: 3, 14

### apps/backend/src/modules/posts/post-delete.service.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 17, 35
- AUTH_RBAC | hits: 1 | first lines: 2

### apps/backend/src/modules/posts/post-detail.controller.ts
- LAYOUT | hits: 2 | first lines: 12, 24
- CONTROLLER_SERVICE | hits: 3 | first lines: 8, 10, 22
- VALIDATOR | hits: 2 | first lines: 4, 7
- AUTH_RBAC | hits: 2 | first lines: 3, 26

### apps/backend/src/modules/posts/post-detail.service.ts
- CONTROLLER_SERVICE | hits: 5 | first lines: 4, 12, 13, 14, 31
- AUTH_RBAC | hits: 1 | first lines: 30

### apps/backend/src/modules/posts/post-error.policy.ts
- PRISMA_DATABASE | hits: 1 | first lines: 2
- ERROR_HANDLING | hits: 3 | first lines: 2, 8, 9

### apps/backend/src/modules/posts/post-feed.controller.ts
- LAYOUT | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 3 | first lines: 6, 8, 15
- VALIDATOR | hits: 2 | first lines: 5, 15
- AUTH_RBAC | hits: 1 | first lines: 3

### apps/backend/src/modules/posts/post-feed.repository.ts
- SHARED_UI | hits: 2 | first lines: 3, 4
- VALIDATOR | hits: 2 | first lines: 10, 13

### apps/backend/src/modules/posts/post-feed.service.ts
- SHARED_UI | hits: 2 | first lines: 5, 6
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- VALIDATOR | hits: 1 | first lines: 3

### apps/backend/src/modules/posts/post-media.repository.ts
- SHARED_UI | hits: 1 | first lines: 57
- CONTROLLER_SERVICE | hits: 8 | first lines: 5, 6, 12, 14, 45, 46, 98, 99
- VALIDATOR | hits: 1 | first lines: 11
- AUTH_RBAC | hits: 4 | first lines: 5, 6, 58, 98
- PRISMA_DATABASE | hits: 1 | first lines: 17

### apps/backend/src/modules/posts/post-media.service.ts
- CONTROLLER_SERVICE | hits: 5 | first lines: 7, 11, 12, 14, 30
- AUTH_RBAC | hits: 2 | first lines: 12, 21

### apps/backend/src/modules/posts/post-media.types.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 3, 13

### apps/backend/src/modules/posts/post-personal.controller.ts
- LAYOUT | hits: 1 | first lines: 11
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 9
- VALIDATOR | hits: 2 | first lines: 6, 16
- AUTH_RBAC | hits: 2 | first lines: 3, 13

### apps/backend/src/modules/posts/post-personal.service.ts
- SHARED_UI | hits: 3 | first lines: 24, 26, 32
- CONTROLLER_SERVICE | hits: 3 | first lines: 7, 14, 19
- VALIDATOR | hits: 1 | first lines: 20

### apps/backend/src/modules/posts/post-public-image.controller.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 6
- VALIDATOR | hits: 2 | first lines: 4, 8
- AUTH_RBAC | hits: 1 | first lines: 2

### apps/backend/src/modules/posts/post-public-read.service.ts
- CONTROLLER_SERVICE | hits: 8 | first lines: 11, 12, 15, 16, 23, 26, 32, 119
- AUTH_RBAC | hits: 4 | first lines: 26, 33, 103, 110
- REALTIME | hits: 1 | first lines: 82
- PRODUCTION_FLAGS | hits: 4 | first lines: 18, 19, 20, 21

### apps/backend/src/modules/posts/post-shared-read.service.ts
- CONTROLLER_SERVICE | hits: 3 | first lines: 7, 10, 32
- AUTH_RBAC | hits: 1 | first lines: 31

### apps/backend/src/modules/posts/post-update.controller.ts
- LAYOUT | hits: 1 | first lines: 11
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 9
- VALIDATOR | hits: 2 | first lines: 4, 6
- AUTH_RBAC | hits: 2 | first lines: 3, 13

### apps/backend/src/modules/posts/post-update.service.ts
- SHARED_UI | hits: 2 | first lines: 21, 35
- CONTROLLER_SERVICE | hits: 4 | first lines: 10, 17, 19, 53
- VALIDATOR | hits: 1 | first lines: 15
- AUTH_RBAC | hits: 2 | first lines: 19, 28

### apps/backend/src/modules/posts/post-write.config.ts
- REALTIME | hits: 3 | first lines: 28, 32, 37
- PRODUCTION_FLAGS | hits: 9 | first lines: 8, 11, 19, 20, 29, 31, 32, 37, 39

### apps/backend/src/modules/profiles/profile-details.privacy.ts
- SHARED_UI | hits: 3 | first lines: 23, 25, 26
- TESTS | hits: 1 | first lines: 14

### apps/backend/src/modules/profiles/profile-details.repository.ts
- SHARED_UI | hits: 9 | first lines: 13, 33, 34, 35, 91, 97, 99, 102, 104
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 87
- AUTH_RBAC | hits: 3 | first lines: 2, 4, 93
- PRISMA_DATABASE | hits: 5 | first lines: 9, 33, 34, 35, 55

### apps/backend/src/modules/profiles/profile-details.routes.ts
- LAYOUT | hits: 2 | first lines: 28, 58
- API_ROUTE | hits: 5 | first lines: 19, 47, 76, 83, 90
- CONTROLLER_SERVICE | hits: 3 | first lines: 4, 10, 11
- VALIDATOR | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 7 | first lines: 7, 8, 21, 49, 76, 83, 90
- PRODUCTION_FLAGS | hits: 1 | first lines: 15

### apps/backend/src/modules/profiles/profile-details.service.ts
- SHARED_UI | hits: 12 | first lines: 31, 33, 82, 85, 107, 140, 168, 174, 175, 176, 183, 246
- CONTROLLER_SERVICE | hits: 6 | first lines: 2, 7, 10, 11, 72, 89
- VALIDATOR | hits: 1 | first lines: 14
- AUTH_RBAC | hits: 10 | first lines: 7, 28, 29, 55, 71, 88, 108, 133, 223, 249
- PRISMA_DATABASE | hits: 8 | first lines: 3, 28, 70, 87, 130, 137, 220, 227
- PRODUCTION_FLAGS | hits: 5 | first lines: 26, 76, 113, 152, 261
- TESTS | hits: 1 | first lines: 211

### apps/backend/src/modules/profiles/profile-details.validator.ts
- SHARED_UI | hits: 4 | first lines: 34, 35, 36, 38
- VALIDATOR | hits: 1 | first lines: 2
- TESTS | hits: 2 | first lines: 16, 29

### apps/backend/src/modules/profiles/profile-details-public.service.ts
- SHARED_UI | hits: 5 | first lines: 18, 30, 31, 33, 37
- CONTROLLER_SERVICE | hits: 4 | first lines: 1, 7, 9, 49
- AUTH_RBAC | hits: 3 | first lines: 7, 18, 27
- PRISMA_DATABASE | hits: 2 | first lines: 2, 26
- PRODUCTION_FLAGS | hits: 2 | first lines: 14, 54

### apps/backend/src/modules/realtime/messaging-notification-test.policy.ts
- AUTH_RBAC | hits: 4 | first lines: 3, 7, 8, 9
- REALTIME | hits: 2 | first lines: 3, 9
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 2

### apps/backend/src/modules/realtime/messaging-runtime.history.ts
- SHARED_UI | hits: 1 | first lines: 9
- CONTROLLER_SERVICE | hits: 4 | first lines: 2, 3, 4, 7
- AUTH_RBAC | hits: 2 | first lines: 6, 7
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 2, 6, 9
- PRISMA_DATABASE | hits: 1 | first lines: 9

### apps/backend/src/modules/realtime/messaging-runtime.manifest.ts
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 4, 5, 7, 19, 20
- PRODUCTION_FLAGS | hits: 1 | first lines: 7

### apps/backend/src/modules/realtime/messaging-runtime.routes.ts
- LAYOUT | hits: 1 | first lines: 18
- API_ROUTE | hits: 3 | first lines: 17, 23, 24
- AUTH_RBAC | hits: 5 | first lines: 1, 2, 3, 17, 21
- MESSENGER_NOTIFICATION | hits: 7 | first lines: 7, 9, 16, 17, 19, 21, 23

### apps/backend/src/modules/realtime/messaging-runtime.socket.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 3
- AUTH_RBAC | hits: 8 | first lines: 2, 3, 5, 11, 12, 18, 20, 21
- REALTIME | hits: 6 | first lines: 1, 5, 9, 11, 15, 20
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 4, 19, 20

### apps/backend/src/modules/realtime/messaging-runtime.source.ts
- SHARED_UI | hits: 3 | first lines: 12, 14, 17
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- AUTH_RBAC | hits: 1 | first lines: 20
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 2, 6, 8, 9, 20
- PRISMA_DATABASE | hits: 4 | first lines: 10, 12, 14, 17
- PRODUCTION_FLAGS | hits: 1 | first lines: 7

### apps/backend/src/modules/realtime/messaging-test-session.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 7
- AUTH_RBAC | hits: 14 | first lines: 7, 9, 10, 12, 20, 21, 22, 24, 30, 31, 32, 33
- REALTIME | hits: 8 | first lines: 1, 3, 18, 19, 23, 29, 33, 40
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 3, 6, 13, 15, 18, 23, 24, 38
- PRODUCTION_FLAGS | hits: 1 | first lines: 18

### apps/backend/src/modules/relationships/member-discovery.service.ts
- SHARED_UI | hits: 5 | first lines: 10, 13, 14, 31, 36
- CONTROLLER_SERVICE | hits: 2 | first lines: 5, 7
- VALIDATOR | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 6 | first lines: 3, 5, 12, 18, 20, 39
- PRISMA_DATABASE | hits: 2 | first lines: 1, 17
- PRODUCTION_FLAGS | hits: 1 | first lines: 42

### apps/backend/src/modules/relationships/profile-connections.service.ts
- SHARED_UI | hits: 13 | first lines: 11, 17, 26, 32, 33, 42, 44, 67, 68, 71, 72, 73
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 8
- VALIDATOR | hits: 1 | first lines: 10
- AUTH_RBAC | hits: 5 | first lines: 3, 6, 36, 39, 51
- PRISMA_DATABASE | hits: 7 | first lines: 1, 17, 26, 32, 35, 71, 73
- PRODUCTION_FLAGS | hits: 1 | first lines: 54

### apps/backend/src/modules/relationships/relationship.service.ts
- SHARED_UI | hits: 18 | first lines: 10, 34, 39, 40, 44, 46, 54, 55, 61, 66, 67, 68
- CONTROLLER_SERVICE | hits: 3 | first lines: 1, 6, 8
- VALIDATOR | hits: 1 | first lines: 11
- AUTH_RBAC | hits: 13 | first lines: 4, 6, 28, 42, 51, 58, 60, 62, 65, 75, 83, 85
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 47
- PRISMA_DATABASE | hits: 8 | first lines: 2, 28, 41, 57, 66, 68, 69, 82
- PRODUCTION_FLAGS | hits: 8 | first lines: 16, 19, 20, 21, 27, 52, 76, 90

### apps/backend/src/modules/reports/report.authorization.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 2 | first lines: 4, 8

### apps/backend/src/modules/reports/report.repository.ts
- SHARED_UI | hits: 6 | first lines: 12, 14, 28, 32, 39, 44
- CONTROLLER_SERVICE | hits: 3 | first lines: 5, 7, 9
- VALIDATOR | hits: 1 | first lines: 10
- AUTH_RBAC | hits: 6 | first lines: 5, 8, 17, 22, 49, 54
- PRISMA_DATABASE | hits: 2 | first lines: 3, 16

### apps/backend/src/modules/reports/report.service.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 3

### apps/backend/src/modules/reports/report.types.ts
- SHARED_UI | hits: 1 | first lines: 3

### apps/backend/src/modules/reports/report.validator.ts
- SHARED_UI | hits: 3 | first lines: 4, 5, 6
- VALIDATOR | hits: 2 | first lines: 3, 6

### apps/backend/src/modules/reports/report-target.repository.ts
- SHARED_UI | hits: 3 | first lines: 8, 9, 11
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- PRISMA_DATABASE | hits: 2 | first lines: 10, 17

### apps/backend/src/modules/reports/report-write.config.ts
- PRODUCTION_FLAGS | hits: 2 | first lines: 4, 5

### apps/backend/src/modules/resources/controller.ts
- VALIDATOR | hits: 2 | first lines: 3, 4
- AUTH_RBAC | hits: 1 | first lines: 2

### apps/backend/src/modules/resources/dto.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 1, 3

### apps/backend/src/modules/resources/image.service.ts
- SHARED_UI | hits: 1 | first lines: 16
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 5, 7

### apps/backend/src/modules/resources/policy.ts
- REALTIME | hits: 3 | first lines: 19, 24, 36
- PRODUCTION_FLAGS | hits: 11 | first lines: 21, 23, 24, 25, 26, 27, 33, 35, 36, 41, 42

### apps/backend/src/modules/resources/repository.ts
- SHARED_UI | hits: 7 | first lines: 14, 19, 28, 52, 62, 66, 67
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 10 | first lines: 4, 46, 57, 58, 90, 97, 141, 154, 208, 221
- REALTIME | hits: 2 | first lines: 7, 126
- PRISMA_DATABASE | hits: 18 | first lines: 1, 14, 17, 18, 24, 27, 29, 43, 45, 51, 56, 64
- PRODUCTION_FLAGS | hits: 5 | first lines: 80, 121, 182, 189, 190

### apps/backend/src/modules/resources/routes.ts
- LAYOUT | hits: 1 | first lines: 52
- API_ROUTE | hits: 53 | first lines: 61, 67, 74, 83, 93, 102, 111, 121, 133, 144, 160, 170
- CONTROLLER_SERVICE | hits: 9 | first lines: 1, 2, 5, 6, 8, 16, 19, 22, 30
- AUTH_RBAC | hits: 11 | first lines: 4, 45, 48, 155, 158, 203, 206, 249, 390, 391, 392
- REALTIME | hits: 5 | first lines: 7, 152, 180, 184, 546
- PRODUCTION_FLAGS | hits: 5 | first lines: 36, 39, 40, 41, 199

### apps/backend/src/modules/resources/service.ts
- SHARED_UI | hits: 66 | first lines: 27, 49, 53, 59, 63, 66, 67, 72, 89, 95, 113, 121
- CONTROLLER_SERVICE | hits: 6 | first lines: 2, 4, 6, 16, 18, 29
- VALIDATOR | hits: 2 | first lines: 21, 32
- AUTH_RBAC | hits: 3 | first lines: 118, 436, 507
- REALTIME | hits: 9 | first lines: 30, 147, 150, 170, 191, 213, 214, 218, 301
- PRISMA_DATABASE | hits: 28 | first lines: 40, 42, 44, 48, 51, 56, 69, 71, 80, 81, 83, 84
- PRODUCTION_FLAGS | hits: 5 | first lines: 358, 368, 531, 538, 564
- TESTS | hits: 1 | first lines: 187

### apps/backend/src/modules/resources/validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2
- TESTS | hits: 1 | first lines: 5

### apps/backend/src/modules/roles/roles.controller.ts
- SHARED_UI | hits: 4 | first lines: 16, 77, 78, 88
- CONTROLLER_SERVICE | hits: 5 | first lines: 23, 26, 29, 58, 61
- VALIDATOR | hits: 6 | first lines: 14, 16, 17, 40, 73, 78
- AUTH_RBAC | hits: 4 | first lines: 10, 11, 38, 70

### apps/backend/src/modules/roles/roles.dto.ts
- AUTH_RBAC | hits: 13 | first lines: 6, 7, 14, 15, 37, 39, 101, 103, 104, 109, 110, 124

### apps/backend/src/modules/roles/roles.repository.ts
- SHARED_UI | hits: 26 | first lines: 31, 34, 50, 52, 58, 61, 64, 76, 80, 89, 114, 138
- CONTROLLER_SERVICE | hits: 1 | first lines: 28
- AUTH_RBAC | hits: 15 | first lines: 28, 49, 51, 156, 159, 164, 166, 168, 207, 224, 226, 247
- PRISMA_DATABASE | hits: 9 | first lines: 3, 58, 80, 105, 129, 160, 202, 271, 294

### apps/backend/src/modules/roles/roles.routes.ts
- LAYOUT | hits: 3 | first lines: 56, 177, 183
- API_ROUTE | hits: 3 | first lines: 107, 127, 319
- CONTROLLER_SERVICE | hits: 5 | first lines: 32, 33, 34, 120, 144
- VALIDATOR | hits: 2 | first lines: 12, 189
- AUTH_RBAC | hits: 12 | first lines: 19, 20, 23, 24, 28, 29, 112, 116, 117, 132, 136, 137
- ERROR_HANDLING | hits: 2 | first lines: 170, 320

### apps/backend/src/modules/roles/roles.service.ts
- SHARED_UI | hits: 11 | first lines: 58, 170, 204, 218, 253, 255, 261, 273, 312, 317, 414
- CONTROLLER_SERVICE | hits: 3 | first lines: 28, 32, 41
- VALIDATOR | hits: 5 | first lines: 20, 70, 90, 246, 306
- AUTH_RBAC | hits: 27 | first lines: 12, 13, 21, 24, 25, 26, 28, 31, 32, 66, 73, 74
- PRISMA_DATABASE | hits: 3 | first lines: 3, 232, 252
- PRODUCTION_FLAGS | hits: 3 | first lines: 181, 182, 436

### apps/backend/src/modules/roles/roles.types.ts
- SHARED_UI | hits: 2 | first lines: 26, 29
- AUTH_RBAC | hits: 2 | first lines: 18, 19

### apps/backend/src/modules/roles/roles.validator.ts
- SHARED_UI | hits: 5 | first lines: 10, 76, 86, 89, 92
- VALIDATOR | hits: 10 | first lines: 3, 53, 76, 79, 86, 89, 93, 96, 100, 102
- PRISMA_DATABASE | hits: 1 | first lines: 14
- TESTS | hits: 1 | first lines: 32

### apps/backend/src/modules/search/community-search.routes.ts
- API_ROUTE | hits: 1 | first lines: 7
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 3 | first lines: 1, 2, 7

### apps/backend/src/modules/search/community-search.service.ts
- SHARED_UI | hits: 3 | first lines: 4, 10, 11
- CONTROLLER_SERVICE | hits: 3 | first lines: 5, 6, 7
- VALIDATOR | hits: 1 | first lines: 3

### apps/backend/src/modules/support/controller.ts
- VALIDATOR | hits: 2 | first lines: 3, 4
- AUTH_RBAC | hits: 1 | first lines: 2

### apps/backend/src/modules/support/direct-publish.policy.ts
- REALTIME | hits: 4 | first lines: 5, 10, 15, 18
- PRODUCTION_FLAGS | hits: 7 | first lines: 1, 2, 7, 9, 10, 11, 15

### apps/backend/src/modules/support/dto.ts
- SHARED_UI | hits: 2 | first lines: 2, 5
- CONTROLLER_SERVICE | hits: 1 | first lines: 2
- PRISMA_DATABASE | hits: 2 | first lines: 5, 9

### apps/backend/src/modules/support/image.service.ts
- SHARED_UI | hits: 1 | first lines: 16
- CONTROLLER_SERVICE | hits: 3 | first lines: 3, 5, 7

### apps/backend/src/modules/support/repository.ts
- SHARED_UI | hits: 3 | first lines: 9, 11, 24
- CONTROLLER_SERVICE | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 8 | first lines: 4, 18, 47, 54, 103, 116, 170, 183
- REALTIME | hits: 1 | first lines: 86
- PRISMA_DATABASE | hits: 11 | first lines: 2, 10, 15, 17, 23, 32, 43, 73, 97, 139, 164
- PRODUCTION_FLAGS | hits: 8 | first lines: 37, 78, 85, 86, 87, 144, 151, 152

### apps/backend/src/modules/support/routes.ts
- API_ROUTE | hits: 39 | first lines: 46, 72, 96, 126, 152, 163, 175, 176, 177, 178, 179, 180
- CONTROLLER_SERVICE | hits: 9 | first lines: 1, 2, 3, 6, 7, 15, 18, 21, 29
- AUTH_RBAC | hits: 6 | first lines: 5, 34, 35, 36, 37, 38
- REALTIME | hits: 2 | first lines: 193, 194

### apps/backend/src/modules/support/service.ts
- SHARED_UI | hits: 85 | first lines: 29, 30, 44, 47, 50, 53, 54, 56, 80, 86, 87, 103
- CONTROLLER_SERVICE | hits: 6 | first lines: 2, 4, 6, 17, 19, 30
- VALIDATOR | hits: 2 | first lines: 22, 33
- AUTH_RBAC | hits: 19 | first lines: 27, 37, 40, 41, 125, 503, 572, 619, 679, 692, 800, 804
- REALTIME | hits: 16 | first lines: 34, 156, 179, 180, 187, 189, 206, 215, 221, 222, 224, 232
- PRISMA_DATABASE | hits: 15 | first lines: 37, 46, 53, 86, 92, 160, 165, 191, 195, 202, 254, 526
- PRODUCTION_FLAGS | hits: 5 | first lines: 586, 596, 742, 749, 775
- TESTS | hits: 3 | first lines: 167, 197, 532

### apps/backend/src/modules/support/validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2
- REALTIME | hits: 1 | first lines: 17

### apps/backend/src/modules/users/profile-image.service.ts
- CONTROLLER_SERVICE | hits: 5 | first lines: 3, 4, 5, 7, 40
- VALIDATOR | hits: 2 | first lines: 10, 33
- AUTH_RBAC | hits: 6 | first lines: 7, 29, 34, 41, 57, 59
- REALTIME | hits: 2 | first lines: 9, 54

### apps/backend/src/modules/users/profile-image-publication.policy.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 3, 20
- AUTH_RBAC | hits: 1 | first lines: 19
- REALTIME | hits: 2 | first lines: 21, 27

### apps/backend/src/modules/users/user-profile.controller.ts
- LAYOUT | hits: 3 | first lines: 30, 51, 73
- SHARED_UI | hits: 1 | first lines: 70
- API_CLIENT | hits: 3 | first lines: 25, 47, 68
- CONTROLLER_SERVICE | hits: 7 | first lines: 22, 23, 27, 28, 49, 70, 71
- VALIDATOR | hits: 2 | first lines: 17, 70
- AUTH_RBAC | hits: 9 | first lines: 3, 10, 12, 27, 55, 56, 69, 77, 78
- ERROR_HANDLING | hits: 1 | first lines: 3

### apps/backend/src/modules/users/user-profile.dto.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 28
- AUTH_RBAC | hits: 7 | first lines: 42, 43, 44, 45, 46, 49, 73

### apps/backend/src/modules/users/user-profile.repository.ts
- SHARED_UI | hits: 14 | first lines: 32, 33, 37, 49, 62, 79, 85, 90, 102, 109, 118, 120
- CONTROLLER_SERVICE | hits: 17 | first lines: 2, 7, 8, 16, 17, 56, 82, 131, 133, 134, 200, 215
- VALIDATOR | hits: 1 | first lines: 167
- AUTH_RBAC | hits: 14 | first lines: 2, 7, 8, 9, 113, 133, 142, 143, 167, 171, 172, 230
- REALTIME | hits: 3 | first lines: 24, 139, 164
- PRISMA_DATABASE | hits: 7 | first lines: 3, 29, 49, 189, 199, 220, 231
- PRODUCTION_FLAGS | hits: 1 | first lines: 237

### apps/backend/src/modules/users/user-profile.routes.ts
- LAYOUT | hits: 8 | first lines: 26, 33, 38, 42, 47, 53, 61, 67
- API_ROUTE | hits: 10 | first lines: 24, 31, 37, 41, 46, 51, 59, 69, 76, 83
- API_CLIENT | hits: 1 | first lines: 3
- CONTROLLER_SERVICE | hits: 12 | first lines: 7, 13, 14, 15, 16, 18, 20, 68, 72, 79, 82, 86
- VALIDATOR | hits: 1 | first lines: 6
- AUTH_RBAC | hits: 15 | first lines: 5, 9, 10, 11, 24, 31, 37, 41, 46, 51, 59, 71

### apps/backend/src/modules/users/user-profile.service.ts
- CONTROLLER_SERVICE | hits: 6 | first lines: 2, 20, 21, 40, 43, 59
- VALIDATOR | hits: 2 | first lines: 13, 35
- AUTH_RBAC | hits: 8 | first lines: 2, 26, 31, 34, 36, 78, 94, 105

### apps/backend/src/modules/users/user-profile.types.ts
- VALIDATOR | hits: 1 | first lines: 27

### apps/backend/src/modules/users/user-profile-security.policy.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 7, 80
- AUTH_RBAC | hits: 18 | first lines: 5, 29, 30, 33, 39, 62, 63, 64, 66, 67, 69, 70
- ERROR_HANDLING | hits: 1 | first lines: 127

### apps/backend/src/modules/users/user-profile-update.service.ts
- SHARED_UI | hits: 4 | first lines: 22, 23, 45, 52
- CONTROLLER_SERVICE | hits: 5 | first lines: 2, 13, 15, 17, 20
- VALIDATOR | hits: 2 | first lines: 6, 20
- AUTH_RBAC | hits: 2 | first lines: 2, 48
- REALTIME | hits: 3 | first lines: 89, 90, 92

### apps/backend/src/modules/volunteers/production.config.ts
- PRODUCTION_FLAGS | hits: 5 | first lines: 1, 2, 3, 4, 5

### apps/backend/src/modules/volunteers/routes.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 3, 4
- AUTH_RBAC | hits: 3 | first lines: 2, 8, 9

### apps/backend/src/modules/volunteers/service.ts
- SHARED_UI | hits: 41 | first lines: 9, 18, 21, 25, 26, 67, 73, 76, 80, 81, 82, 92
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- VALIDATOR | hits: 1 | first lines: 10
- AUTH_RBAC | hits: 4 | first lines: 5, 38, 45, 70
- PRISMA_DATABASE | hits: 6 | first lines: 3, 13, 18, 21, 37, 80
- PRODUCTION_FLAGS | hits: 5 | first lines: 1, 30, 33, 52, 214

### apps/backend/src/modules/volunteers/validator.ts
- VALIDATOR | hits: 2 | first lines: 1, 2

### apps/backend/src/routes/api-v1.routes.ts
- API_ROUTE | hits: 51 | first lines: 85, 88, 89, 90, 92, 93, 94, 95, 101, 107, 113, 119
- CONTROLLER_SERVICE | hits: 2 | first lines: 86, 134
- AUTH_RBAC | hits: 5 | first lines: 29, 30, 110, 113, 134
- REALTIME | hits: 1 | first lines: 80
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 53, 162
- PRODUCTION_FLAGS | hits: 21 | first lines: 1, 87, 88, 89, 90, 142, 143, 144, 145, 155, 156, 157

### apps/backend/src/routes/health.routes.ts
- API_ROUTE | hits: 2 | first lines: 7, 20
- CONTROLLER_SERVICE | hits: 1 | first lines: 14
- PRODUCTION_FLAGS | hits: 1 | first lines: 8
- TESTS | hits: 1 | first lines: 9

### apps/backend/src/routes/mutual-aid-directory.routes.ts
- LAYOUT | hits: 1 | first lines: 67
- SHARED_UI | hits: 1 | first lines: 81
- API_ROUTE | hits: 3 | first lines: 32, 39, 62
- CONTROLLER_SERVICE | hits: 3 | first lines: 11, 18, 20
- AUTH_RBAC | hits: 4 | first lines: 17, 34, 39, 77
- REALTIME | hits: 6 | first lines: 14, 19, 53, 54, 56, 57
- PRISMA_DATABASE | hits: 1 | first lines: 15
- PRODUCTION_FLAGS | hits: 11 | first lines: 1, 40, 41, 42, 45, 49, 50, 56, 58, 59, 82
- TESTS | hits: 1 | first lines: 83

### apps/backend/src/routes/mutual-aid-report.routes.ts
- SHARED_UI | hits: 25 | first lines: 13, 57, 59, 66, 67, 75, 90, 107, 118, 120, 123, 128
- API_ROUTE | hits: 4 | first lines: 74, 178, 190, 204
- CONTROLLER_SERVICE | hits: 2 | first lines: 10, 11
- VALIDATOR | hits: 2 | first lines: 5, 12
- AUTH_RBAC | hits: 13 | first lines: 8, 10, 15, 53, 74, 78, 151, 178, 181, 190, 193, 204
- PRISMA_DATABASE | hits: 9 | first lines: 6, 50, 59, 67, 77, 89, 180, 192, 207
- PRODUCTION_FLAGS | hits: 13 | first lines: 26, 29, 30, 31, 36, 38, 80, 108, 118, 123, 147, 170

### apps/backend/src/scripts/auth-account-rate-limit-check.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 16

### apps/backend/src/scripts/auth-audit-check.ts
- LAYOUT | hits: 10 | first lines: 129, 130, 134, 137, 432, 447, 454, 480, 811, 892
- SHARED_UI | hits: 16 | first lines: 230, 253, 280, 286, 290, 390, 408, 522, 548, 726, 789, 805
- API_CLIENT | hits: 5 | first lines: 403, 406, 441, 476, 477
- CONTROLLER_SERVICE | hits: 4 | first lines: 47, 51, 56, 60
- VALIDATOR | hits: 1 | first lines: 967
- AUTH_RBAC | hits: 90 | first lines: 25, 26, 27, 30, 31, 34, 35, 39, 59, 60, 78, 81
- PRISMA_DATABASE | hits: 9 | first lines: 17, 229, 252, 278, 384, 698, 926, 1102, 1235
- ERROR_HANDLING | hits: 2 | first lines: 38, 189

### apps/backend/src/scripts/auth-authorization-check.ts
- CONTROLLER_SERVICE | hits: 1 | first lines: 53
- VALIDATOR | hits: 7 | first lines: 26, 200, 217, 239, 261, 283, 554
- AUTH_RBAC | hits: 70 | first lines: 15, 16, 17, 18, 19, 22, 23, 27, 30, 34, 35, 36

### apps/backend/src/scripts/auth-concurrency-check.ts
- SHARED_UI | hits: 2 | first lines: 426, 647
- API_CLIENT | hits: 2 | first lines: 139, 142
- CONTROLLER_SERVICE | hits: 3 | first lines: 17, 21, 26
- AUTH_RBAC | hits: 92 | first lines: 20, 21, 24, 25, 50, 59, 65, 146, 148, 154, 160, 176
- PRISMA_DATABASE | hits: 11 | first lines: 9, 373, 413, 459, 469, 626, 640, 845, 860, 927, 951

### apps/backend/src/scripts/auth-final-policy-audit-check.ts
- CONTROLLER_SERVICE | hits: 17 | first lines: 3, 8, 9, 10, 61, 65, 70, 74, 75, 77, 82, 86
- VALIDATOR | hits: 4 | first lines: 4, 31, 37, 50
- AUTH_RBAC | hits: 27 | first lines: 3, 4, 7, 10, 14, 17, 18, 23, 27, 29, 30, 33

### apps/backend/src/scripts/auth-final-session-race-check.ts
- SHARED_UI | hits: 2 | first lines: 72, 103
- CONTROLLER_SERVICE | hits: 6 | first lines: 4, 5, 6, 7, 8, 9
- AUTH_RBAC | hits: 42 | first lines: 5, 6, 7, 8, 13, 22, 30, 31, 32, 33, 34, 37
- PRISMA_DATABASE | hits: 6 | first lines: 3, 41, 72, 74, 96, 103

### apps/backend/src/scripts/auth-http-check.ts
- LAYOUT | hits: 24 | first lines: 114, 115, 117, 119, 200, 205, 208, 222, 225, 231, 274, 286
- SHARED_UI | hits: 9 | first lines: 183, 278, 293, 309, 352, 368, 390, 749, 882
- API_CLIENT | hits: 6 | first lines: 84, 160, 162, 202, 229, 324
- CONTROLLER_SERVICE | hits: 4 | first lines: 20, 25, 30, 34
- AUTH_RBAC | hits: 54 | first lines: 23, 24, 33, 34, 38, 274, 286, 414, 415, 421, 492, 500
- PRISMA_DATABASE | hits: 5 | first lines: 12, 518, 716, 816, 876
- PRODUCTION_FLAGS | hits: 3 | first lines: 66, 152, 383
- ERROR_HANDLING | hits: 2 | first lines: 915, 931
- TESTS | hits: 2 | first lines: 462, 469

### apps/backend/src/scripts/auth-lifecycle-check.ts
- LAYOUT | hits: 4 | first lines: 467, 794, 796, 797
- SHARED_UI | hits: 6 | first lines: 112, 213, 273, 339, 380, 987
- API_CLIENT | hits: 2 | first lines: 107, 110
- CONTROLLER_SERVICE | hits: 4 | first lines: 25, 29, 34, 46
- VALIDATOR | hits: 6 | first lines: 411, 415, 1206, 1210, 1214, 1218
- AUTH_RBAC | hits: 123 | first lines: 20, 21, 28, 29, 32, 33, 38, 45, 46, 65, 83, 131
- PRISMA_DATABASE | hits: 14 | first lines: 9, 209, 242, 251, 292, 335, 482, 504, 687, 694, 725, 816

### apps/backend/src/scripts/auth-multi-session-check.ts
- SHARED_UI | hits: 1 | first lines: 1399
- API_CLIENT | hits: 2 | first lines: 128, 131
- CONTROLLER_SERVICE | hits: 4 | first lines: 17, 21, 26, 34
- AUTH_RBAC | hits: 158 | first lines: 20, 21, 24, 25, 33, 34, 54, 66, 72, 96, 101, 135
- PRISMA_DATABASE | hits: 14 | first lines: 9, 365, 410, 444, 467, 619, 629, 912, 995, 1118, 1249, 1301

### apps/backend/src/scripts/auth-security-check.ts
- CONTROLLER_SERVICE | hits: 8 | first lines: 30, 35, 38, 39, 654, 656, 658, 661
- AUTH_RBAC | hits: 35 | first lines: 23, 24, 25, 27, 28, 29, 110, 116, 169, 174, 181, 204
- PRODUCTION_FLAGS | hits: 2 | first lines: 51, 693

### apps/backend/src/scripts/auth-security-test.helpers.ts
- API_CLIENT | hits: 3 | first lines: 112, 142, 146
- PRISMA_DATABASE | hits: 3 | first lines: 226, 230, 240
- PRODUCTION_FLAGS | hits: 2 | first lines: 212, 226
- ERROR_HANDLING | hits: 2 | first lines: 79, 83

### apps/backend/src/scripts/auth-server-security-check.ts
- LAYOUT | hits: 34 | first lines: 19, 20, 247, 259, 264, 280, 298, 305, 312, 319, 326, 348
- API_CLIENT | hits: 18 | first lines: 240, 243, 252, 285, 287, 341, 404, 645, 662, 664, 708, 710
- AUTH_RBAC | hits: 3 | first lines: 20, 436, 452
- REALTIME | hits: 4 | first lines: 780, 795, 799, 831
- PRODUCTION_FLAGS | hits: 12 | first lines: 140, 209, 223, 226, 230, 233, 742, 771, 880, 884, 892, 896
- DEPLOYMENT_STORAGE_EMAIL | hits: 3 | first lines: 618, 649, 693

### apps/backend/src/scripts/auth-test.config.ts
- VALIDATOR | hits: 9 | first lines: 60, 63, 82, 85, 158, 161, 292, 294, 300
- PRISMA_DATABASE | hits: 8 | first lines: 8, 119, 127, 135, 149, 152, 177, 180
- PRODUCTION_FLAGS | hits: 3 | first lines: 66, 74, 119
- ERROR_HANDLING | hits: 15 | first lines: 48, 55, 73, 95, 106, 126, 138, 151, 179, 197, 208, 217

### apps/backend/src/scripts/auth-test.helpers.ts
- LAYOUT | hits: 22 | first lines: 248, 251, 255, 257, 258, 267, 275, 281, 300, 301, 303, 313
- SHARED_UI | hits: 2 | first lines: 592, 621
- API_CLIENT | hits: 6 | first lines: 51, 244, 308, 309, 340, 341
- CONTROLLER_SERVICE | hits: 3 | first lines: 23, 27, 31
- VALIDATOR | hits: 8 | first lines: 72, 170, 173, 219, 222, 245, 298, 338
- AUTH_RBAC | hits: 20 | first lines: 30, 31, 35, 66, 265, 269, 563, 566, 608, 611, 612, 628
- PRISMA_DATABASE | hits: 4 | first lines: 11, 586, 612, 663
- TESTS | hits: 5 | first lines: 82, 227, 434, 450, 512

### apps/backend/src/scripts/auth-test.types.ts
- AUTH_RBAC | hits: 2 | first lines: 41, 47

### apps/backend/src/scripts/auth-test-runner.ts
- LAYOUT | hits: 1 | first lines: 1215
- API_CLIENT | hits: 2 | first lines: 619, 621
- CONTROLLER_SERVICE | hits: 7 | first lines: 287, 289, 294, 296, 745, 747, 862
- VALIDATOR | hits: 8 | first lines: 513, 516, 569, 572, 735, 853, 1552, 1560
- AUTH_RBAC | hits: 9 | first lines: 300, 305, 306, 307, 378, 380, 396, 397, 398
- PRISMA_DATABASE | hits: 1 | first lines: 752
- PRODUCTION_FLAGS | hits: 5 | first lines: 589, 592, 933, 1209, 1543
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 857
- ERROR_HANDLING | hits: 11 | first lines: 37, 531, 546, 559, 581, 609, 648, 1541, 1575, 1578, 1705
- TESTS | hits: 3 | first lines: 541, 1101, 1103

### apps/backend/src/scripts/db-check.ts
- SHARED_UI | hits: 4 | first lines: 39, 57, 92, 170
- AUTH_RBAC | hits: 9 | first lines: 82, 84, 97, 119, 142, 143, 145, 146, 147
- PRISMA_DATABASE | hits: 11 | first lines: 9, 28, 31, 33, 36, 41, 54, 86, 97, 125, 127
- ERROR_HANDLING | hits: 5 | first lines: 5, 47, 167, 168, 178

### apps/backend/src/scripts/login-db-check.ts
- SHARED_UI | hits: 15 | first lines: 14, 16, 32, 34, 76, 78, 128, 129, 132, 133, 136, 137
- AUTH_RBAC | hits: 22 | first lines: 7, 12, 32, 35, 40, 42, 56, 65, 67, 76, 79, 84
- PRISMA_DATABASE | hits: 3 | first lines: 5, 152, 173
- ERROR_HANDLING | hits: 3 | first lines: 185, 189, 213

### apps/backend/src/scripts/login-repository-check.ts
- SHARED_UI | hits: 9 | first lines: 145, 363, 365, 367, 369, 435, 451, 466, 552
- CONTROLLER_SERVICE | hits: 7 | first lines: 17, 22, 28, 32, 59, 96, 160
- AUTH_RBAC | hits: 75 | first lines: 26, 31, 145, 150, 156, 172, 173, 175, 178, 212, 213, 227
- PRISMA_DATABASE | hits: 11 | first lines: 9, 178, 283, 320, 355, 424, 473, 493, 502, 547, 566
- PRODUCTION_FLAGS | hits: 1 | first lines: 66
- ERROR_HANDLING | hits: 2 | first lines: 615, 623

### apps/backend/src/scripts/login-service-check.ts
- SHARED_UI | hits: 17 | first lines: 78, 82, 132, 153, 194, 204, 261, 267, 280, 306, 539, 622
- CONTROLLER_SERVICE | hits: 11 | first lines: 30, 35, 40, 47, 51, 53, 103, 124, 127, 136, 170
- VALIDATOR | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 85 | first lines: 33, 34, 44, 46, 209, 213, 231, 287, 291, 299, 332, 347
- PRISMA_DATABASE | hits: 18 | first lines: 14, 213, 291, 393, 432, 556, 597, 612, 630, 644, 662, 674
- PRODUCTION_FLAGS | hits: 1 | first lines: 112
- ERROR_HANDLING | hits: 2 | first lines: 945, 963

### apps/backend/src/scripts/login-validation-check.ts
- SHARED_UI | hits: 55 | first lines: 7, 15, 34, 38, 45, 49, 52, 56, 57, 65, 66, 74
- VALIDATOR | hits: 16 | first lines: 4, 7, 8, 38, 49, 56, 65, 74, 88, 97, 108, 117
- ERROR_HANDLING | hits: 2 | first lines: 320, 324
- TESTS | hits: 14 | first lines: 25, 36, 48, 55, 64, 73, 85, 96, 105, 116, 125, 135

### apps/backend/src/scripts/mfa-bootstrap.ts
- SHARED_UI | hits: 1 | first lines: 16
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- PRISMA_DATABASE | hits: 1 | first lines: 3
- ERROR_HANDLING | hits: 1 | first lines: 30
- TESTS | hits: 1 | first lines: 11

### apps/backend/src/scripts/rbac-security-check.ts
- LAYOUT | hits: 6 | first lines: 1752, 1780, 1792, 1819, 1847, 1861
- SHARED_UI | hits: 14 | first lines: 44, 49, 377, 450, 470, 509, 513, 543, 562, 590, 610, 633
- API_CLIENT | hits: 9 | first lines: 1741, 1747, 1748, 1774, 1775, 1814, 1815, 1841, 1842
- CONTROLLER_SERVICE | hits: 9 | first lines: 39, 65, 72, 76, 82, 88, 1031, 1179, 1213
- VALIDATOR | hits: 30 | first lines: 43, 44, 45, 48, 49, 50, 373, 377, 396, 410, 438, 450
- AUTH_RBAC | hits: 279 | first lines: 25, 26, 27, 30, 31, 38, 39, 48, 49, 50, 58, 59
- PRISMA_DATABASE | hits: 4 | first lines: 9, 330, 350, 1184

### apps/backend/src/scripts/registration-check.ts
- LAYOUT | hits: 1 | first lines: 94
- SHARED_UI | hits: 4 | first lines: 43, 131, 197, 209
- API_CLIENT | hits: 3 | first lines: 26, 89, 90
- CONTROLLER_SERVICE | hits: 2 | first lines: 13, 18
- PRISMA_DATABASE | hits: 11 | first lines: 9, 39, 126, 146, 152, 158, 165, 192, 203, 250, 258
- ERROR_HANDLING | hits: 2 | first lines: 318, 322

### apps/backend/src/scripts/registration-token-check.ts
- SHARED_UI | hits: 2 | first lines: 529, 574
- API_CLIENT | hits: 4 | first lines: 130, 166, 196, 221
- CONTROLLER_SERVICE | hits: 2 | first lines: 15, 19
- VALIDATOR | hits: 1 | first lines: 79
- AUTH_RBAC | hits: 5 | first lines: 638, 643, 668, 669, 679
- PRISMA_DATABASE | hits: 4 | first lines: 11, 522, 565, 669
- PRODUCTION_FLAGS | hits: 3 | first lines: 85, 88, 91
- TESTS | hits: 1 | first lines: 502

### apps/backend/src/scripts/session-management-check.ts
- SHARED_UI | hits: 14 | first lines: 80, 83, 185, 198, 239, 247, 277, 572, 592, 612, 626, 658
- CONTROLLER_SERVICE | hits: 8 | first lines: 32, 37, 42, 46, 47, 53, 57, 133
- VALIDATOR | hits: 1 | first lines: 233
- AUTH_RBAC | hits: 125 | first lines: 35, 36, 50, 51, 52, 53, 56, 57, 83, 96, 114, 136
- PRISMA_DATABASE | hits: 18 | first lines: 16, 321, 340, 350, 419, 426, 433, 476, 485, 539, 548, 583
- PRODUCTION_FLAGS | hits: 1 | first lines: 121
- ERROR_HANDLING | hits: 2 | first lines: 859, 877

### apps/backend/src/scripts/verification-check.ts
- LAYOUT | hits: 1 | first lines: 90
- API_CLIENT | hits: 6 | first lines: 23, 85, 123, 124, 141, 142
- AUTH_RBAC | hits: 6 | first lines: 811, 814, 815, 827, 828, 831
- PRISMA_DATABASE | hits: 18 | first lines: 11, 236, 259, 305, 318, 386, 420, 480, 497, 508, 582, 647
- PRODUCTION_FLAGS | hits: 1 | first lines: 193
- ERROR_HANDLING | hits: 1 | first lines: 886

### apps/backend/src/scripts/verification-security-check.ts
- LAYOUT | hits: 1 | first lines: 68
- API_CLIENT | hits: 2 | first lines: 26, 64
- CONTROLLER_SERVICE | hits: 2 | first lines: 15, 19
- PRISMA_DATABASE | hits: 13 | first lines: 7, 111, 268, 285, 298, 313, 349, 362, 409, 416, 423, 436
- PRODUCTION_FLAGS | hits: 1 | first lines: 208
- ERROR_HANDLING | hits: 2 | first lines: 712, 723

### apps/backend/src/server.ts
- CONTROLLER_SERVICE | hits: 5 | first lines: 1, 35, 36, 91, 94
- VALIDATOR | hits: 7 | first lines: 19, 46, 52, 56, 59, 62, 99
- REALTIME | hits: 5 | first lines: 114, 128, 185, 190, 219
- PRISMA_DATABASE | hits: 1 | first lines: 28
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 73
- ERROR_HANDLING | hits: 6 | first lines: 110, 173, 207, 218, 235, 277

### apps/backend/src/services/security-audit.service.ts
- SHARED_UI | hits: 1 | first lines: 39
- CONTROLLER_SERVICE | hits: 4 | first lines: 3, 44, 106, 107
- AUTH_RBAC | hits: 8 | first lines: 3, 5, 21, 26, 31, 88, 93, 94
- PRISMA_DATABASE | hits: 2 | first lines: 1, 33

### apps/backend/src/sockets/index.ts
- LAYOUT | hits: 1 | first lines: 50
- REALTIME | hits: 5 | first lines: 7, 11, 19, 30, 92
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 2, 3, 10, 11, 80, 83, 92, 95

### apps/backend/src/sockets/notification.socket.ts
- SHARED_UI | hits: 1 | first lines: 106
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 3
- AUTH_RBAC | hits: 13 | first lines: 2, 3, 48, 53, 58, 59, 65, 93, 94, 99, 101, 111
- REALTIME | hits: 9 | first lines: 1, 8, 11, 17, 28, 75, 89, 97, 115
- MESSENGER_NOTIFICATION | hits: 18 | first lines: 8, 11, 15, 17, 21, 28, 55, 58, 75, 97, 98, 99
- PRISMA_DATABASE | hits: 2 | first lines: 4, 105
- PRODUCTION_FLAGS | hits: 6 | first lines: 9, 11, 12, 25, 77, 118

### apps/backend/src/utils/crypto.ts
- AUTH_RBAC | hits: 2 | first lines: 12, 20
- TESTS | hits: 1 | first lines: 8

### apps/backend/tests/auth-foundation.test.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 6, 7
- AUTH_RBAC | hits: 15 | first lines: 7, 11, 26, 28, 33, 37, 41, 42, 43, 44, 48, 52
- PRODUCTION_FLAGS | hits: 1 | first lines: 65
- TESTS | hits: 5 | first lines: 13, 25, 32, 51, 62

### apps/backend/tests/integration/group-settings.qa.mts
- LAYOUT | hits: 4 | first lines: 36, 37, 38, 40
- SHARED_UI | hits: 1 | first lines: 118
- API_CLIENT | hits: 2 | first lines: 30, 39
- AUTH_RBAC | hits: 7 | first lines: 9, 55, 65, 66, 101, 112, 126
- PRISMA_DATABASE | hits: 5 | first lines: 5, 9, 101, 110, 117
- PRODUCTION_FLAGS | hits: 12 | first lines: 15, 16, 17, 19, 20, 35, 60, 61, 79, 81, 104, 105

### apps/backend/tests/integration/local-account-realtime.qa.mts
- LAYOUT | hits: 10 | first lines: 69, 70, 71, 72, 75, 81, 91, 94, 121, 267
- SHARED_UI | hits: 4 | first lines: 29, 30, 34, 315
- API_CLIENT | hits: 1 | first lines: 73
- AUTH_RBAC | hits: 13 | first lines: 96, 118, 133, 250, 260, 270, 271, 272, 273, 274, 275, 287
- REALTIME | hits: 19 | first lines: 5, 40, 55, 99, 112, 138, 157, 159, 160, 175, 187, 210
- MESSENGER_NOTIFICATION | hits: 28 | first lines: 138, 139, 141, 145, 146, 148, 149, 150, 151, 152, 157, 159
- PRISMA_DATABASE | hits: 4 | first lines: 8, 13, 285, 291
- PRODUCTION_FLAGS | hits: 1 | first lines: 17
- DEPLOYMENT_STORAGE_EMAIL | hits: 6 | first lines: 21, 22, 23, 24, 25, 26
- ERROR_HANDLING | hits: 1 | first lines: 345

### apps/backend/tests/integration/nova-status.test.mts
- SHARED_UI | hits: 2 | first lines: 27, 28
- CONTROLLER_SERVICE | hits: 1 | first lines: 59
- AUTH_RBAC | hits: 1 | first lines: 40
- PRODUCTION_FLAGS | hits: 4 | first lines: 14, 17, 31, 42
- TESTS | hits: 3 | first lines: 8, 22, 40

### apps/backend/tests/integration/organization-branding-route.test.mts
- API_ROUTE | hits: 5 | first lines: 37, 41, 45, 49, 52
- API_CLIENT | hits: 1 | first lines: 62
- AUTH_RBAC | hits: 2 | first lines: 6, 34
- PRISMA_DATABASE | hits: 1 | first lines: 9
- PRODUCTION_FLAGS | hits: 15 | first lines: 8, 11, 12, 13, 14, 15, 16, 24, 27, 28, 31, 39
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 18
- ERROR_HANDLING | hits: 2 | first lines: 34, 52
- TESTS | hits: 1 | first lines: 6

### apps/backend/tests/integration/profile-image-publication.test.mts
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- REALTIME | hits: 15 | first lines: 3, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25
- TESTS | hits: 13 | first lines: 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27

### apps/backend/tests/integration/public-location-directory.test.mts
- API_CLIENT | hits: 9 | first lines: 93, 94, 96, 103, 104, 105, 106, 107, 108
- REALTIME | hits: 2 | first lines: 67, 107
- PRISMA_DATABASE | hits: 3 | first lines: 9, 21, 79
- PRODUCTION_FLAGS | hits: 5 | first lines: 8, 10, 13, 14, 17
- TESTS | hits: 1 | first lines: 6

### apps/backend/tests/integration/public-organization-directory.test.mts
- API_CLIENT | hits: 4 | first lines: 79, 80, 83, 84
- PRISMA_DATABASE | hits: 4 | first lines: 9, 23, 49, 53
- PRODUCTION_FLAGS | hits: 6 | first lines: 8, 11, 13, 14, 17, 18
- TESTS | hits: 1 | first lines: 6

### apps/backend/tests/integration/resource-cancellation-route.test.mts
- API_ROUTE | hits: 4 | first lines: 37, 39, 40, 41
- API_CLIENT | hits: 5 | first lines: 49, 50, 51, 52, 57
- AUTH_RBAC | hits: 4 | first lines: 28, 52, 53, 54
- REALTIME | hits: 6 | first lines: 13, 50, 51, 56, 62, 74
- PRISMA_DATABASE | hits: 3 | first lines: 9, 30, 33
- PRODUCTION_FLAGS | hits: 15 | first lines: 8, 11, 12, 14, 18, 19, 22, 23, 26, 36, 38, 67
- ERROR_HANDLING | hits: 2 | first lines: 28, 41
- TESTS | hits: 1 | first lines: 6

### apps/web/package.json
- DESIGN_SYSTEM | hits: 2 | first lines: 21, 27
- REALTIME | hits: 1 | first lines: 18

### apps/web/src/App.tsx
- NAVIGATION | hits: 2 | first lines: 4, 8
- SHARED_UI | hits: 1 | first lines: 5
- AUTH_RBAC | hits: 4 | first lines: 5, 7, 14, 20

### apps/web/src/components/common/Common.tsx
- SHARED_UI | hits: 11 | first lines: 2, 3, 5, 10, 11, 12, 21, 25, 26, 27, 28

### apps/web/src/components/data-display/DataTable.tsx
- LAYOUT | hits: 3 | first lines: 5, 26, 27
- SHARED_UI | hits: 5 | first lines: 2, 19, 20, 24, 27

### apps/web/src/components/feedback/Messages.tsx
- SHARED_UI | hits: 2 | first lines: 2, 13

### apps/web/src/components/feedback/States.tsx
- SHARED_UI | hits: 7 | first lines: 1, 4, 7, 10, 19, 23, 26

### apps/web/src/components/forms/Fields.tsx
- SHARED_UI | hits: 13 | first lines: 2, 5, 7, 13, 15, 18, 22, 23, 33, 35, 38, 40

### apps/web/src/components/forms/FileUpload.tsx
- SHARED_UI | hits: 3 | first lines: 2, 45, 51

### apps/web/src/components/navigation/index.ts
- SHARED_UI | hits: 2 | first lines: 2, 3

### apps/web/src/components/navigation/Pagination.tsx
- SHARED_UI | hits: 6 | first lines: 1, 3, 9, 12, 13, 15

### apps/web/src/components/navigation/Tabs.tsx
- SHARED_UI | hits: 4 | first lines: 4, 7, 8, 17

### apps/web/src/components/ui/Button.tsx
- SHARED_UI | hits: 10 | first lines: 4, 13, 14, 15, 16, 17, 20, 25, 26, 28

### apps/web/src/components/ui/Dropdown.tsx
- LAYOUT | hits: 2 | first lines: 1, 14
- SHARED_UI | hits: 7 | first lines: 2, 4, 6, 25, 32, 40, 41

### apps/web/src/components/ui/Icon.tsx
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 30

### apps/web/src/components/ui/index.ts
- SHARED_UI | hits: 3 | first lines: 2, 4, 5

### apps/web/src/components/ui/Modal.tsx
- LAYOUT | hits: 2 | first lines: 1, 15
- SHARED_UI | hits: 10 | first lines: 2, 12, 16, 17, 19, 21, 26, 31, 39, 42

### apps/web/src/components/ui/Surfaces.tsx
- ERROR_HANDLING | hits: 1 | first lines: 20

### apps/web/src/contexts/AuthContext.tsx
- SHARED_UI | hits: 2 | first lines: 37, 40
- AUTH_RBAC | hits: 20 | first lines: 20, 21, 32, 44, 46, 74, 77, 79, 83, 87, 88, 104
- REALTIME | hits: 3 | first lines: 73, 77, 88

### apps/web/src/features/admin/admin-account.css
- LAYOUT | hits: 1 | first lines: 2
- SHARED_UI | hits: 6 | first lines: 8, 9, 10, 12, 13, 14
- DESIGN_SYSTEM | hits: 2 | first lines: 7, 8

### apps/web/src/features/admin/AdminAccountMenu.tsx
- SHARED_UI | hits: 16 | first lines: 2, 4, 64, 67, 68, 70, 71, 73, 74, 75, 95, 98
- CONTROLLER_SERVICE | hits: 1 | first lines: 36
- AUTH_RBAC | hits: 8 | first lines: 11, 33, 37, 41, 53, 58, 86, 103

### apps/web/src/features/admin/admin-audit.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/admin/admin-comments.css
- LAYOUT | hits: 8 | first lines: 12, 84, 101, 205, 217, 241, 249, 253
- SHARED_UI | hits: 13 | first lines: 82, 84, 101, 106, 110, 120, 141, 205, 239, 240, 241, 245
- DESIGN_SYSTEM | hits: 16 | first lines: 4, 5, 7, 49, 57, 72, 122, 136, 154, 170, 175, 179

### apps/web/src/features/admin/admin-dashboard.css
- LAYOUT | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/admin/AdminDashboardStatistics.tsx
- SHARED_UI | hits: 1 | first lines: 36
- CONTROLLER_SERVICE | hits: 1 | first lines: 17

### apps/web/src/features/admin/admin-integration.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/admin/admin-integration.model.ts
- AUTH_RBAC | hits: 5 | first lines: 8, 9, 15, 25, 26
- REALTIME | hits: 1 | first lines: 10
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 10
- TESTS | hits: 1 | first lines: 20

### apps/web/src/features/admin/AdminIntegrationPanels.tsx
- SHARED_UI | hits: 7 | first lines: 6, 7, 8, 9, 10, 11, 13
- AUTH_RBAC | hits: 3 | first lines: 5, 9, 11
- PRISMA_DATABASE | hits: 1 | first lines: 13

### apps/web/src/features/admin/admin-media.css
- LAYOUT | hits: 11 | first lines: 85, 102, 111, 121, 281, 293, 311, 326, 341, 352, 356
- SHARED_UI | hits: 15 | first lines: 2, 83, 85, 102, 107, 111, 121, 142, 281, 311, 317, 326
- DESIGN_SYSTEM | hits: 19 | first lines: 7, 11, 12, 60, 66, 74, 123, 137, 195, 212, 222, 237

### apps/web/src/features/admin/AdminNovaChat.tsx
- LAYOUT | hits: 3 | first lines: 202, 227, 342
- SHARED_UI | hits: 18 | first lines: 220, 221, 222, 225, 251, 252, 259, 316, 330, 346, 361, 369
- CONTROLLER_SERVICE | hits: 9 | first lines: 96, 100, 131, 133, 151, 154, 170, 182, 372
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 175
- DEPLOYMENT_STORAGE_EMAIL | hits: 3 | first lines: 7, 10, 359

### apps/web/src/features/admin/AdminNovaProviders.tsx
- LAYOUT | hits: 2 | first lines: 173, 199
- SHARED_UI | hits: 8 | first lines: 191, 192, 193, 195, 273, 275, 277, 289
- CONTROLLER_SERVICE | hits: 6 | first lines: 84, 86, 94, 96, 163, 194
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 8
- TESTS | hits: 2 | first lines: 88, 281

### apps/web/src/features/admin/AdminNovaStatistics.tsx
- LAYOUT | hits: 2 | first lines: 186, 215
- SHARED_UI | hits: 8 | first lines: 99, 100, 101, 103, 203, 204, 206, 213
- PRISMA_DATABASE | hits: 3 | first lines: 13, 42, 95

### apps/web/src/features/admin/AdminNovaWorkspace.tsx
- LAYOUT | hits: 2 | first lines: 70, 92
- SHARED_UI | hits: 4 | first lines: 86, 87, 88, 90

### apps/web/src/features/admin/admin-posts.css
- LAYOUT | hits: 12 | first lines: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12
- SHARED_UI | hits: 1 | first lines: 3
- DESIGN_SYSTEM | hits: 3 | first lines: 5, 11, 12

### apps/web/src/features/admin/admin-posts-model.ts
- TESTS | hits: 1 | first lines: 6

### apps/web/src/features/admin/admin-reports.css
- SHARED_UI | hits: 1 | first lines: 3
- DESIGN_SYSTEM | hits: 1 | first lines: 7

### apps/web/src/features/admin/admin-reports-model.ts
- TESTS | hits: 1 | first lines: 27

### apps/web/src/features/admin/admin-roles.css
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/admin/admin-users.css
- SHARED_UI | hits: 3 | first lines: 1, 3, 5
- DESIGN_SYSTEM | hits: 4 | first lines: 1, 3, 5, 10

### apps/web/src/features/admin/admin-users-model.ts
- AUTH_RBAC | hits: 6 | first lines: 37, 43, 46, 50, 52, 61
- TESTS | hits: 1 | first lines: 6

### apps/web/src/features/admin/AdminUserTools.tsx
- SHARED_UI | hits: 6 | first lines: 17, 19, 40, 41, 42, 44
- CONTROLLER_SERVICE | hits: 1 | first lines: 10
- AUTH_RBAC | hits: 1 | first lines: 20
- TESTS | hits: 1 | first lines: 30

### apps/web/src/features/admin/AssignMemberRole.tsx
- SHARED_UI | hits: 3 | first lines: 30, 31, 32
- AUTH_RBAC | hits: 1 | first lines: 1

### apps/web/src/features/admin/BatchPostMediaPreview.tsx
- SHARED_UI | hits: 1 | first lines: 50
- CONTROLLER_SERVICE | hits: 1 | first lines: 16
- ERROR_HANDLING | hits: 1 | first lines: 48
- TESTS | hits: 2 | first lines: 8, 29

### apps/web/src/features/admin/moderation-center.css
- DESIGN_SYSTEM | hits: 1 | first lines: 5

### apps/web/src/features/admin/rbac-labels.ts
- AUTH_RBAC | hits: 4 | first lines: 1, 16, 20, 34

### apps/web/src/features/admin/RolePermissions.tsx
- SHARED_UI | hits: 3 | first lines: 31, 32, 34
- AUTH_RBAC | hits: 6 | first lines: 1, 15, 16, 25, 32, 33

### apps/web/src/features/admin/useAdminRead.ts
- CONTROLLER_SERVICE | hits: 5 | first lines: 10, 11, 12, 13, 14

### apps/web/src/features/advanced/advanced-preview.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/advanced/advanced-preview.model.ts
- AUTH_RBAC | hits: 3 | first lines: 29, 33, 34

### apps/web/src/features/advanced/AdvancedPreviewPage.tsx
- LAYOUT | hits: 2 | first lines: 3, 21
- SHARED_UI | hits: 4 | first lines: 12, 13, 14, 15
- AUTH_RBAC | hits: 3 | first lines: 16, 19, 20
- REALTIME | hits: 1 | first lines: 12
- PRODUCTION_FLAGS | hits: 2 | first lines: 18, 20

### apps/web/src/features/advanced/advanced-runtime.model.ts
- TESTS | hits: 1 | first lines: 3

### apps/web/src/features/advanced/AdvancedRuntimePanels.tsx
- SHARED_UI | hits: 2 | first lines: 9, 18
- CONTROLLER_SERVICE | hits: 3 | first lines: 12, 15, 16
- PRODUCTION_FLAGS | hits: 2 | first lines: 7, 14

### apps/web/src/features/advanced/messaging-runtime.model.ts
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 5, 10, 12
- TESTS | hits: 2 | first lines: 6, 12

### apps/web/src/features/advanced/MessagingRuntime.tsx
- SHARED_UI | hits: 1 | first lines: 22
- CONTROLLER_SERVICE | hits: 7 | first lines: 9, 16, 17, 18, 19, 20, 21
- AUTH_RBAC | hits: 3 | first lines: 4, 12, 13
- REALTIME | hits: 4 | first lines: 2, 12, 13, 22
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 5, 7, 17, 18, 19, 20, 21, 22

### apps/web/src/features/auth/auth-flow.css
- LAYOUT | hits: 4 | first lines: 49, 51, 52, 63
- DESIGN_SYSTEM | hits: 7 | first lines: 3, 18, 50, 63, 68, 69, 71

### apps/web/src/features/auth/auth-form.ts
- SHARED_UI | hits: 4 | first lines: 33, 45, 50, 56
- VALIDATOR | hits: 11 | first lines: 102, 105, 131, 134, 157, 160, 185, 192, 195, 211, 214
- TESTS | hits: 2 | first lines: 122, 222

### apps/web/src/features/auth/auth-state.adapter.ts
- VALIDATOR | hits: 3 | first lines: 39, 42, 98
- AUTH_RBAC | hits: 25 | first lines: 18, 21, 23, 48, 49, 52, 53, 54, 66, 68, 86, 89

### apps/web/src/features/auth/LogoutButton.tsx
- NAVIGATION | hits: 1 | first lines: 11
- SHARED_UI | hits: 4 | first lines: 2, 15, 17, 27
- AUTH_RBAC | hits: 6 | first lines: 6, 10, 11, 16, 20, 21
- REALTIME | hits: 2 | first lines: 16, 21

### apps/web/src/features/auth/mfa/admin-mfa.css
- SHARED_UI | hits: 7 | first lines: 6, 7, 8, 9, 10, 11, 14
- DESIGN_SYSTEM | hits: 3 | first lines: 1, 3, 17

### apps/web/src/features/auth/mfa/AdminMfaFlow.tsx
- LAYOUT | hits: 1 | first lines: 114
- SHARED_UI | hits: 10 | first lines: 117, 120, 121, 122, 123, 124, 127, 129, 130, 132
- CONTROLLER_SERVICE | hits: 7 | first lines: 37, 68, 79, 82, 86, 96, 102
- VALIDATOR | hits: 5 | first lines: 4, 6, 16, 27, 75
- AUTH_RBAC | hits: 1 | first lines: 44
- REALTIME | hits: 1 | first lines: 16
- TESTS | hits: 3 | first lines: 21, 23, 26

### apps/web/src/features/auth/mfa/mfa-api.ts
- LAYOUT | hits: 2 | first lines: 37, 42
- SHARED_UI | hits: 1 | first lines: 20
- API_CLIENT | hits: 3 | first lines: 27, 30, 34
- AUTH_RBAC | hits: 1 | first lines: 49

### apps/web/src/features/auth/mfa/MfaSetupQr.tsx
- VALIDATOR | hits: 2 | first lines: 4, 30
- TESTS | hits: 1 | first lines: 9

### apps/web/src/features/auth/ResendVerificationForm.tsx
- SHARED_UI | hits: 4 | first lines: 2, 3, 29, 30
- VALIDATOR | hits: 2 | first lines: 6, 18

### apps/web/src/features/auth/session-manager.ts
- SHARED_UI | hits: 5 | first lines: 134, 275, 276, 278, 282
- API_CLIENT | hits: 1 | first lines: 282
- VALIDATOR | hits: 3 | first lines: 4, 7, 170
- AUTH_RBAC | hits: 40 | first lines: 7, 9, 17, 24, 25, 42, 43, 44, 46, 53, 65, 106
- REALTIME | hits: 6 | first lines: 49, 165, 178, 218, 267, 337
- TESTS | hits: 1 | first lines: 78

### apps/web/src/features/community/AccountAvatar.tsx
- AUTH_RBAC | hits: 6 | first lines: 3, 8, 34, 38, 39, 40
- REALTIME | hits: 3 | first lines: 6, 11, 34
- TESTS | hits: 1 | first lines: 23

### apps/web/src/features/community/account-menu.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 2 | first lines: 1, 2

### apps/web/src/features/community/AccountMenu.tsx
- SHARED_UI | hits: 3 | first lines: 4, 30, 38
- AUTH_RBAC | hits: 1 | first lines: 9

### apps/web/src/features/community/account-menu-links.ts
- AUTH_RBAC | hits: 3 | first lines: 12, 17, 21

### apps/web/src/features/community/AccountName.tsx
- SHARED_UI | hits: 1 | first lines: 55
- AUTH_RBAC | hits: 1 | first lines: 50
- REALTIME | hits: 2 | first lines: 3, 17

### apps/web/src/features/community/AdminPostInspection.tsx
- SHARED_UI | hits: 1 | first lines: 19
- CONTROLLER_SERVICE | hits: 2 | first lines: 9, 17
- TESTS | hits: 1 | first lines: 9

### apps/web/src/features/community/background-read-gate.ts
- AUTH_RBAC | hits: 1 | first lines: 4
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 10

### apps/web/src/features/community/community-header.css
- LAYOUT | hits: 36 | first lines: 1, 3, 12, 13, 14, 15, 16, 17, 18, 19, 20, 28
- SHARED_UI | hits: 2 | first lines: 16, 17
- DESIGN_SYSTEM | hits: 4 | first lines: 16, 39, 42, 45

### apps/web/src/features/community/community-panels.css
- LAYOUT | hits: 63 | first lines: 1, 2, 7, 12, 13, 14, 15, 16, 17, 18, 19, 20
- SHARED_UI | hits: 4 | first lines: 43, 44, 48, 64
- DESIGN_SYSTEM | hits: 13 | first lines: 3, 4, 19, 23, 41, 46, 51, 52, 53, 68, 72, 98

### apps/web/src/features/community/CommunityRightSidebar.tsx
- LAYOUT | hits: 2 | first lines: 3, 15
- AUTH_RBAC | hits: 3 | first lines: 26, 28, 31

### apps/web/src/features/community/connection-state.ts
- SHARED_UI | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 2 | first lines: 4, 5

### apps/web/src/features/community/feed-navigation.css
- LAYOUT | hits: 47 | first lines: 1, 2, 3, 4, 11, 16, 17, 18, 19, 20, 21, 23
- SHARED_UI | hits: 13 | first lines: 7, 17, 20, 191, 193, 201, 210, 239, 259, 300, 308, 312
- DESIGN_SYSTEM | hits: 20 | first lines: 7, 9, 14, 15, 16, 17, 18, 19, 20, 21, 26, 43

### apps/web/src/features/community/feed-refresh.css
- LAYOUT | hits: 20 | first lines: 3, 6, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120
- SHARED_UI | hits: 38 | first lines: 1, 7, 49, 50, 52, 53, 54, 59, 60, 61, 63, 79
- DESIGN_SYSTEM | hits: 31 | first lines: 1, 5, 9, 11, 22, 26, 46, 49, 56, 57, 60, 63

### apps/web/src/features/community/floating-nova.css
- LAYOUT | hits: 3 | first lines: 24, 28, 29
- DESIGN_SYSTEM | hits: 2 | first lines: 7, 30

### apps/web/src/features/community/FloatingNova.tsx
- ROUTER | hits: 1 | first lines: 6
- LAYOUT | hits: 2 | first lines: 20, 24
- SHARED_UI | hits: 5 | first lines: 2, 17, 18, 22, 23
- AUTH_RBAC | hits: 2 | first lines: 9, 11
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 10
- PRODUCTION_FLAGS | hits: 1 | first lines: 9

### apps/web/src/features/community/follow-suggestions.css
- SHARED_UI | hits: 3 | first lines: 5, 6, 12
- DESIGN_SYSTEM | hits: 6 | first lines: 5, 10, 11, 12, 13, 14

### apps/web/src/features/community/FollowSuggestions.tsx
- SHARED_UI | hits: 6 | first lines: 3, 4, 78, 80, 81, 86
- CONTROLLER_SERVICE | hits: 2 | first lines: 21, 29
- AUTH_RBAC | hits: 1 | first lines: 54

### apps/web/src/features/community/header-search.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 1 | first lines: 6
- DESIGN_SYSTEM | hits: 6 | first lines: 5, 7, 8, 11, 12, 14

### apps/web/src/features/community/HeaderSearch.tsx
- LAYOUT | hits: 2 | first lines: 12, 40
- NAVIGATION | hits: 1 | first lines: 100
- SHARED_UI | hits: 4 | first lines: 52, 117, 118, 121
- CONTROLLER_SERVICE | hits: 5 | first lines: 76, 79, 80, 82, 96
- AUTH_RBAC | hits: 8 | first lines: 5, 14, 18, 19, 25, 41, 42, 44
- REALTIME | hits: 1 | first lines: 25

### apps/web/src/features/community/LivePostActions.tsx
- SHARED_UI | hits: 8 | first lines: 2, 32, 33, 46, 47, 48, 53, 66
- CONTROLLER_SERVICE | hits: 2 | first lines: 25, 64
- AUTH_RBAC | hits: 4 | first lines: 11, 20, 23, 57

### apps/web/src/features/community/live-social.css
- SHARED_UI | hits: 16 | first lines: 1, 3, 18, 19, 21, 22, 23, 25, 26, 30, 31, 32
- DESIGN_SYSTEM | hits: 13 | first lines: 1, 3, 6, 10, 14, 16, 17, 18, 25, 28, 32, 37

### apps/web/src/features/community/live-social-api.ts
- AUTH_RBAC | hits: 2 | first lines: 2, 20

### apps/web/src/features/community/MemberDiscovery.tsx
- SHARED_UI | hits: 8 | first lines: 2, 3, 66, 69, 73, 75, 76, 77
- CONTROLLER_SERVICE | hits: 2 | first lines: 19, 27
- AUTH_RBAC | hits: 1 | first lines: 47

### apps/web/src/features/community/organization-sidebar-fix.css
- LAYOUT | hits: 3 | first lines: 1, 88, 128
- DESIGN_SYSTEM | hits: 2 | first lines: 28, 127
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 87, 91, 96, 100, 103, 113, 116, 119

### apps/web/src/features/community/post-like-people.css
- LAYOUT | hits: 3 | first lines: 10, 12, 18
- SHARED_UI | hits: 5 | first lines: 7, 8, 12, 17, 18
- DESIGN_SYSTEM | hits: 6 | first lines: 9, 11, 12, 13, 14, 18

### apps/web/src/features/community/PostLikePeople.tsx
- LAYOUT | hits: 2 | first lines: 54, 61
- SHARED_UI | hits: 10 | first lines: 30, 32, 34, 44, 47, 53, 54, 58, 60, 61
- CONTROLLER_SERVICE | hits: 2 | first lines: 34, 38
- AUTH_RBAC | hits: 5 | first lines: 6, 24, 50, 51, 57

### apps/web/src/features/community/PostLinks.tsx
- SHARED_UI | hits: 3 | first lines: 59, 60, 134
- ERROR_HANDLING | hits: 1 | first lines: 84
- TESTS | hits: 2 | first lines: 4, 16

### apps/web/src/features/community/post-sharing.css
- LAYOUT | hits: 1 | first lines: 3
- SHARED_UI | hits: 2 | first lines: 9, 10
- DESIGN_SYSTEM | hits: 7 | first lines: 1, 5, 6, 7, 8, 9, 10

### apps/web/src/features/community/PostVideo.tsx
- SHARED_UI | hits: 1 | first lines: 23
- CONTROLLER_SERVICE | hits: 1 | first lines: 15
- AUTH_RBAC | hits: 3 | first lines: 2, 6, 9
- ERROR_HANDLING | hits: 1 | first lines: 23

### apps/web/src/features/community/profile-about.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 3 | first lines: 1, 4, 15
- DESIGN_SYSTEM | hits: 2 | first lines: 1, 4

### apps/web/src/features/community/ProfileAbout.tsx
- LAYOUT | hits: 1 | first lines: 70
- SHARED_UI | hits: 5 | first lines: 52, 57, 70, 81, 89
- CONTROLLER_SERVICE | hits: 1 | first lines: 32
- PRODUCTION_FLAGS | hits: 1 | first lines: 12

### apps/web/src/features/community/ProfileConnections.tsx
- NAVIGATION | hits: 1 | first lines: 31
- SHARED_UI | hits: 12 | first lines: 3, 4, 19, 40, 46, 47, 52, 55, 56, 73, 74, 75
- CONTROLLER_SERVICE | hits: 4 | first lines: 16, 26, 63, 65

### apps/web/src/features/community/ProfileContactPhone.tsx
- SHARED_UI | hits: 11 | first lines: 160, 216, 217, 221, 224, 225, 226, 238, 349, 350, 354
- CONTROLLER_SERVICE | hits: 18 | first lines: 51, 55, 65, 68, 78, 85, 107, 109, 122, 125, 136, 142
- AUTH_RBAC | hits: 7 | first lines: 247, 248, 371, 372, 376, 383, 384
- REALTIME | hits: 1 | first lines: 371
- TESTS | hits: 3 | first lines: 28, 101, 313

### apps/web/src/features/community/ProfileDetailEditor.tsx
- SHARED_UI | hits: 10 | first lines: 93, 107, 120, 130, 236, 254, 256, 274, 276, 295
- TESTS | hits: 4 | first lines: 18, 25, 28, 139

### apps/web/src/features/community/profile-details-api.ts
- TESTS | hits: 3 | first lines: 13, 20, 75

### apps/web/src/features/community/profile-gallery.css
- LAYOUT | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 3 | first lines: 6, 9, 12

### apps/web/src/features/community/ProfileLink.tsx
- AUTH_RBAC | hits: 2 | first lines: 11, 13

### apps/web/src/features/community/ProfileMediaGallery.tsx
- SHARED_UI | hits: 12 | first lines: 2, 3, 82, 84, 85, 88, 90, 91, 92, 99, 100, 102
- CONTROLLER_SERVICE | hits: 11 | first lines: 29, 30, 31, 32, 33, 47, 50, 52, 53, 59, 65
- ERROR_HANDLING | hits: 1 | first lines: 35

### apps/web/src/features/community/profile-privacy.css
- LAYOUT | hits: 1 | first lines: 2
- SHARED_UI | hits: 1 | first lines: 2
- DESIGN_SYSTEM | hits: 1 | first lines: 2

### apps/web/src/features/community/ProfilePrivacyPanel.tsx
- LAYOUT | hits: 2 | first lines: 106, 112
- SHARED_UI | hits: 7 | first lines: 60, 75, 87, 89, 99, 106, 112

### apps/web/src/features/community/profile-sync.ts
- AUTH_RBAC | hits: 4 | first lines: 2, 10, 11, 12
- REALTIME | hits: 3 | first lines: 10, 26, 30

### apps/web/src/features/community/PublicPostImage.tsx
- SHARED_UI | hits: 2 | first lines: 2, 10
- CONTROLLER_SERVICE | hits: 1 | first lines: 9
- AUTH_RBAC | hits: 2 | first lines: 3, 4

### apps/web/src/features/community/SearchFollowAction.tsx
- SHARED_UI | hits: 7 | first lines: 2, 46, 47, 54, 55, 56, 58
- CONTROLLER_SERVICE | hits: 1 | first lines: 20

### apps/web/src/features/community/search-follow-state.ts
- AUTH_RBAC | hits: 2 | first lines: 3, 4

### apps/web/src/features/community/search-state.ts
- SHARED_UI | hits: 1 | first lines: 18
- TESTS | hits: 1 | first lines: 19

### apps/web/src/features/community/SharedPostCard.tsx
- LAYOUT | hits: 2 | first lines: 18, 21
- AUTH_RBAC | hits: 3 | first lines: 2, 11, 12

### apps/web/src/features/community/SharePostDialog.tsx
- LAYOUT | hits: 2 | first lines: 24, 32
- SHARED_UI | hits: 10 | first lines: 15, 16, 19, 22, 24, 25, 27, 30, 32, 34
- CONTROLLER_SERVICE | hits: 1 | first lines: 20
- PRODUCTION_FLAGS | hits: 1 | first lines: 14

### apps/web/src/features/community/social-layout.css
- LAYOUT | hits: 6 | first lines: 2, 3, 4, 12, 14, 15
- SHARED_UI | hits: 7 | first lines: 7, 9, 12, 13, 14, 15, 18
- DESIGN_SYSTEM | hits: 6 | first lines: 7, 12, 14, 15, 18, 19

### apps/web/src/features/community/socket-recovery.ts
- REALTIME | hits: 3 | first lines: 1, 15, 16

### apps/web/src/features/community/workspace.css
- LAYOUT | hits: 17 | first lines: 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 33, 34
- SHARED_UI | hits: 10 | first lines: 9, 27, 28, 33, 41, 44, 48, 51, 54, 58
- DESIGN_SYSTEM | hits: 23 | first lines: 3, 14, 17, 18, 22, 23, 25, 27, 36, 37, 39, 40

### apps/web/src/features/community/workspace-api.ts
- LAYOUT | hits: 8 | first lines: 77, 78, 80, 83, 95, 176, 177, 178
- API_CLIENT | hits: 2 | first lines: 83, 177
- AUTH_RBAC | hits: 22 | first lines: 8, 12, 47, 48, 49, 50, 54, 55, 56, 57, 58, 62
- REALTIME | hits: 1 | first lines: 56
- TESTS | hits: 5 | first lines: 14, 90, 108, 112, 139

### apps/web/src/features/community/WorkspaceFrame.tsx
- LAYOUT | hits: 22 | first lines: 1, 12, 13, 16, 26, 29, 35, 41, 54, 57, 58, 62
- NAVIGATION | hits: 2 | first lines: 21, 42
- SHARED_UI | hits: 1 | first lines: 55
- AUTH_RBAC | hits: 4 | first lines: 44, 45, 46, 55
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 8, 9, 31, 33, 56, 127

### apps/web/src/features/friends/friend-api.ts
- PRODUCTION_FLAGS | hits: 1 | first lines: 3

### apps/web/src/features/friends/FriendControls.tsx
- SHARED_UI | hits: 4 | first lines: 1, 2, 10, 18
- CONTROLLER_SERVICE | hits: 1 | first lines: 16
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 2

### apps/web/src/features/friends/FriendDirectory.tsx
- SHARED_UI | hits: 6 | first lines: 1, 9, 10, 22, 23, 24
- CONTROLLER_SERVICE | hits: 2 | first lines: 14, 16
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 1

### apps/web/src/features/friends/friends.css
- LAYOUT | hits: 1 | first lines: 4
- SHARED_UI | hits: 2 | first lines: 1, 4
- DESIGN_SYSTEM | hits: 2 | first lines: 1, 4

### apps/web/src/features/friends/friends-navigation.ts
- SHARED_UI | hits: 8 | first lines: 1, 2, 3, 6, 8, 11, 13, 15
- AUTH_RBAC | hits: 3 | first lines: 6, 7, 8

### apps/web/src/features/friends/friends-workspace.css
- LAYOUT | hits: 13 | first lines: 1, 2, 7, 12, 15, 16, 33, 74, 76, 79, 80, 81
- SHARED_UI | hits: 3 | first lines: 38, 72, 96
- DESIGN_SYSTEM | hits: 14 | first lines: 19, 24, 25, 31, 35, 36, 46, 68, 73, 75, 78, 84

### apps/web/src/features/groups/create-group.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/CreateGroupForm.tsx
- SHARED_UI | hits: 9 | first lines: 27, 29, 31, 33, 35, 37, 39, 40, 42
- CONTROLLER_SERVICE | hits: 1 | first lines: 20
- TESTS | hits: 1 | first lines: 22

### apps/web/src/features/groups/group.types.ts
- SHARED_UI | hits: 1 | first lines: 25

### apps/web/src/features/groups/group-admin.types.ts
- SHARED_UI | hits: 7 | first lines: 5, 7, 8, 12, 18, 19, 23

### apps/web/src/features/groups/group-admin-api.ts
- LAYOUT | hits: 1 | first lines: 90
- SHARED_UI | hits: 7 | first lines: 75, 76, 83, 84, 91, 92, 94
- API_CLIENT | hits: 1 | first lines: 90
- VALIDATOR | hits: 2 | first lines: 2, 39
- AUTH_RBAC | hits: 3 | first lines: 7, 29, 90
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 55, 58, 69, 70
- TESTS | hits: 2 | first lines: 20, 89

### apps/web/src/features/groups/group-admin-dashboard.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupAdminDashboard.tsx
- SHARED_UI | hits: 5 | first lines: 25, 28, 29, 30, 32
- CONTROLLER_SERVICE | hits: 1 | first lines: 21
- TESTS | hits: 1 | first lines: 14

### apps/web/src/features/groups/group-administration.css
- SHARED_UI | hits: 4 | first lines: 6, 7, 8, 10
- DESIGN_SYSTEM | hits: 2 | first lines: 4, 10

### apps/web/src/features/groups/GroupAdministration.tsx
- SHARED_UI | hits: 3 | first lines: 18, 38, 53
- AUTH_RBAC | hits: 1 | first lines: 40

### apps/web/src/features/groups/GroupAdvancedSettings.tsx
- SHARED_UI | hits: 1 | first lines: 22
- CONTROLLER_SERVICE | hits: 2 | first lines: 18, 19
- TESTS | hits: 1 | first lines: 14

### apps/web/src/features/groups/group-api.ts
- SHARED_UI | hits: 2 | first lines: 5, 69

### apps/web/src/features/groups/group-branding.css
- LAYOUT | hits: 7 | first lines: 42, 51, 165, 175, 209, 210, 214
- SHARED_UI | hits: 18 | first lines: 9, 11, 16, 21, 38, 42, 51, 57, 69, 75, 118, 151
- DESIGN_SYSTEM | hits: 7 | first lines: 8, 16, 53, 65, 107, 204, 215

### apps/web/src/features/groups/GroupBrandingEditor.tsx
- LAYOUT | hits: 5 | first lines: 212, 226, 438, 451, 473
- SHARED_UI | hits: 41 | first lines: 33, 60, 63, 202, 203, 204, 212, 216, 217, 218, 224, 228
- CONTROLLER_SERVICE | hits: 6 | first lines: 37, 123, 125, 132, 136, 142
- ERROR_HANDLING | hits: 1 | first lines: 365

### apps/web/src/features/groups/GroupBrandingImage.tsx
- CONTROLLER_SERVICE | hits: 1 | first lines: 23
- AUTH_RBAC | hits: 1 | first lines: 45
- ERROR_HANDLING | hits: 1 | first lines: 40

### apps/web/src/features/groups/GroupCard.tsx
- LAYOUT | hits: 4 | first lines: 5, 18, 24, 27
- SHARED_UI | hits: 1 | first lines: 26

### apps/web/src/features/groups/group-comment-moderation.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupCommentModeration.tsx
- LAYOUT | hits: 3 | first lines: 64, 130, 137
- SHARED_UI | hits: 14 | first lines: 3, 11, 64, 65, 66, 71, 72, 130, 131, 144, 145, 147
- CONTROLLER_SERVICE | hits: 4 | first lines: 33, 37, 85, 89
- AUTH_RBAC | hits: 1 | first lines: 119
- TESTS | hits: 1 | first lines: 15

### apps/web/src/features/groups/group-composer.css
- LAYOUT | hits: 3 | first lines: 13, 14, 21
- SHARED_UI | hits: 3 | first lines: 12, 14, 21
- DESIGN_SYSTEM | hits: 7 | first lines: 7, 8, 9, 11, 12, 19, 21

### apps/web/src/features/groups/group-composer-v2.css
- LAYOUT | hits: 5 | first lines: 13, 14, 15, 28, 31
- SHARED_UI | hits: 26 | first lines: 1, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16
- DESIGN_SYSTEM | hits: 9 | first lines: 3, 6, 14, 17, 18, 20, 21, 24, 31

### apps/web/src/features/groups/group-detail.types.ts
- SHARED_UI | hits: 1 | first lines: 6

### apps/web/src/features/groups/group-detail-api.ts
- LAYOUT | hits: 3 | first lines: 35, 36, 39
- SHARED_UI | hits: 3 | first lines: 7, 52, 53
- API_CLIENT | hits: 1 | first lines: 36
- AUTH_RBAC | hits: 4 | first lines: 3, 31, 35, 48
- TESTS | hits: 4 | first lines: 17, 56, 67, 70

### apps/web/src/features/groups/GroupDetailNavigation.tsx
- LAYOUT | hits: 1 | first lines: 2
- SHARED_UI | hits: 8 | first lines: 4, 7, 8, 9, 10, 11, 14, 15

### apps/web/src/features/groups/GroupDiscovery.tsx
- SHARED_UI | hits: 3 | first lines: 30, 31, 35
- CONTROLLER_SERVICE | hits: 3 | first lines: 16, 18, 20

### apps/web/src/features/groups/group-feed.css
- LAYOUT | hits: 2 | first lines: 1, 3
- SHARED_UI | hits: 8 | first lines: 7, 27, 28, 29, 41, 42, 44, 46
- DESIGN_SYSTEM | hits: 14 | first lines: 1, 6, 7, 12, 13, 14, 15, 16, 27, 30, 41, 43

### apps/web/src/features/groups/GroupFeedVideo.tsx
- SHARED_UI | hits: 3 | first lines: 120, 129, 130
- CONTROLLER_SERVICE | hits: 5 | first lines: 82, 85, 86, 88, 89
- ERROR_HANDLING | hits: 1 | first lines: 127

### apps/web/src/features/groups/GroupFilters.tsx
- SHARED_UI | hits: 6 | first lines: 12, 13, 14, 18, 19, 20

### apps/web/src/features/groups/group-header.css
- LAYOUT | hits: 2 | first lines: 1, 27
- SHARED_UI | hits: 10 | first lines: 22, 23, 24, 25, 41, 50, 56, 61, 64, 65
- DESIGN_SYSTEM | hits: 16 | first lines: 4, 9, 10, 14, 17, 22, 25, 36, 37, 42, 44, 53
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 61, 65

### apps/web/src/features/groups/GroupHeader.tsx
- LAYOUT | hits: 4 | first lines: 9, 25, 29, 32
- SHARED_UI | hits: 7 | first lines: 45, 52, 59, 66, 67, 70, 75
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 1, 35, 70, 75
- PRODUCTION_FLAGS | hits: 1 | first lines: 70

### apps/web/src/features/groups/group-interactions.css
- SHARED_UI | hits: 9 | first lines: 1, 7, 8, 9, 23, 24, 48, 49, 53
- DESIGN_SYSTEM | hits: 17 | first lines: 1, 5, 7, 11, 19, 20, 22, 30, 33, 35, 36, 39
- AUTH_RBAC | hits: 1 | first lines: 3

### apps/web/src/features/groups/GroupInvitationPanel.tsx
- SHARED_UI | hits: 3 | first lines: 58, 61, 62
- CONTROLLER_SERVICE | hits: 2 | first lines: 24, 28

### apps/web/src/features/groups/group-invitations.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/group-invitations-v2.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupInviteManager.tsx
- SHARED_UI | hits: 5 | first lines: 10, 40, 41, 43, 46
- CONTROLLER_SERVICE | hits: 2 | first lines: 13, 16

### apps/web/src/features/groups/group-media-api.ts
- AUTH_RBAC | hits: 5 | first lines: 2, 23, 24, 25, 96
- TESTS | hits: 1 | first lines: 54

### apps/web/src/features/groups/group-member-identity.css
- DESIGN_SYSTEM | hits: 2 | first lines: 9, 14

### apps/web/src/features/groups/group-member-identity.ts
- VALIDATOR | hits: 1 | first lines: 4
- AUTH_RBAC | hits: 1 | first lines: 4

### apps/web/src/features/groups/GroupMemberIdentity.tsx
- AUTH_RBAC | hits: 3 | first lines: 4, 19, 20
- REALTIME | hits: 1 | first lines: 19

### apps/web/src/features/groups/group-member-management.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupMemberManagement.tsx
- SHARED_UI | hits: 10 | first lines: 15, 30, 31, 39, 84, 85, 88, 89, 91, 95
- CONTROLLER_SERVICE | hits: 2 | first lines: 50, 55
- ERROR_HANDLING | hits: 6 | first lines: 47, 72, 79, 84, 86, 88

### apps/web/src/features/groups/GroupMemberRestrictions.tsx
- SHARED_UI | hits: 2 | first lines: 16, 17
- CONTROLLER_SERVICE | hits: 2 | first lines: 11, 12

### apps/web/src/features/groups/GroupMembers.tsx
- SHARED_UI | hits: 7 | first lines: 28, 29, 30, 31, 63, 64, 68
- CONTROLLER_SERVICE | hits: 2 | first lines: 43, 46
- TESTS | hits: 1 | first lines: 22

### apps/web/src/features/groups/group-member-search.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupMembershipActions.tsx
- SHARED_UI | hits: 2 | first lines: 12, 13

### apps/web/src/features/groups/group-members-rules.css
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/group-members-v2.css
- SHARED_UI | hits: 2 | first lines: 7, 8
- DESIGN_SYSTEM | hits: 8 | first lines: 2, 3, 5, 6, 7, 8, 9, 10

### apps/web/src/features/groups/GroupMemberTools.tsx
- SHARED_UI | hits: 2 | first lines: 28, 42

### apps/web/src/features/groups/group-moderation-history.css
- SHARED_UI | hits: 2 | first lines: 8, 18
- DESIGN_SYSTEM | hits: 6 | first lines: 5, 7, 11, 13, 14, 18

### apps/web/src/features/groups/GroupModerationHistory.tsx
- LAYOUT | hits: 2 | first lines: 75, 76
- SHARED_UI | hits: 4 | first lines: 76, 78, 79, 89
- CONTROLLER_SERVICE | hits: 2 | first lines: 40, 43
- PRODUCTION_FLAGS | hits: 1 | first lines: 16

### apps/web/src/features/groups/GroupModerationMedia.tsx
- SHARED_UI | hits: 1 | first lines: 27
- CONTROLLER_SERVICE | hits: 1 | first lines: 16
- ERROR_HANDLING | hits: 1 | first lines: 26

### apps/web/src/features/groups/GroupNewsFeed.tsx
- SHARED_UI | hits: 1 | first lines: 17
- CONTROLLER_SERVICE | hits: 2 | first lines: 14, 15

### apps/web/src/features/groups/GroupNotificationPreference.tsx
- SHARED_UI | hits: 1 | first lines: 12
- CONTROLLER_SERVICE | hits: 1 | first lines: 10
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 2, 5, 6, 7, 10, 11

### apps/web/src/features/groups/GroupPostCard.tsx
- LAYOUT | hits: 1 | first lines: 14
- CONTROLLER_SERVICE | hits: 1 | first lines: 11

### apps/web/src/features/groups/GroupPostComments.tsx
- SHARED_UI | hits: 7 | first lines: 8, 22, 24, 25, 26, 28, 29
- CONTROLLER_SERVICE | hits: 2 | first lines: 14, 15

### apps/web/src/features/groups/GroupPostComposer.tsx
- LAYOUT | hits: 4 | first lines: 1, 45, 78, 89
- SHARED_UI | hits: 19 | first lines: 15, 19, 21, 22, 23, 41, 45, 46, 47, 56, 77, 78
- CONTROLLER_SERVICE | hits: 1 | first lines: 49

### apps/web/src/features/groups/group-post-controls.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupPostInteractions.tsx
- SHARED_UI | hits: 2 | first lines: 5, 17
- CONTROLLER_SERVICE | hits: 2 | first lines: 12, 13

### apps/web/src/features/groups/GroupPostMedia.tsx
- SHARED_UI | hits: 1 | first lines: 23
- CONTROLLER_SERVICE | hits: 1 | first lines: 18
- ERROR_HANDLING | hits: 1 | first lines: 23

### apps/web/src/features/groups/group-post-menu.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 9 | first lines: 7, 8, 9, 10, 44, 60, 107, 131, 148
- DESIGN_SYSTEM | hits: 8 | first lines: 7, 9, 40, 55, 76, 89, 95, 103

### apps/web/src/features/groups/GroupPostMenu.tsx
- SHARED_UI | hits: 30 | first lines: 55, 58, 59, 60, 62, 308, 432, 433, 436, 440, 444, 445
- CONTROLLER_SERVICE | hits: 11 | first lines: 217, 220, 223, 235, 241, 254, 259, 262, 278, 284, 290
- AUTH_RBAC | hits: 6 | first lines: 38, 81, 88, 92, 111, 182

### apps/web/src/features/groups/group-post-moderation.css
- SHARED_UI | hits: 2 | first lines: 1, 87
- DESIGN_SYSTEM | hits: 3 | first lines: 1, 33, 78

### apps/web/src/features/groups/GroupPostModeration.tsx
- LAYOUT | hits: 1 | first lines: 52
- SHARED_UI | hits: 8 | first lines: 52, 53, 69, 71, 97, 123, 128, 129
- CONTROLLER_SERVICE | hits: 3 | first lines: 27, 30, 82
- TESTS | hits: 1 | first lines: 18

### apps/web/src/features/groups/group-reports.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupReports.tsx
- LAYOUT | hits: 1 | first lines: 30
- SHARED_UI | hits: 3 | first lines: 18, 22, 30
- CONTROLLER_SERVICE | hits: 2 | first lines: 26, 27

### apps/web/src/features/groups/group-role-management.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/GroupRoleManagement.tsx
- SHARED_UI | hits: 5 | first lines: 102, 103, 105, 106, 110
- CONTROLLER_SERVICE | hits: 2 | first lines: 33, 39
- AUTH_RBAC | hits: 2 | first lines: 1, 97
- PRODUCTION_FLAGS | hits: 1 | first lines: 97
- ERROR_HANDLING | hits: 5 | first lines: 32, 61, 66, 88, 100

### apps/web/src/features/groups/group-role-permissions.css
- SHARED_UI | hits: 2 | first lines: 1, 2
- DESIGN_SYSTEM | hits: 2 | first lines: 1, 2

### apps/web/src/features/groups/GroupRolePermissions.tsx
- SHARED_UI | hits: 1 | first lines: 27
- CONTROLLER_SERVICE | hits: 2 | first lines: 20, 23
- AUTH_RBAC | hits: 8 | first lines: 4, 9, 15, 18, 21, 22, 25, 27
- TESTS | hits: 1 | first lines: 15

### apps/web/src/features/groups/GroupRules.tsx
- SHARED_UI | hits: 1 | first lines: 22
- CONTROLLER_SERVICE | hits: 2 | first lines: 14, 16

### apps/web/src/features/groups/group-rules-management.css
- SHARED_UI | hits: 2 | first lines: 1, 3
- DESIGN_SYSTEM | hits: 2 | first lines: 1, 3

### apps/web/src/features/groups/GroupRulesManagement.tsx
- SHARED_UI | hits: 10 | first lines: 3, 17, 67, 84, 102, 104, 108, 110, 112, 120
- CONTROLLER_SERVICE | hits: 2 | first lines: 34, 40
- ERROR_HANDLING | hits: 6 | first lines: 33, 35, 61, 69, 94, 107
- TESTS | hits: 2 | first lines: 14, 18

### apps/web/src/features/groups/groups.css
- SHARED_UI | hits: 1 | first lines: 1

### apps/web/src/features/groups/group-settings.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 2 | first lines: 1, 3

### apps/web/src/features/groups/GroupSettings.tsx
- SHARED_UI | hits: 14 | first lines: 38, 85, 88, 94, 96, 97, 99, 102, 107, 109, 110, 111
- CONTROLLER_SERVICE | hits: 1 | first lines: 27
- TESTS | hits: 1 | first lines: 14

### apps/web/src/features/groups/GroupWorkspaceRails.tsx
- LAYOUT | hits: 3 | first lines: 17, 20, 50
- SHARED_UI | hits: 13 | first lines: 3, 4, 14, 15, 17, 19, 23, 25, 26, 28, 33, 47

### apps/web/src/features/groups/my-groups.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/groups/MyGroups.tsx
- LAYOUT | hits: 3 | first lines: 2, 72, 76
- SHARED_UI | hits: 5 | first lines: 68, 69, 74, 75, 78
- CONTROLLER_SERVICE | hits: 3 | first lines: 29, 33, 36

### apps/web/src/features/messenger/aid-completion.css
- LAYOUT | hits: 4 | first lines: 11, 20, 26, 126
- SHARED_UI | hits: 3 | first lines: 78, 89, 120
- DESIGN_SYSTEM | hits: 6 | first lines: 8, 27, 31, 57, 70, 125

### apps/web/src/features/messenger/aid-completion-api.ts
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 11, 122, 126, 127, 142
- TESTS | hits: 1 | first lines: 71

### apps/web/src/features/messenger/ConversationPreferences.tsx
- SHARED_UI | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 3 | first lines: 6, 8, 9
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 2, 4, 5

### apps/web/src/features/messenger/ConversationSearch.tsx
- SHARED_UI | hits: 1 | first lines: 10
- CONTROLLER_SERVICE | hits: 1 | first lines: 6
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 4

### apps/web/src/features/messenger/floating-chat.css
- SHARED_UI | hits: 3 | first lines: 6, 11, 12
- DESIGN_SYSTEM | hits: 5 | first lines: 5, 9, 11, 12, 13

### apps/web/src/features/messenger/FloatingChat.tsx
- LAYOUT | hits: 3 | first lines: 10, 27, 40
- SHARED_UI | hits: 4 | first lines: 19, 27, 28, 40
- CONTROLLER_SERVICE | hits: 2 | first lines: 24, 39
- AUTH_RBAC | hits: 3 | first lines: 16, 17, 19
- REALTIME | hits: 4 | first lines: 6, 13, 36, 38
- MESSENGER_NOTIFICATION | hits: 12 | first lines: 4, 5, 6, 10, 16, 24, 27, 33, 36, 38, 39, 40
- PRODUCTION_FLAGS | hits: 1 | first lines: 38

### apps/web/src/features/messenger/floating-chat-store.ts
- AUTH_RBAC | hits: 3 | first lines: 1, 10, 14
- REALTIME | hits: 2 | first lines: 9, 14

### apps/web/src/features/messenger/ForwardPicker.tsx
- LAYOUT | hits: 1 | first lines: 7
- SHARED_UI | hits: 2 | first lines: 3, 7
- CONTROLLER_SERVICE | hits: 1 | first lines: 5
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 2, 4, 5, 7

### apps/web/src/features/messenger/group-chat.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/messenger/group-chat-api.ts
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 4, 14, 17, 18
- PRODUCTION_FLAGS | hits: 1 | first lines: 4

### apps/web/src/features/messenger/GroupChatWorkspace.tsx
- LAYOUT | hits: 2 | first lines: 21, 30
- SHARED_UI | hits: 5 | first lines: 9, 12, 21, 30, 31
- CONTROLLER_SERVICE | hits: 8 | first lines: 11, 16, 19, 20, 25, 26, 28, 29
- REALTIME | hits: 2 | first lines: 7, 18
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 7, 18

### apps/web/src/features/messenger/inbox-preferences.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 1, 2

### apps/web/src/features/messenger/message-api.ts
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 5, 6, 15, 29, 36, 41
- TESTS | hits: 1 | first lines: 13

### apps/web/src/features/messenger/MessageThread.tsx
- LAYOUT | hits: 3 | first lines: 8, 22, 35
- SHARED_UI | hits: 19 | first lines: 21, 22, 98, 103, 104, 105, 106, 107, 108, 109, 110, 114
- CONTROLLER_SERVICE | hits: 14 | first lines: 21, 40, 43, 44, 46, 53, 54, 55, 60, 62, 69, 74
- MESSENGER_NOTIFICATION | hits: 13 | first lines: 1, 2, 3, 4, 13, 17, 18, 82, 89, 100, 102, 103
- ERROR_HANDLING | hits: 9 | first lines: 20, 49, 53, 55, 60, 69, 74, 76, 114

### apps/web/src/features/messenger/messenger-aid-agreement.css
- LAYOUT | hits: 1 | first lines: 11
- SHARED_UI | hits: 3 | first lines: 169, 188, 189
- DESIGN_SYSTEM | hits: 7 | first lines: 31, 43, 48, 61, 65, 122, 159

### apps/web/src/features/messenger/MessengerAidCompletion.tsx
- LAYOUT | hits: 2 | first lines: 265, 277
- SHARED_UI | hits: 14 | first lines: 271, 276, 373, 374, 385, 402, 407, 409, 414, 426, 443, 448
- CONTROLLER_SERVICE | hits: 15 | first lines: 64, 79, 92, 94, 96, 98, 101, 206, 207, 215, 221, 231
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 41, 67, 72, 88, 104

### apps/web/src/features/messenger/messenger-aid-context.css
- SHARED_UI | hits: 1 | first lines: 115
- DESIGN_SYSTEM | hits: 6 | first lines: 31, 45, 53, 60, 74, 111
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 1

### apps/web/src/features/messenger/MessengerAidContext.tsx
- LAYOUT | hits: 1 | first lines: 677
- SHARED_UI | hits: 15 | first lines: 426, 427, 434, 539, 540, 548, 550, 551, 559, 675, 676, 700
- CONTROLLER_SERVICE | hits: 18 | first lines: 270, 284, 294, 297, 302, 308, 313, 357, 359, 374, 388, 392
- MESSENGER_NOTIFICATION | hits: 13 | first lines: 1, 17, 97, 105, 128, 151, 276, 563, 567, 591, 594, 623
- TESTS | hits: 2 | first lines: 72, 90

### apps/web/src/features/messenger/MessengerAidHistory.tsx
- LAYOUT | hits: 1 | first lines: 194
- SHARED_UI | hits: 6 | first lines: 192, 193, 210, 226, 227, 232
- CONTROLLER_SERVICE | hits: 6 | first lines: 129, 146, 150, 168, 179, 185
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 110, 137, 154

### apps/web/src/features/messenger/messenger-api.ts
- MESSENGER_NOTIFICATION | hits: 31 | first lines: 4, 5, 6, 12, 13, 14, 15, 18, 19, 23, 24, 26
- PRODUCTION_FLAGS | hits: 1 | first lines: 4

### apps/web/src/features/messenger/messenger-attachment.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/messenger/MessengerAttachment.tsx
- LAYOUT | hits: 3 | first lines: 12, 13, 14
- SHARED_UI | hits: 1 | first lines: 25
- API_CLIENT | hits: 1 | first lines: 12
- CONTROLLER_SERVICE | hits: 2 | first lines: 21, 24
- AUTH_RBAC | hits: 3 | first lines: 2, 8, 11
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 6, 7, 12, 20, 24
- PRODUCTION_FLAGS | hits: 1 | first lines: 7

### apps/web/src/features/messenger/messenger-layout.css
- LAYOUT | hits: 5 | first lines: 2, 3, 4, 49, 136
- SHARED_UI | hits: 13 | first lines: 38, 55, 78, 79, 108, 109, 115, 123, 130, 131, 137, 138
- DESIGN_SYSTEM | hits: 35 | first lines: 9, 14, 21, 22, 33, 34, 38, 45, 47, 50, 53, 54
- MESSENGER_NOTIFICATION | hits: 7 | first lines: 1, 23, 57, 67, 68, 76, 91

### apps/web/src/features/messenger/messenger-requests.css
- SHARED_UI | hits: 1 | first lines: 1

### apps/web/src/features/messenger/MessengerRequests.tsx
- NAVIGATION | hits: 2 | first lines: 12, 21
- SHARED_UI | hits: 3 | first lines: 8, 13, 23
- CONTROLLER_SERVICE | hits: 7 | first lines: 9, 12, 16, 18, 19, 21, 22
- AUTH_RBAC | hits: 3 | first lines: 2, 9, 11
- REALTIME | hits: 1 | first lines: 9
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 5, 7, 11, 12, 15, 23

### apps/web/src/features/messenger/messenger-safety.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/features/messenger/MessengerSafety.tsx
- LAYOUT | hits: 1 | first lines: 18
- SHARED_UI | hits: 3 | first lines: 12, 18, 26
- CONTROLLER_SERVICE | hits: 9 | first lines: 7, 9, 10, 15, 16, 17, 22, 24, 25
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 4, 5, 21

### apps/web/src/features/messenger/messenger-ui-fix.css
- LAYOUT | hits: 14 | first lines: 1, 2, 3, 4, 5, 6, 7, 64, 78, 79, 80, 91
- SHARED_UI | hits: 8 | first lines: 26, 59, 60, 63, 75, 76, 80, 100
- DESIGN_SYSTEM | hits: 8 | first lines: 51, 79, 80, 86, 87, 88, 89, 90
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 1, 28, 38

### apps/web/src/features/messenger/preferences-api.ts
- MESSENGER_NOTIFICATION | hits: 5 | first lines: 3, 5, 6, 7, 9
- TESTS | hits: 1 | first lines: 4

### apps/web/src/features/messenger/reading-api.ts
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 4, 7, 8, 10
- TESTS | hits: 1 | first lines: 14

### apps/web/src/features/messenger/request-api.ts
- MESSENGER_NOTIFICATION | hits: 8 | first lines: 3, 6, 10, 12, 13, 14, 15, 16
- PRODUCTION_FLAGS | hits: 1 | first lines: 3

### apps/web/src/features/messenger/safety-api.ts
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 5, 7, 9, 10, 12, 14
- TESTS | hits: 1 | first lines: 14

### apps/web/src/features/messenger/StartChatButton.tsx
- NAVIGATION | hits: 1 | first lines: 14
- SHARED_UI | hits: 2 | first lines: 8, 15
- CONTROLLER_SERVICE | hits: 2 | first lines: 11, 14
- AUTH_RBAC | hits: 4 | first lines: 4, 9, 13, 14
- REALTIME | hits: 1 | first lines: 9
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 6, 13, 14

### apps/web/src/features/messenger/useMessengerRealtime.ts
- AUTH_RBAC | hits: 4 | first lines: 3, 27, 49, 63
- REALTIME | hits: 14 | first lines: 2, 6, 11, 18, 22, 41, 45, 52, 63, 64, 66, 74
- MESSENGER_NOTIFICATION | hits: 11 | first lines: 6, 11, 13, 18, 34, 41, 52, 54, 55, 56, 68
- PRODUCTION_FLAGS | hits: 4 | first lines: 18, 76, 79, 83

### apps/web/src/features/messenger/useReadReceipt.ts
- CONTROLLER_SERVICE | hits: 2 | first lines: 11, 15
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 9, 13, 26, 27

### apps/web/src/features/notifications/NotificationPanel.tsx
- SHARED_UI | hits: 4 | first lines: 34, 38, 75, 76
- CONTROLLER_SERVICE | hits: 1 | first lines: 31
- REALTIME | hits: 3 | first lines: 29, 71, 73
- MESSENGER_NOTIFICATION | hits: 20 | first lines: 1, 7, 8, 23, 24, 25, 26, 29, 31, 32, 33, 34

### apps/web/src/features/notifications/notification-presentation.ts
- REALTIME | hits: 3 | first lines: 163, 164, 165
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 3, 32, 57, 62, 204, 206
- TESTS | hits: 1 | first lines: 29

### apps/web/src/features/notifications/notifications.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 1

### apps/web/src/features/notifications/notification-socket.ts
- AUTH_RBAC | hits: 5 | first lines: 3, 19, 20, 31, 47
- REALTIME | hits: 10 | first lines: 2, 10, 12, 36, 39, 47, 49, 55, 60, 64
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 7, 36, 39, 42
- PRODUCTION_FLAGS | hits: 3 | first lines: 57, 60, 64

### apps/web/src/features/organizations/admin-evidence-inspection.api.ts
- TESTS | hits: 2 | first lines: 11, 13

### apps/web/src/features/organizations/campaign-contribution.ts
- SHARED_UI | hits: 4 | first lines: 6, 20, 62, 185
- TESTS | hits: 2 | first lines: 28, 35

### apps/web/src/features/organizations/campaign-draft.api.ts
- SHARED_UI | hits: 4 | first lines: 4, 30, 31, 40
- TESTS | hits: 1 | first lines: 31

### apps/web/src/features/organizations/campaign-evidence-test.api.ts
- TESTS | hits: 2 | first lines: 11, 13

### apps/web/src/features/organizations/campaign-sync.ts
- REALTIME | hits: 2 | first lines: 40, 88
- TESTS | hits: 1 | first lines: 30

### apps/web/src/features/organizations/organization-branding-capability.ts
- CONTROLLER_SERVICE | hits: 4 | first lines: 21, 22, 26, 28
- PRODUCTION_FLAGS | hits: 1 | first lines: 35

### apps/web/src/features/organizations/organization-draft.api.ts
- SHARED_UI | hits: 10 | first lines: 5, 27, 28, 29, 30, 52, 53, 54, 58, 59

### apps/web/src/features/organizations/organization-evidence.api.ts
- TESTS | hits: 1 | first lines: 12

### apps/web/src/features/organizations/organization-navigation.css
- LAYOUT | hits: 3 | first lines: 1, 170, 180
- SHARED_UI | hits: 14 | first lines: 1, 3, 23, 37, 41, 42, 92, 119, 130, 135, 156, 166
- DESIGN_SYSTEM | hits: 9 | first lines: 1, 29, 83, 88, 105, 123, 132, 181, 205

### apps/web/src/features/organizations/organization-navigation.ts
- AUTH_RBAC | hits: 3 | first lines: 15, 16, 17

### apps/web/src/features/organizations/OrganizationNavigation.tsx
- NAVIGATION | hits: 2 | first lines: 62, 99
- SHARED_UI | hits: 6 | first lines: 49, 53, 66, 92, 93, 105

### apps/web/src/features/organizations/organization-resource.api.ts
- TESTS | hits: 1 | first lines: 19

### apps/web/src/features/organizations/production-organization.api.ts
- REALTIME | hits: 4 | first lines: 165, 185, 193, 205
- PRODUCTION_FLAGS | hits: 1 | first lines: 27
- TESTS | hits: 2 | first lines: 68, 114

### apps/web/src/layouts/admin-center.css
- LAYOUT | hits: 141 | first lines: 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 17
- SHARED_UI | hits: 124 | first lines: 592, 607, 621, 622, 629, 630, 643, 644, 653, 664, 691, 751
- DESIGN_SYSTEM | hits: 186 | first lines: 4, 5, 6, 7, 8, 9, 14, 17, 25, 27, 28, 46

### apps/web/src/layouts/AdminCenterLayout.tsx
- LAYOUT | hits: 8 | first lines: 14, 18, 47, 49, 50, 52, 53, 121
- SHARED_UI | hits: 1 | first lines: 50
- AUTH_RBAC | hits: 8 | first lines: 20, 21, 23, 29, 30, 41, 127, 128

### apps/web/src/layouts/AdminLayout.tsx
- LAYOUT | hits: 3 | first lines: 1, 3, 4

### apps/web/src/layouts/AuthLayout.tsx
- LAYOUT | hits: 6 | first lines: 2, 5, 7, 9, 25, 27

### apps/web/src/layouts/auth-live.css
- LAYOUT | hits: 1 | first lines: 5
- SHARED_UI | hits: 1 | first lines: 5
- DESIGN_SYSTEM | hits: 3 | first lines: 4, 5, 6
- AUTH_RBAC | hits: 1 | first lines: 1

### apps/web/src/layouts/CommunityLayout.tsx
- LAYOUT | hits: 5 | first lines: 4, 6, 10, 12, 13
- SHARED_UI | hits: 6 | first lines: 2, 3, 7, 13, 15, 16
- MESSENGER_NOTIFICATION | hits: 3 | first lines: 8, 12, 16

### apps/web/src/layouts/layout.css
- LAYOUT | hits: 9 | first lines: 3, 17, 21, 36, 44, 85, 86, 98, 99
- SHARED_UI | hits: 6 | first lines: 35, 42, 46, 66, 88, 92
- DESIGN_SYSTEM | hits: 7 | first lines: 31, 63, 80, 83, 88, 90, 97

### apps/web/src/layouts/OrganizationLayout.tsx
- LAYOUT | hits: 7 | first lines: 2, 4, 5, 6, 7, 10, 18
- SHARED_UI | hits: 3 | first lines: 1, 14, 15

### apps/web/src/layouts/WorkspaceShell.tsx
- LAYOUT | hits: 16 | first lines: 4, 6, 13, 37, 49, 54, 58, 59, 79, 81, 91, 93
- SHARED_UI | hits: 13 | first lines: 3, 16, 67, 68, 70, 75, 83, 89, 97, 110, 111, 113

### apps/web/src/main.tsx
- SHARED_UI | hits: 3 | first lines: 6, 8, 12

### apps/web/src/pages/admin/AdminAccountsWorkspace.tsx
- LAYOUT | hits: 3 | first lines: 2, 17, 25
- SHARED_UI | hits: 1 | first lines: 25
- API_CLIENT | hits: 1 | first lines: 17
- AUTH_RBAC | hits: 2 | first lines: 7, 16
- TESTS | hits: 1 | first lines: 20

### apps/web/src/pages/admin/AdminAidManagement.tsx
- LAYOUT | hits: 2 | first lines: 505, 509
- SHARED_UI | hits: 64 | first lines: 85, 100, 102, 104, 105, 109, 110, 130, 197, 214, 215, 217

### apps/web/src/pages/admin/AdminAidMedia.tsx
- LAYOUT | hits: 2 | first lines: 29, 30
- SHARED_UI | hits: 9 | first lines: 45, 50, 68, 70, 71, 82, 86, 88, 89
- API_CLIENT | hits: 1 | first lines: 29
- CONTROLLER_SERVICE | hits: 8 | first lines: 19, 20, 22, 23, 42, 51, 53, 81
- AUTH_RBAC | hits: 6 | first lines: 2, 26, 27, 28, 33, 34
- TESTS | hits: 2 | first lines: 12, 38

### apps/web/src/pages/admin/AdminAidMonitor.tsx
- LAYOUT | hits: 2 | first lines: 275, 280
- SHARED_UI | hits: 18 | first lines: 145, 146, 148, 155, 164, 184, 187, 189, 247, 248, 251, 253

### apps/web/src/pages/admin/AdminAidReports.tsx
- SHARED_UI | hits: 11 | first lines: 15, 48, 50, 51, 52, 53, 60, 62, 63, 85, 87
- CONTROLLER_SERVICE | hits: 21 | first lines: 16, 18, 19, 20, 21, 22, 26, 28, 29, 30, 31, 36

### apps/web/src/pages/admin/AdminCampaignEvidenceInspection.tsx
- SHARED_UI | hits: 1 | first lines: 13
- CONTROLLER_SERVICE | hits: 3 | first lines: 6, 11, 12

### apps/web/src/pages/admin/AdminCatalogManagement.tsx
- LAYOUT | hits: 2 | first lines: 537, 542
- SHARED_UI | hits: 41 | first lines: 229, 230, 231, 234, 264, 273, 277, 280, 281, 283, 316, 330
- TESTS | hits: 2 | first lines: 65, 134

### apps/web/src/pages/admin/AdminCommentDirectory.tsx
- LAYOUT | hits: 5 | first lines: 80, 92, 528, 545, 641
- SHARED_UI | hits: 62 | first lines: 27, 36, 38, 40, 43, 50, 55, 100, 101, 102, 109, 119

### apps/web/src/pages/admin/admin-evidence-inspection.css
- DESIGN_SYSTEM | hits: 1 | first lines: 5

### apps/web/src/pages/admin/AdminEvidenceInspection.tsx
- SHARED_UI | hits: 18 | first lines: 51, 125, 126, 141, 349, 351, 359, 361, 367, 368, 373, 401
- CONTROLLER_SERVICE | hits: 25 | first lines: 15, 18, 19, 20, 21, 25, 32, 34, 35, 36, 220, 230
- PRODUCTION_FLAGS | hits: 5 | first lines: 38, 43, 46, 449, 450

### apps/web/src/pages/admin/AdminGroupManagement.tsx
- LAYOUT | hits: 7 | first lines: 219, 231, 463, 502, 633, 642, 670
- SHARED_UI | hits: 87 | first lines: 70, 93, 99, 101, 103, 104, 108, 136, 144, 206, 239, 240

### apps/web/src/pages/admin/AdminIntegrationPage.tsx
- LAYOUT | hits: 3 | first lines: 2, 8, 9
- SHARED_UI | hits: 1 | first lines: 8
- AUTH_RBAC | hits: 2 | first lines: 8, 9
- PRODUCTION_FLAGS | hits: 1 | first lines: 9

### apps/web/src/pages/admin/AdminLocationActions.tsx
- LAYOUT | hits: 6 | first lines: 155, 168, 587, 616, 717, 755
- SHARED_UI | hits: 32 | first lines: 229, 244, 265, 277, 298, 300, 309, 599, 600, 601, 614, 630
- CONTROLLER_SERVICE | hits: 3 | first lines: 346, 356, 496
- REALTIME | hits: 1 | first lines: 463
- TESTS | hits: 1 | first lines: 57

### apps/web/src/pages/admin/admin-location-reviews.css
- LAYOUT | hits: 3 | first lines: 13, 14, 199
- SHARED_UI | hits: 5 | first lines: 16, 114, 136, 147, 171
- DESIGN_SYSTEM | hits: 11 | first lines: 26, 31, 42, 57, 73, 82, 94, 109, 154, 180, 193

### apps/web/src/pages/admin/AdminLocationReviews.tsx
- LAYOUT | hits: 6 | first lines: 146, 162, 555, 583, 671, 713
- SHARED_UI | hits: 24 | first lines: 220, 241, 247, 300, 306, 307, 323, 565, 567, 569, 581, 611
- CONTROLLER_SERVICE | hits: 14 | first lines: 366, 376, 398, 404, 412, 422, 430, 454, 456, 486, 508, 524
- REALTIME | hits: 3 | first lines: 30, 74, 500

### apps/web/src/pages/admin/AdminLocationVerification.tsx
- LAYOUT | hits: 6 | first lines: 522, 538, 579, 601, 622, 646
- SHARED_UI | hits: 42 | first lines: 292, 310, 322, 325, 326, 327, 331, 335, 336, 337, 341, 344
- CONTROLLER_SERVICE | hits: 4 | first lines: 96, 104, 216, 481
- REALTIME | hits: 1 | first lines: 236

### apps/web/src/pages/admin/AdminManagementRoute.tsx
- LAYOUT | hits: 3 | first lines: 1, 84, 88
- AUTH_RBAC | hits: 2 | first lines: 35, 41

### apps/web/src/pages/admin/AdminMedia.tsx
- LAYOUT | hits: 10 | first lines: 3, 126, 138, 408, 436, 638, 651, 712, 760, 769
- SHARED_UI | hits: 79 | first lines: 46, 55, 57, 59, 60, 64, 65, 71, 75, 146, 147, 148
- CONTROLLER_SERVICE | hits: 4 | first lines: 48, 49, 71, 76
- AUTH_RBAC | hits: 2 | first lines: 79, 769
- ERROR_HANDLING | hits: 2 | first lines: 466, 484
- TESTS | hits: 2 | first lines: 21, 26

### apps/web/src/pages/admin/admin-messenger-reports.css
- LAYOUT | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/admin/AdminMessengerReports.tsx
- LAYOUT | hits: 1 | first lines: 27
- SHARED_UI | hits: 1 | first lines: 27
- CONTROLLER_SERVICE | hits: 4 | first lines: 23, 24, 25, 26
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 3, 5, 21, 24, 25, 26
- TESTS | hits: 1 | first lines: 12

### apps/web/src/pages/admin/AdminOrganizationManagement.tsx
- LAYOUT | hits: 8 | first lines: 229, 239, 400, 438, 598, 618, 642, 646
- SHARED_UI | hits: 89 | first lines: 92, 119, 124, 126, 128, 131, 149, 216, 245, 246, 248, 249
- TESTS | hits: 1 | first lines: 776

### apps/web/src/pages/admin/admin-organization-review.css
- LAYOUT | hits: 12 | first lines: 1, 6, 36, 84, 93, 98, 102, 174, 201, 208, 263, 287
- SHARED_UI | hits: 8 | first lines: 1, 185, 187, 197, 201, 208, 279, 287
- DESIGN_SYSTEM | hits: 16 | first lines: 1, 37, 44, 50, 79, 94, 99, 130, 135, 146, 175, 180

### apps/web/src/pages/admin/AdminOrganizationReviewPage.tsx
- LAYOUT | hits: 4 | first lines: 52, 79, 308, 311
- SHARED_UI | hits: 18 | first lines: 19, 22, 31, 46, 71, 72, 75, 224, 225, 226, 227, 274
- CONTROLLER_SERVICE | hits: 1 | first lines: 14
- AUTH_RBAC | hits: 3 | first lines: 308, 310, 311
- PRODUCTION_FLAGS | hits: 1 | first lines: 22

### apps/web/src/pages/admin/AdminOverview.tsx
- LAYOUT | hits: 5 | first lines: 5, 592, 596, 608, 685
- SHARED_UI | hits: 8 | first lines: 425, 426, 427, 429, 439, 440, 442, 553
- AUTH_RBAC | hits: 9 | first lines: 610, 612, 615, 616, 670, 676, 677, 679, 680
- PRODUCTION_FLAGS | hits: 2 | first lines: 668, 669
- TESTS | hits: 1 | first lines: 118

### apps/web/src/pages/admin/AdminQueue.tsx
- LAYOUT | hits: 3 | first lines: 9, 42, 47
- SHARED_UI | hits: 6 | first lines: 14, 27, 28, 29, 30, 31
- CONTROLLER_SERVICE | hits: 8 | first lines: 17, 18, 19, 20, 21, 22, 23, 24
- AUTH_RBAC | hits: 3 | first lines: 43, 44, 45
- MESSENGER_NOTIFICATION | hits: 7 | first lines: 6, 13, 14, 31, 35, 36, 45
- PRODUCTION_FLAGS | hits: 1 | first lines: 45

### apps/web/src/pages/admin/AdminReportDirectory.tsx
- SHARED_UI | hits: 11 | first lines: 12, 24, 27, 43, 44, 45, 46, 53, 57, 64, 69
- CONTROLLER_SERVICE | hits: 2 | first lines: 19, 27

### apps/web/src/pages/admin/admin-review-decision.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/admin/AdminReviewDecisionForm.tsx
- SHARED_UI | hits: 4 | first lines: 20, 22, 23, 24
- CONTROLLER_SERVICE | hits: 4 | first lines: 10, 14, 15, 16

### apps/web/src/pages/admin/AdminRoles.tsx
- LAYOUT | hits: 3 | first lines: 4, 54, 66
- SHARED_UI | hits: 4 | first lines: 38, 47, 55, 60
- AUTH_RBAC | hits: 14 | first lines: 1, 3, 18, 19, 25, 34, 35, 41, 46, 54, 57, 59

### apps/web/src/pages/admin/AdminUserDirectory.tsx
- LAYOUT | hits: 3 | first lines: 2, 68, 100
- SHARED_UI | hits: 10 | first lines: 70, 72, 73, 74, 75, 76, 84, 87, 89, 95
- CONTROLLER_SERVICE | hits: 1 | first lines: 40
- AUTH_RBAC | hits: 4 | first lines: 14, 61, 86, 100
- ERROR_HANDLING | hits: 6 | first lines: 24, 50, 55, 56, 64, 88

### apps/web/src/pages/admin/CommunityModerationWorkspace.tsx
- LAYOUT | hits: 8 | first lines: 9, 57, 114, 140, 269, 278, 335, 341
- SHARED_UI | hits: 51 | first lines: 58, 59, 63, 76, 78, 80, 83, 114, 116, 118, 119, 120
- CONTROLLER_SERVICE | hits: 3 | first lines: 35, 92, 93
- AUTH_RBAC | hits: 1 | first lines: 341
- ERROR_HANDLING | hits: 14 | first lines: 72, 95, 96, 97, 101, 102, 109, 111, 126, 135, 169, 181

### apps/web/src/pages/admin/OwnAudit.tsx
- LAYOUT | hits: 3 | first lines: 2, 29, 45
- SHARED_UI | hits: 8 | first lines: 30, 33, 34, 35, 36, 39, 40, 41
- AUTH_RBAC | hits: 1 | first lines: 45

### apps/web/src/pages/auth/AdminMfaPage.tsx
- NAVIGATION | hits: 2 | first lines: 22, 38
- SHARED_UI | hits: 2 | first lines: 5, 33
- API_CLIENT | hits: 1 | first lines: 16
- AUTH_RBAC | hits: 2 | first lines: 19, 28

### apps/web/src/pages/auth/forgot-password-otp.css
- SHARED_UI | hits: 3 | first lines: 4, 5, 8
- DESIGN_SYSTEM | hits: 4 | first lines: 3, 4, 7, 8

### apps/web/src/pages/auth/ForgotPasswordPage.tsx
- LAYOUT | hits: 5 | first lines: 81, 85, 93, 97, 125
- SHARED_UI | hits: 12 | first lines: 2, 3, 84, 101, 102, 109, 111, 114, 118, 119, 121, 123
- VALIDATOR | hits: 3 | first lines: 11, 51, 73
- AUTH_RBAC | hits: 2 | first lines: 10, 66
- TESTS | hits: 1 | first lines: 58

### apps/web/src/pages/auth/LoginPage.tsx
- LAYOUT | hits: 3 | first lines: 49, 59, 72
- SHARED_UI | hits: 7 | first lines: 5, 6, 51, 52, 66, 67, 69
- API_CLIENT | hits: 1 | first lines: 34
- VALIDATOR | hits: 2 | first lines: 11, 27
- AUTH_RBAC | hits: 6 | first lines: 4, 15, 20, 46, 54, 62
- TESTS | hits: 2 | first lines: 35, 45

### apps/web/src/pages/auth/RegisterPage.tsx
- LAYOUT | hits: 3 | first lines: 39, 43, 55
- NAVIGATION | hits: 1 | first lines: 30
- SHARED_UI | hits: 7 | first lines: 2, 3, 47, 48, 49, 50, 51
- VALIDATOR | hits: 2 | first lines: 9, 22

### apps/web/src/pages/auth/ResetPasswordPage.tsx
- LAYOUT | hits: 3 | first lines: 1, 27, 91
- SHARED_UI | hits: 6 | first lines: 2, 3, 81, 95, 96, 98
- VALIDATOR | hits: 3 | first lines: 10, 19, 69
- AUTH_RBAC | hits: 2 | first lines: 9, 61

### apps/web/src/pages/auth/VerifyEmailPage.tsx
- LAYOUT | hits: 3 | first lines: 39, 48, 64
- NAVIGATION | hits: 1 | first lines: 40
- SHARED_UI | hits: 6 | first lines: 2, 3, 40, 55, 56, 61
- VALIDATOR | hits: 2 | first lines: 10, 23

### apps/web/src/pages/community/ActivityReceiptProgress.tsx
- LAYOUT | hits: 3 | first lines: 212, 294, 304
- TESTS | hits: 2 | first lines: 44, 58

### apps/web/src/pages/community/AidAreaMap.tsx
- SHARED_UI | hits: 1 | first lines: 16
- PRODUCTION_FLAGS | hits: 1 | first lines: 14
- TESTS | hits: 1 | first lines: 8

### apps/web/src/pages/community/aid-composer-v6.css
- SHARED_UI | hits: 10 | first lines: 41, 50, 64, 97, 98, 114, 127, 128, 242, 257
- DESIGN_SYSTEM | hits: 20 | first lines: 4, 5, 6, 7, 30, 37, 59, 82, 91, 109, 110, 115

### apps/web/src/pages/community/AidContactButton.tsx
- NAVIGATION | hits: 1 | first lines: 10
- SHARED_UI | hits: 2 | first lines: 26, 46
- CONTROLLER_SERVICE | hits: 2 | first lines: 27, 31
- AUTH_RBAC | hits: 4 | first lines: 5, 23, 24, 32
- MESSENGER_NOTIFICATION | hits: 12 | first lines: 3, 4, 6, 9, 19, 22, 24, 29, 37, 42, 43, 46

### apps/web/src/pages/community/aid-editor-v2.css
- LAYOUT | hits: 12 | first lines: 1, 9, 14, 17, 23, 37, 44, 937, 944, 950, 958, 962
- SHARED_UI | hits: 30 | first lines: 5, 6, 128, 168, 277, 286, 295, 322, 327, 328, 332, 474
- DESIGN_SYSTEM | hits: 46 | first lines: 4, 5, 6, 45, 52, 59, 63, 86, 92, 118, 124, 130
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 8

### apps/web/src/pages/community/aid-feed-v7.css
- DESIGN_SYSTEM | hits: 18 | first lines: 4, 5, 6, 7, 49, 57, 64, 86, 98, 111, 123, 129

### apps/web/src/pages/community/aid-feed-v8.css
- DESIGN_SYSTEM | hits: 2 | first lines: 7, 49

### apps/web/src/pages/community/aid-management-simple.css
- LAYOUT | hits: 4 | first lines: 3, 128, 224, 233
- SHARED_UI | hits: 4 | first lines: 98, 111, 123, 154
- DESIGN_SYSTEM | hits: 18 | first lines: 33, 38, 49, 62, 69, 74, 93, 102, 119, 137, 141, 145

### apps/web/src/pages/community/aid-messenger-v2.css
- LAYOUT | hits: 15 | first lines: 19, 44, 51, 56, 61, 218, 226, 236, 264, 276, 280, 284
- SHARED_UI | hits: 10 | first lines: 61, 145, 226, 284, 332, 361, 440, 445, 450, 455
- DESIGN_SYSTEM | hits: 38 | first lines: 52, 57, 65, 76, 92, 97, 110, 130, 135, 142, 157, 169
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 249

### apps/web/src/pages/community/aid-owner-v2.css
- SHARED_UI | hits: 4 | first lines: 71, 72, 150, 178
- DESIGN_SYSTEM | hits: 15 | first lines: 27, 33, 115, 165, 184, 189, 192, 240, 246, 284, 309, 324

### apps/web/src/pages/community/aid-proposal-v2.css
- SHARED_UI | hits: 2 | first lines: 65, 77
- DESIGN_SYSTEM | hits: 8 | first lines: 14, 21, 44, 51, 60, 95, 100, 122

### apps/web/src/pages/community/aid-registration-v2.css
- LAYOUT | hits: 6 | first lines: 21, 31, 36, 42, 182, 189
- SHARED_UI | hits: 8 | first lines: 42, 87, 88, 126, 147, 148, 169, 205
- DESIGN_SYSTEM | hits: 8 | first lines: 33, 46, 79, 143, 177, 190, 212, 229

### apps/web/src/pages/community/AidSocialActions.tsx
- LAYOUT | hits: 2 | first lines: 30, 34
- SHARED_UI | hits: 2 | first lines: 31, 33
- CONTROLLER_SERVICE | hits: 3 | first lines: 17, 18, 19

### apps/web/src/pages/community/aid-social-feed.css
- LAYOUT | hits: 19 | first lines: 67, 136, 149, 188, 424, 430, 459, 464, 498, 504, 526, 604
- SHARED_UI | hits: 28 | first lines: 9, 10, 23, 42, 43, 44, 62, 63, 86, 87, 88, 91
- DESIGN_SYSTEM | hits: 74 | first lines: 13, 25, 29, 35, 36, 57, 60, 63, 70, 71, 75, 76

### apps/web/src/pages/community/CommunityFeedWorkspace.tsx
- NAVIGATION | hits: 4 | first lines: 22, 106, 127, 163
- SHARED_UI | hits: 13 | first lines: 6, 35, 70, 143, 145, 146, 147, 148, 149, 152, 153, 156
- CONTROLLER_SERVICE | hits: 4 | first lines: 73, 75, 81, 138
- AUTH_RBAC | hits: 6 | first lines: 18, 29, 32, 46, 83, 161

### apps/web/src/pages/community/community-map-v2.css
- LAYOUT | hits: 9 | first lines: 7, 16, 22, 30, 36, 68, 75, 325, 329
- SHARED_UI | hits: 10 | first lines: 42, 48, 49, 50, 62, 112, 113, 114, 139, 318
- DESIGN_SYSTEM | hits: 17 | first lines: 18, 25, 32, 38, 58, 102, 108, 125, 186, 197, 202, 224

### apps/web/src/pages/community/community-map-v3.css
- LAYOUT | hits: 2 | first lines: 1, 190
- SHARED_UI | hits: 2 | first lines: 31, 119
- DESIGN_SYSTEM | hits: 14 | first lines: 16, 45, 51, 69, 74, 111, 115, 126, 153, 167, 180, 188

### apps/web/src/pages/community/community-map-v4.css
- DESIGN_SYSTEM | hits: 7 | first lines: 25, 30, 43, 69, 73, 78, 93

### apps/web/src/pages/community/community-map-v5.1.css
- LAYOUT | hits: 54 | first lines: 3, 5, 13, 14, 15, 22, 30, 35, 41, 46, 53, 62
- SHARED_UI | hits: 6 | first lines: 46, 53, 92, 93, 240, 308
- DESIGN_SYSTEM | hits: 22 | first lines: 36, 42, 57, 84, 89, 95, 114, 132, 137, 141, 179, 185

### apps/web/src/pages/community/community-map-v5.css
- SHARED_UI | hits: 3 | first lines: 6, 7, 18
- DESIGN_SYSTEM | hits: 6 | first lines: 21, 33, 39, 45, 59, 68

### apps/web/src/pages/community/CommunityPostDetailWorkspace.tsx
- SHARED_UI | hits: 1 | first lines: 13
- CONTROLLER_SERVICE | hits: 1 | first lines: 12
- AUTH_RBAC | hits: 4 | first lines: 4, 10, 16, 17

### apps/web/src/pages/community/CommunityReadPage.tsx
- LAYOUT | hits: 2 | first lines: 24, 26
- SHARED_UI | hits: 11 | first lines: 5, 6, 40, 41, 57, 64, 73, 74, 75, 76, 79
- API_CLIENT | hits: 1 | first lines: 25
- CONTROLLER_SERVICE | hits: 5 | first lines: 18, 26, 30, 32, 36
- AUTH_RBAC | hits: 3 | first lines: 4, 23, 24

### apps/web/src/pages/community/community-search.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 3 | first lines: 2, 3, 5
- DESIGN_SYSTEM | hits: 3 | first lines: 2, 3, 5

### apps/web/src/pages/community/CommunitySearchWorkspace.tsx
- NAVIGATION | hits: 4 | first lines: 15, 104, 117, 130
- SHARED_UI | hits: 16 | first lines: 11, 12, 81, 84, 85, 86, 87, 110, 111, 113, 117, 120
- CONTROLLER_SERVICE | hits: 8 | first lines: 30, 34, 35, 42, 46, 50, 55, 62
- AUTH_RBAC | hits: 10 | first lines: 6, 24, 56, 69, 80, 97, 99, 120, 125, 131

### apps/web/src/pages/community/connection-management.css
- SHARED_UI | hits: 6 | first lines: 2, 3, 4, 5, 11, 12
- DESIGN_SYSTEM | hits: 1 | first lines: 12

### apps/web/src/pages/community/ConnectionManagement.tsx
- NAVIGATION | hits: 3 | first lines: 13, 96, 99
- SHARED_UI | hits: 14 | first lines: 2, 3, 8, 74, 76, 78, 83, 86, 87, 89, 90, 91
- CONTROLLER_SERVICE | hits: 4 | first lines: 21, 22, 26, 52
- AUTH_RBAC | hits: 2 | first lines: 45, 97

### apps/web/src/pages/community/FriendsPage.tsx
- LAYOUT | hits: 3 | first lines: 25, 44, 47
- NAVIGATION | hits: 2 | first lines: 8, 36
- SHARED_UI | hits: 7 | first lines: 5, 23, 27, 37, 38, 41, 43
- AUTH_RBAC | hits: 4 | first lines: 37, 39, 40, 48

### apps/web/src/pages/community/HandoverWorkspace.tsx
- LAYOUT | hits: 2 | first lines: 35, 37
- SHARED_UI | hits: 7 | first lines: 38, 39, 40, 41, 45, 46, 54
- CONTROLLER_SERVICE | hits: 6 | first lines: 20, 61, 62, 63, 64, 65
- AUTH_RBAC | hits: 2 | first lines: 73, 74

### apps/web/src/pages/community/InteractiveAidMap.tsx
- SHARED_UI | hits: 32 | first lines: 12, 13, 15, 199, 200, 201, 205, 213, 257, 263, 337, 340
- PRODUCTION_FLAGS | hits: 8 | first lines: 171, 172, 173, 175, 304, 305, 308, 317
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 106
- ERROR_HANDLING | hits: 2 | first lines: 57, 129
- TESTS | hits: 4 | first lines: 13, 176, 310, 312

### apps/web/src/pages/community/location-directory.css
- LAYOUT | hits: 30 | first lines: 14, 15, 16, 235, 242, 341, 346, 473, 478, 954, 963, 981
- SHARED_UI | hits: 26 | first lines: 50, 51, 115, 131, 135, 251, 263, 639, 653, 679, 1041, 1048
- DESIGN_SYSTEM | hits: 82 | first lines: 26, 33, 46, 88, 95, 103, 111, 124, 154, 170, 176, 188

### apps/web/src/pages/community/LocationDirectory.tsx
- LAYOUT | hits: 9 | first lines: 657, 677, 738, 771, 803, 1019, 1059, 1108, 1122
- SHARED_UI | hits: 37 | first lines: 543, 562, 568, 572, 580, 661, 663, 675, 781, 783, 785, 801
- CONTROLLER_SERVICE | hits: 5 | first lines: 181, 230, 435, 469, 611

### apps/web/src/pages/community/MemberProfile.tsx
- LAYOUT | hits: 1 | first lines: 104
- NAVIGATION | hits: 11 | first lines: 17, 47, 108, 109, 110, 111, 112, 113, 114, 117, 130
- SHARED_UI | hits: 15 | first lines: 13, 14, 99, 103, 107, 108, 109, 110, 111, 112, 113, 114
- CONTROLLER_SERVICE | hits: 4 | first lines: 33, 61, 70, 92
- AUTH_RBAC | hits: 2 | first lines: 129, 131
- TESTS | hits: 1 | first lines: 38

### apps/web/src/pages/community/mutual-aid.css
- LAYOUT | hits: 3 | first lines: 1, 4, 60
- SHARED_UI | hits: 22 | first lines: 5, 6, 14, 22, 23, 24, 31, 32, 62, 66, 68, 70
- DESIGN_SYSTEM | hits: 25 | first lines: 2, 12, 19, 20, 23, 25, 37, 38, 50, 51, 52, 53

### apps/web/src/pages/community/MutualAidAttachments.tsx
- LAYOUT | hits: 2 | first lines: 18, 19
- SHARED_UI | hits: 2 | first lines: 36, 37
- API_CLIENT | hits: 1 | first lines: 18
- CONTROLLER_SERVICE | hits: 5 | first lines: 12, 13, 15, 24, 42
- AUTH_RBAC | hits: 3 | first lines: 3, 10, 17
- REALTIME | hits: 5 | first lines: 6, 9, 27, 28, 30
- TESTS | hits: 2 | first lines: 8, 22

### apps/web/src/pages/community/MutualAidFormFields.tsx
- LAYOUT | hits: 1 | first lines: 82
- SHARED_UI | hits: 6 | first lines: 9, 10, 11, 18, 108, 110
- TESTS | hits: 1 | first lines: 18

### apps/web/src/pages/community/mutual-aid-v2.css
- LAYOUT | hits: 28 | first lines: 1, 2, 16, 21, 22, 34, 35, 36, 49, 50, 51, 52
- SHARED_UI | hits: 11 | first lines: 5, 6, 7, 8, 20, 22, 37, 38, 41, 62, 68
- DESIGN_SYSTEM | hits: 12 | first lines: 4, 10, 19, 20, 22, 24, 31, 36, 52, 58, 64, 68
- REALTIME | hits: 2 | first lines: 45, 46

### apps/web/src/pages/community/MutualAidWorkspace.tsx
- LAYOUT | hits: 55 | first lines: 303, 304, 366, 1005, 1035, 1457, 1495, 1722, 1727, 1742, 2011, 2018
- SHARED_UI | hits: 407 | first lines: 33, 47, 298, 354, 372, 375, 482, 484, 1023, 1025, 1033, 1049
- CONTROLLER_SERVICE | hits: 30 | first lines: 101, 110, 116, 143, 1549, 1552, 1669, 1678, 1680, 1689, 1692, 1698
- VALIDATOR | hits: 1 | first lines: 8848
- AUTH_RBAC | hits: 33 | first lines: 60, 664, 1121, 1569, 1671, 1963, 2100, 3590, 5282, 5523, 5525, 5820
- REALTIME | hits: 19 | first lines: 51, 55, 243, 274, 2212, 3187, 3193, 3211, 3216, 3217, 3224, 3225
- MESSENGER_NOTIFICATION | hits: 15 | first lines: 20, 76, 243, 274, 601, 618, 1419, 1509, 1719, 1728, 1988, 2000
- PRODUCTION_FLAGS | hits: 1 | first lines: 10889
- ERROR_HANDLING | hits: 1 | first lines: 4460
- TESTS | hits: 21 | first lines: 83, 186, 387, 446, 497, 744, 808, 810, 4394, 4744, 5148, 5632

### apps/web/src/pages/community/my-activities-dashboard.css
- LAYOUT | hits: 1 | first lines: 32
- SHARED_UI | hits: 3 | first lines: 48, 60, 172
- DESIGN_SYSTEM | hits: 14 | first lines: 12, 21, 28, 55, 74, 80, 124, 129, 136, 142, 161, 168

### apps/web/src/pages/community/my-activities-list.css
- LAYOUT | hits: 4 | first lines: 407, 414, 420, 553
- SHARED_UI | hits: 6 | first lines: 163, 311, 344, 378, 434, 446
- DESIGN_SYSTEM | hits: 30 | first lines: 13, 21, 76, 82, 88, 99, 135, 159, 173, 179, 191, 266

### apps/web/src/pages/community/my-activities-progress.css
- LAYOUT | hits: 7 | first lines: 11, 14, 22, 85, 96, 110, 114
- DESIGN_SYSTEM | hits: 6 | first lines: 23, 27, 52, 60, 87, 105

### apps/web/src/pages/community/my-activities-v3.css
- SHARED_UI | hits: 3 | first lines: 12, 26, 31
- DESIGN_SYSTEM | hits: 5 | first lines: 19, 60, 65, 72, 85

### apps/web/src/pages/community/my-activities-v4.css
- SHARED_UI | hits: 13 | first lines: 31, 50, 56, 60, 75, 87, 160, 199, 223, 224, 235, 246
- DESIGN_SYSTEM | hits: 16 | first lines: 11, 44, 83, 102, 109, 136, 143, 150, 187, 195, 213, 219

### apps/web/src/pages/community/my-activities-v5.css
- LAYOUT | hits: 2 | first lines: 46, 301
- SHARED_UI | hits: 4 | first lines: 71, 86, 90, 296
- DESIGN_SYSTEM | hits: 20 | first lines: 18, 26, 32, 39, 65, 82, 124, 130, 135, 140, 191, 195

### apps/web/src/pages/community/my-activities-v6.css
- SHARED_UI | hits: 3 | first lines: 56, 70, 110
- DESIGN_SYSTEM | hits: 7 | first lines: 18, 24, 43, 47, 122, 126, 134

### apps/web/src/pages/community/nova-chat.css
- LAYOUT | hits: 3 | first lines: 1, 2, 5
- DESIGN_SYSTEM | hits: 2 | first lines: 5, 8

### apps/web/src/pages/community/NovaChatWorkspace.tsx
- LAYOUT | hits: 6 | first lines: 171, 203, 206, 261, 589, 669
- SHARED_UI | hits: 58 | first lines: 45, 46, 47, 54, 108, 110, 125, 166, 208, 209, 210, 217
- API_CLIENT | hits: 1 | first lines: 170
- CONTROLLER_SERVICE | hits: 10 | first lines: 21, 29, 65, 87, 93, 97, 135, 158, 201, 641
- AUTH_RBAC | hits: 9 | first lines: 4, 144, 151, 168, 169, 178, 179, 679, 680
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 94, 171
- PRODUCTION_FLAGS | hits: 2 | first lines: 146, 156
- DEPLOYMENT_STORAGE_EMAIL | hits: 1 | first lines: 148

### apps/web/src/pages/community/nova-redesign.css
- LAYOUT | hits: 15 | first lines: 1, 28, 32, 33, 34, 38, 42, 337, 631, 642, 651, 661
- SHARED_UI | hits: 16 | first lines: 32, 34, 38, 42, 104, 118, 204, 222, 227, 323, 331, 429
- DESIGN_SYSTEM | hits: 43 | first lines: 2, 3, 4, 5, 6, 7, 8, 66, 73, 95, 115, 178
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 527

### apps/web/src/pages/community/personal-profile.css
- LAYOUT | hits: 2 | first lines: 2, 62
- SHARED_UI | hits: 17 | first lines: 1, 9, 12, 13, 14, 15, 23, 41, 44, 45, 46, 48
- DESIGN_SYSTEM | hits: 16 | first lines: 1, 6, 10, 13, 19, 26, 28, 31, 32, 36, 40, 45

### apps/web/src/pages/community/PersonalProfile.tsx
- LAYOUT | hits: 1 | first lines: 208
- NAVIGATION | hits: 3 | first lines: 162, 172, 197
- SHARED_UI | hits: 26 | first lines: 22, 23, 77, 79, 95, 160, 206, 211, 212, 213, 218, 219
- CONTROLLER_SERVICE | hits: 6 | first lines: 45, 117, 137, 140, 141, 142
- AUTH_RBAC | hits: 2 | first lines: 249, 250
- TESTS | hits: 1 | first lines: 51

### apps/web/src/pages/community/public-aid-media.css
- DESIGN_SYSTEM | hits: 4 | first lines: 9, 10, 11, 12

### apps/web/src/pages/community/PublicAidMedia.tsx
- SHARED_UI | hits: 2 | first lines: 2, 25
- API_CLIENT | hits: 1 | first lines: 32
- CONTROLLER_SERVICE | hits: 9 | first lines: 18, 38, 105, 117, 130, 150, 153, 177, 183
- AUTH_RBAC | hits: 4 | first lines: 4, 15, 36, 60
- ERROR_HANDLING | hits: 1 | first lines: 32
- TESTS | hits: 3 | first lines: 13, 20, 163

### apps/web/src/pages/community/VolunteerCenter.tsx
- LAYOUT | hits: 1 | first lines: 106
- SHARED_UI | hits: 14 | first lines: 35, 36, 37, 39, 109, 110, 112, 113, 118, 119, 120, 121
- CONTROLLER_SERVICE | hits: 8 | first lines: 54, 61, 81, 131, 132, 133, 134, 135
- AUTH_RBAC | hits: 2 | first lines: 143, 144

### apps/web/src/pages/community/VolunteerCoordinator.tsx
- SHARED_UI | hits: 26 | first lines: 32, 33, 38, 49, 64, 67, 68, 69, 70, 73, 74, 75
- CONTROLLER_SERVICE | hits: 2 | first lines: 19, 44

### apps/web/src/pages/community/volunteer-detail.css
- SHARED_UI | hits: 1 | first lines: 8
- DESIGN_SYSTEM | hits: 1 | first lines: 5

### apps/web/src/pages/dev/components/CollectionExamples.tsx
- LAYOUT | hits: 2 | first lines: 24, 25
- SHARED_UI | hits: 12 | first lines: 2, 4, 5, 6, 15, 18, 32, 33, 50, 54, 56, 57

### apps/web/src/pages/dev/components/ComponentShowcase.tsx
- LAYOUT | hits: 3 | first lines: 26, 29, 30

### apps/web/src/pages/dev/components/FeedbackExamples.tsx
- SHARED_UI | hits: 6 | first lines: 2, 3, 11, 12, 13, 17

### apps/web/src/pages/dev/components/FormExamples.tsx
- SHARED_UI | hits: 6 | first lines: 2, 10, 12, 13, 15, 19

### apps/web/src/pages/dev/components/UiExamples.tsx
- SHARED_UI | hits: 16 | first lines: 2, 11, 12, 13, 14, 15, 16, 18, 22, 23, 24, 25
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 18

### apps/web/src/pages/dev/design-system.css
- LAYOUT | hits: 7 | first lines: 5, 6, 7, 15, 18, 25, 104
- SHARED_UI | hits: 9 | first lines: 4, 55, 67, 68, 71, 76, 77, 78, 84
- DESIGN_SYSTEM | hits: 10 | first lines: 23, 43, 44, 70, 73, 82, 83, 88, 91, 102

### apps/web/src/pages/dev/DesignSystemPreview.tsx
- LAYOUT | hits: 5 | first lines: 9, 54, 60, 61, 156
- SHARED_UI | hits: 7 | first lines: 128, 129, 134, 135, 136, 139, 152
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 28

### apps/web/src/pages/dev/DevNavigation.tsx
- LAYOUT | hits: 1 | first lines: 4

### apps/web/src/pages/dev/layoutExamples.ts
- LAYOUT | hits: 2 | first lines: 2, 40
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 13

### apps/web/src/pages/dev/layout-showcase.css
- LAYOUT | hits: 1 | first lines: 4

### apps/web/src/pages/dev/LayoutShowcase.tsx
- LAYOUT | hits: 19 | first lines: 5, 6, 7, 8, 10, 11, 32, 34, 51, 53, 54, 55
- SHARED_UI | hits: 6 | first lines: 2, 3, 33, 46, 49, 81
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 58

### apps/web/src/pages/errors/ForbiddenPage.tsx
- SHARED_UI | hits: 2 | first lines: 1, 4

### apps/web/src/pages/groups/group-detail.css
- SHARED_UI | hits: 1 | first lines: 5
- DESIGN_SYSTEM | hits: 1 | first lines: 5

### apps/web/src/pages/groups/GroupDetailPage.tsx
- LAYOUT | hits: 5 | first lines: 11, 21, 91, 93, 98
- SHARED_UI | hits: 8 | first lines: 13, 42, 86, 88, 91, 92, 94, 101
- CONTROLLER_SERVICE | hits: 4 | first lines: 34, 37, 56, 60
- AUTH_RBAC | hits: 3 | first lines: 27, 118, 120

### apps/web/src/pages/groups/group-list.css
- LAYOUT | hits: 4 | first lines: 1, 36, 37, 38
- SHARED_UI | hits: 13 | first lines: 7, 8, 9, 10, 13, 14, 20, 21, 22, 37, 41, 42
- DESIGN_SYSTEM | hits: 13 | first lines: 4, 5, 9, 18, 19, 21, 32, 33, 34, 35, 37, 38

### apps/web/src/pages/groups/GroupListPage.tsx
- LAYOUT | hits: 1 | first lines: 21
- SHARED_UI | hits: 4 | first lines: 14, 15, 21, 22
- AUTH_RBAC | hits: 4 | first lines: 13, 19, 31, 32

### apps/web/src/pages/groups/group-responsive.css
- LAYOUT | hits: 8 | first lines: 1, 14, 15, 16, 20, 21, 44, 57
- SHARED_UI | hits: 22 | first lines: 3, 4, 8, 10, 11, 15, 19, 26, 27, 31, 32, 37
- DESIGN_SYSTEM | hits: 6 | first lines: 19, 22, 23, 40, 66, 68

### apps/web/src/pages/groups/group-workspace-v2.css
- LAYOUT | hits: 9 | first lines: 1, 2, 3, 4, 5, 12, 13, 20, 21
- SHARED_UI | hits: 2 | first lines: 21, 23
- DESIGN_SYSTEM | hits: 12 | first lines: 2, 6, 7, 11, 13, 14, 18, 19, 20, 24, 25, 26

### apps/web/src/pages/home/home-page.css
- LAYOUT | hits: 15 | first lines: 1, 12, 13, 21, 25, 97, 98, 99, 100, 101, 102, 103
- SHARED_UI | hits: 4 | first lines: 5, 6, 39, 105
- DESIGN_SYSTEM | hits: 43 | first lines: 2, 14, 15, 22, 26, 29, 31, 32, 34, 40, 43, 45
- AUTH_RBAC | hits: 1 | first lines: 40

### apps/web/src/pages/home/HomePage.tsx
- LAYOUT | hits: 5 | first lines: 91, 92, 99, 108, 139
- SHARED_UI | hits: 2 | first lines: 94, 103
- AUTH_RBAC | hits: 2 | first lines: 76, 101
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 44

### apps/web/src/pages/messages/MessengerPage.tsx
- LAYOUT | hits: 5 | first lines: 21, 58, 90, 92, 98
- SHARED_UI | hits: 11 | first lines: 20, 58, 59, 61, 62, 65, 67, 76, 91, 94, 98
- CONTROLLER_SERVICE | hits: 7 | first lines: 47, 49, 53, 74, 83, 84, 85
- AUTH_RBAC | hits: 3 | first lines: 108, 111, 112
- REALTIME | hits: 3 | first lines: 18, 120, 121
- MESSENGER_NOTIFICATION | hits: 46 | first lines: 1, 2, 3, 4, 5, 6, 7, 8, 13, 18, 19, 20
- PRODUCTION_FLAGS | hits: 1 | first lines: 121

### apps/web/src/pages/notifications/NotificationCenter.tsx
- AUTH_RBAC | hits: 3 | first lines: 20, 29, 30
- MESSENGER_NOTIFICATION | hits: 6 | first lines: 3, 10, 15, 18, 28, 36

### apps/web/src/pages/organizations/campaign-activity.css
- LAYOUT | hits: 5 | first lines: 16, 17, 18, 142, 167
- SHARED_UI | hits: 9 | first lines: 42, 54, 61, 122, 232, 251, 267, 276, 282
- DESIGN_SYSTEM | hits: 10 | first lines: 30, 50, 79, 91, 99, 154, 190, 194, 207, 217
- REALTIME | hits: 3 | first lines: 112, 122, 130

### apps/web/src/pages/organizations/CampaignActivityDrafts.tsx
- LAYOUT | hits: 8 | first lines: 209, 214, 290, 308, 350, 363, 383, 399
- SHARED_UI | hits: 30 | first lines: 218, 219, 226, 228, 229, 236, 240, 263, 294, 296, 306, 316
- CONTROLLER_SERVICE | hits: 3 | first lines: 83, 90, 131
- REALTIME | hits: 10 | first lines: 25, 70, 146, 164, 213, 261, 265, 267, 303, 370

### apps/web/src/pages/organizations/campaign-card-actions.css
- SHARED_UI | hits: 1 | first lines: 63
- DESIGN_SYSTEM | hits: 2 | first lines: 28, 72

### apps/web/src/pages/organizations/CampaignCardActions.tsx
- SHARED_UI | hits: 6 | first lines: 193, 195, 216, 222, 224, 232
- CONTROLLER_SERVICE | hits: 5 | first lines: 48, 54, 57, 63, 69
- REALTIME | hits: 8 | first lines: 6, 86, 92, 94, 131, 138, 139, 304
- PRODUCTION_FLAGS | hits: 5 | first lines: 90, 296, 298, 302, 303

### apps/web/src/pages/organizations/CampaignContentForm.tsx
- SHARED_UI | hits: 13 | first lines: 18, 70, 73, 221, 239, 259, 381, 383, 387, 393, 395, 399
- CONTROLLER_SERVICE | hits: 8 | first lines: 85, 134, 136, 168, 179, 185, 195, 199

### apps/web/src/pages/organizations/CampaignCoverImage.tsx
- CONTROLLER_SERVICE | hits: 6 | first lines: 45, 53, 71, 107, 130, 158
- AUTH_RBAC | hits: 1 | first lines: 118
- PRODUCTION_FLAGS | hits: 2 | first lines: 41, 176
- ERROR_HANDLING | hits: 1 | first lines: 182
- TESTS | hits: 1 | first lines: 101

### apps/web/src/pages/organizations/campaign-create-v2.css
- LAYOUT | hits: 11 | first lines: 8, 23, 29, 36, 287, 300, 305, 309, 367, 383, 387
- SHARED_UI | hits: 5 | first lines: 81, 83, 102, 104, 342
- DESIGN_SYSTEM | hits: 36 | first lines: 18, 24, 31, 59, 76, 93, 112, 118, 144, 155, 161, 189

### apps/web/src/pages/organizations/campaign-demo-donation.css
- LAYOUT | hits: 2 | first lines: 291, 542
- SHARED_UI | hits: 15 | first lines: 62, 72, 77, 94, 201, 207, 339, 348, 357, 362, 367, 496
- DESIGN_SYSTEM | hits: 31 | first lines: 19, 31, 68, 110, 115, 141, 181, 188, 197, 241, 262, 284

### apps/web/src/pages/organizations/CampaignDemoDonation.tsx
- LAYOUT | hits: 5 | first lines: 306, 310, 1583, 1596, 1684
- SHARED_UI | hits: 63 | first lines: 31, 312, 316, 332, 351, 353, 359, 434, 436, 438, 446, 448
- CONTROLLER_SERVICE | hits: 41 | first lines: 242, 274, 284, 292, 300, 500, 507, 517, 524, 530, 536, 542
- PRODUCTION_FLAGS | hits: 1 | first lines: 958
- TESTS | hits: 14 | first lines: 88, 90, 164, 176, 180, 195, 552, 1021, 1040, 1042, 1305, 1321

### apps/web/src/pages/organizations/CampaignDraftForm.tsx
- LAYOUT | hits: 5 | first lines: 269, 298, 302, 803, 843
- SHARED_UI | hits: 26 | first lines: 22, 91, 95, 180, 184, 219, 227, 290, 291, 296, 322, 323
- CONTROLLER_SERVICE | hits: 9 | first lines: 143, 205, 207, 220, 235, 238, 244, 254, 258

### apps/web/src/pages/organizations/campaign-evidence-test.css
- SHARED_UI | hits: 1 | first lines: 1

### apps/web/src/pages/organizations/campaign-gallery.css
- SHARED_UI | hits: 3 | first lines: 60, 72, 76
- DESIGN_SYSTEM | hits: 3 | first lines: 40, 51, 81

### apps/web/src/pages/organizations/CampaignGallery.tsx
- SHARED_UI | hits: 3 | first lines: 370, 374, 390
- CONTROLLER_SERVICE | hits: 11 | first lines: 107, 120, 142, 156, 161, 261, 277, 306, 316, 321, 326
- AUTH_RBAC | hits: 5 | first lines: 2, 9, 10, 13, 14
- REALTIME | hits: 1 | first lines: 9
- ERROR_HANDLING | hits: 1 | first lines: 179
- TESTS | hits: 1 | first lines: 137

### apps/web/src/pages/organizations/campaign-gallery-manager.css
- LAYOUT | hits: 1 | first lines: 8
- SHARED_UI | hits: 3 | first lines: 66, 79, 91
- DESIGN_SYSTEM | hits: 5 | first lines: 17, 37, 61, 74, 104

### apps/web/src/pages/organizations/CampaignGalleryManager.tsx
- LAYOUT | hits: 4 | first lines: 439, 453, 480, 488
- SHARED_UI | hits: 21 | first lines: 1, 240, 245, 366, 367, 372, 384, 385, 386, 399, 407, 425
- CONTROLLER_SERVICE | hits: 9 | first lines: 77, 87, 121, 135, 146, 167, 194, 219, 251
- REALTIME | hits: 3 | first lines: 69, 172, 382
- TESTS | hits: 1 | first lines: 160

### apps/web/src/pages/organizations/campaign-management.css
- LAYOUT | hits: 5 | first lines: 1, 17, 25, 32, 153
- SHARED_UI | hits: 9 | first lines: 1, 39, 48, 59, 100, 102, 120, 122, 142
- DESIGN_SYSTEM | hits: 9 | first lines: 1, 27, 34, 76, 96, 129, 138, 147, 154

### apps/web/src/pages/organizations/CampaignManagementCard.tsx
- LAYOUT | hits: 1 | first lines: 549
- SHARED_UI | hits: 17 | first lines: 366, 367, 368, 375, 382, 514, 515, 521, 570, 571, 572, 579
- CONTROLLER_SERVICE | hits: 3 | first lines: 142, 177, 222
- REALTIME | hits: 26 | first lines: 111, 132, 156, 164, 175, 197, 206, 209, 214, 243, 269, 285
- PRODUCTION_FLAGS | hits: 1 | first lines: 113
- ERROR_HANDLING | hits: 3 | first lines: 10, 190, 254
- TESTS | hits: 1 | first lines: 63

### apps/web/src/pages/organizations/CampaignManagementPage.tsx
- LAYOUT | hits: 6 | first lines: 126, 140, 531, 532, 618, 622
- SHARED_UI | hits: 45 | first lines: 1, 48, 49, 108, 109, 110, 115, 124, 160, 163, 164, 170
- CONTROLLER_SERVICE | hits: 1 | first lines: 44
- AUTH_RBAC | hits: 5 | first lines: 621, 622, 627, 629, 633
- PRODUCTION_FLAGS | hits: 4 | first lines: 71, 84, 401, 570

### apps/web/src/pages/organizations/campaign-management-v2.css
- LAYOUT | hits: 1 | first lines: 119
- SHARED_UI | hits: 3 | first lines: 132, 143, 171
- DESIGN_SYSTEM | hits: 10 | first lines: 36, 57, 63, 85, 95, 109, 115, 139, 163, 175

### apps/web/src/pages/organizations/campaign-media-display.css
- SHARED_UI | hits: 3 | first lines: 34, 46, 103
- DESIGN_SYSTEM | hits: 3 | first lines: 93, 99, 102

### apps/web/src/pages/organizations/campaign-media-editor.css
- LAYOUT | hits: 3 | first lines: 12, 21, 26
- SHARED_UI | hits: 2 | first lines: 118, 132
- DESIGN_SYSTEM | hits: 8 | first lines: 23, 28, 71, 76, 81, 109, 151, 155

### apps/web/src/pages/organizations/CampaignMediaEditor.tsx
- LAYOUT | hits: 2 | first lines: 547, 573
- SHARED_UI | hits: 19 | first lines: 497, 523, 525, 535, 557, 559, 561, 571, 589, 591, 593, 599
- CONTROLLER_SERVICE | hits: 18 | first lines: 181, 191, 207, 215, 233, 239, 245, 255, 267, 307, 309, 331
- TESTS | hits: 1 | first lines: 123

### apps/web/src/pages/organizations/campaign-progress.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/organizations/CampaignProgressPage.tsx
- LAYOUT | hits: 3 | first lines: 25, 27, 28
- SHARED_UI | hits: 7 | first lines: 17, 18, 19, 22, 25, 26, 27
- CONTROLLER_SERVICE | hits: 1 | first lines: 15
- AUTH_RBAC | hits: 1 | first lines: 28

### apps/web/src/pages/organizations/campaign-public-view.css
- SHARED_UI | hits: 9 | first lines: 21, 31, 41, 55, 63, 259, 265, 274, 352
- DESIGN_SYSTEM | hits: 18 | first lines: 13, 18, 119, 167, 172, 185, 195, 201, 231, 271, 284, 319

### apps/web/src/pages/organizations/CampaignPublicView.tsx
- LAYOUT | hits: 4 | first lines: 238, 240, 395, 407
- SHARED_UI | hits: 19 | first lines: 248, 256, 268, 270, 276, 292, 293, 296, 305, 308, 383, 389
- CONTROLLER_SERVICE | hits: 5 | first lines: 192, 203, 211, 220, 225
- REALTIME | hits: 2 | first lines: 5, 479
- PRODUCTION_FLAGS | hits: 1 | first lines: 349
- TESTS | hits: 1 | first lines: 56

### apps/web/src/pages/organizations/CampaignPublishedActivity.tsx
- LAYOUT | hits: 4 | first lines: 144, 158, 189, 216
- SHARED_UI | hits: 3 | first lines: 148, 149, 156
- CONTROLLER_SERVICE | hits: 6 | first lines: 62, 78, 104, 110, 116, 122
- REALTIME | hits: 1 | first lines: 244
- PRODUCTION_FLAGS | hits: 1 | first lines: 254
- TESTS | hits: 1 | first lines: 94

### apps/web/src/pages/organizations/campaign-registration.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/organizations/CampaignRegistrationPage.tsx
- LAYOUT | hits: 2 | first lines: 62, 63
- SHARED_UI | hits: 13 | first lines: 24, 25, 26, 44, 47, 48, 51, 53, 54, 57, 59, 60
- CONTROLLER_SERVICE | hits: 1 | first lines: 20
- AUTH_RBAC | hits: 1 | first lines: 63

### apps/web/src/pages/organizations/CampaignScheduleField.tsx
- SHARED_UI | hits: 6 | first lines: 11, 101, 122, 138, 140, 156

### apps/web/src/pages/organizations/campaign-test-preview.css
- SHARED_UI | hits: 2 | first lines: 148, 154
- DESIGN_SYSTEM | hits: 9 | first lines: 24, 50, 58, 75, 80, 86, 113, 120, 153

### apps/web/src/pages/organizations/CampaignTestPreview.tsx
- SHARED_UI | hits: 8 | first lines: 69, 70, 71, 77, 199, 200, 201, 210
- PRODUCTION_FLAGS | hits: 1 | first lines: 20
- TESTS | hits: 1 | first lines: 37

### apps/web/src/pages/organizations/CampaignVerificationSubmit.tsx
- SHARED_UI | hits: 16 | first lines: 122, 123, 124, 129, 161, 162, 163, 168, 172, 173, 174, 180
- CONTROLLER_SERVICE | hits: 8 | first lines: 38, 57, 59, 71, 74, 80, 90, 94

### apps/web/src/pages/organizations/CampaignVolunteerDemo.tsx
- SHARED_UI | hits: 9 | first lines: 25, 26, 170, 284, 285, 292, 346, 347, 365
- CONTROLLER_SERVICE | hits: 14 | first lines: 79, 115, 122, 127, 133, 140, 146, 194, 196, 206, 217, 234
- PRODUCTION_FLAGS | hits: 1 | first lines: 404

### apps/web/src/pages/organizations/CampaignVolunteerManagement.tsx
- LAYOUT | hits: 4 | first lines: 220, 233, 376, 398
- SHARED_UI | hits: 12 | first lines: 224, 225, 231, 294, 296, 307, 378, 379, 385, 389, 390, 396
- CONTROLLER_SERVICE | hits: 6 | first lines: 107, 123, 126, 175, 185, 191
- TESTS | hits: 1 | first lines: 29

### apps/web/src/pages/organizations/CampaignVolunteerParticipants.tsx
- LAYOUT | hits: 4 | first lines: 141, 158, 211, 236
- SHARED_UI | hits: 9 | first lines: 150, 151, 156, 218, 219, 224, 228, 229, 234
- CONTROLLER_SERVICE | hits: 5 | first lines: 105, 115, 118, 124, 130
- PRODUCTION_FLAGS | hits: 1 | first lines: 259
- TESTS | hits: 1 | first lines: 74

### apps/web/src/pages/organizations/FollowedOrganizations.tsx
- LAYOUT | hits: 2 | first lines: 235, 245
- SHARED_UI | hits: 16 | first lines: 265, 275, 280, 299, 300, 306, 372, 373, 382, 394, 397, 398
- CONTROLLER_SERVICE | hits: 14 | first lines: 103, 109, 126, 131, 137, 143, 149, 166, 168, 180, 193, 207

### apps/web/src/pages/organizations/ManagementAction.tsx
- SHARED_UI | hits: 4 | first lines: 23, 33, 34, 35
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 12

### apps/web/src/pages/organizations/management-actions.css
- SHARED_UI | hits: 1 | first lines: 2
- DESIGN_SYSTEM | hits: 1 | first lines: 2

### apps/web/src/pages/organizations/organization-action-menu.css
- LAYOUT | hits: 2 | first lines: 286, 352
- SHARED_UI | hits: 27 | first lines: 12, 44, 60, 62, 92, 97, 103, 110, 134, 157, 208, 209
- DESIGN_SYSTEM | hits: 10 | first lines: 76, 140, 144, 182, 183, 231, 243, 373, 397, 425

### apps/web/src/pages/organizations/OrganizationActionMenu.tsx
- SHARED_UI | hits: 13 | first lines: 168, 170, 240, 246, 251, 252, 268, 272, 273, 291, 313, 314
- CONTROLLER_SERVICE | hits: 5 | first lines: 46, 53, 56, 67, 73

### apps/web/src/pages/organizations/organization-branding.css
- SHARED_UI | hits: 2 | first lines: 90, 102
- DESIGN_SYSTEM | hits: 4 | first lines: 18, 28, 57, 106

### apps/web/src/pages/organizations/OrganizationBranding.tsx
- SHARED_UI | hits: 7 | first lines: 188, 200, 202, 205, 211, 212, 215
- CONTROLLER_SERVICE | hits: 16 | first lines: 56, 63, 69, 74, 77, 81, 86, 98, 99, 110, 114, 121
- REALTIME | hits: 5 | first lines: 40, 47, 49, 154, 218
- PRODUCTION_FLAGS | hits: 1 | first lines: 49
- TESTS | hits: 1 | first lines: 29

### apps/web/src/pages/organizations/organization-card-actions.css
- SHARED_UI | hits: 1 | first lines: 62
- DESIGN_SYSTEM | hits: 2 | first lines: 26, 67

### apps/web/src/pages/organizations/OrganizationCardActions.tsx
- SHARED_UI | hits: 6 | first lines: 107, 109, 121, 125, 127, 135

### apps/web/src/pages/organizations/organization-center.css
- LAYOUT | hits: 1 | first lines: 1
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/organizations/OrganizationCenterPage.tsx
- LAYOUT | hits: 4 | first lines: 606, 643, 668, 720
- SHARED_UI | hits: 34 | first lines: 38, 60, 61, 62, 63, 64, 209, 269, 270, 271, 278, 280
- CONTROLLER_SERVICE | hits: 9 | first lines: 34, 91, 113, 115, 136, 156, 164, 174, 178
- AUTH_RBAC | hits: 2 | first lines: 642, 643
- PRODUCTION_FLAGS | hits: 6 | first lines: 310, 323, 324, 326, 327, 438
- ERROR_HANDLING | hits: 2 | first lines: 2, 166

### apps/web/src/pages/organizations/organization-dashboard.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/organizations/OrganizationDashboardPage.tsx
- LAYOUT | hits: 3 | first lines: 61, 74, 76
- SHARED_UI | hits: 9 | first lines: 22, 43, 44, 51, 52, 61, 68, 73, 74
- CONTROLLER_SERVICE | hits: 1 | first lines: 18
- AUTH_RBAC | hits: 1 | first lines: 76

### apps/web/src/pages/organizations/organization-draft.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 7 | first lines: 1, 27, 48, 60, 65, 91, 94

### apps/web/src/pages/organizations/OrganizationDraftForm.tsx
- SHARED_UI | hits: 23 | first lines: 169, 187, 193, 424, 428, 450, 451, 452, 457, 475, 479, 501
- CONTROLLER_SERVICE | hits: 7 | first lines: 72, 73, 97, 107, 110, 119, 174
- TESTS | hits: 1 | first lines: 51

### apps/web/src/pages/organizations/OrganizationEvidenceForm.tsx
- LAYOUT | hits: 2 | first lines: 191, 220
- SHARED_UI | hits: 23 | first lines: 239, 241, 320, 351, 391, 474, 532, 533, 534, 541, 543, 545
- CONTROLLER_SERVICE | hits: 10 | first lines: 69, 104, 581, 599, 601, 614, 617, 625, 631, 634
- PRODUCTION_FLAGS | hits: 2 | first lines: 748, 749

### apps/web/src/pages/organizations/OrganizationFollow.tsx
- SHARED_UI | hits: 9 | first lines: 121, 126, 129, 130, 134, 137, 138, 140, 149
- CONTROLLER_SERVICE | hits: 13 | first lines: 50, 54, 61, 65, 69, 74, 82, 83, 94, 99, 103, 108

### apps/web/src/pages/organizations/organization-management-center.css
- LAYOUT | hits: 1 | first lines: 29
- SHARED_UI | hits: 7 | first lines: 128, 135, 148, 153, 204, 225, 229
- DESIGN_SYSTEM | hits: 14 | first lines: 16, 77, 87, 118, 125, 141, 172, 178, 209, 216, 222, 231

### apps/web/src/pages/organizations/OrganizationManagementCenter.tsx
- LAYOUT | hits: 9 | first lines: 162, 167, 193, 198, 208, 243, 262, 518, 631
- SHARED_UI | hits: 21 | first lines: 125, 317, 318, 319, 324, 540, 541, 542, 547, 559, 560, 561
- CONTROLLER_SERVICE | hits: 10 | first lines: 89, 92, 95, 104, 115, 239, 250, 259, 273, 281
- TESTS | hits: 1 | first lines: 185

### apps/web/src/pages/organizations/organization-membership.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/organizations/OrganizationMembershipPage.tsx
- LAYOUT | hits: 4 | first lines: 391, 410, 623, 624
- SHARED_UI | hits: 26 | first lines: 25, 27, 212, 214, 228, 246, 247, 254, 285, 286, 292, 298
- CONTROLLER_SERVICE | hits: 9 | first lines: 24, 80, 140, 142, 166, 170, 178, 186, 190
- AUTH_RBAC | hits: 2 | first lines: 624, 626

### apps/web/src/pages/organizations/organization-members-v2.css
- SHARED_UI | hits: 9 | first lines: 29, 37, 51, 57, 144, 176, 187, 191, 233
- DESIGN_SYSTEM | hits: 14 | first lines: 20, 26, 47, 58, 90, 101, 107, 128, 183, 205, 218, 223

### apps/web/src/pages/organizations/OrganizationOwnerTools.tsx
- SHARED_UI | hits: 14 | first lines: 122, 123, 129, 137, 139, 144, 146, 151, 153, 158, 170, 192
- CONTROLLER_SERVICE | hits: 13 | first lines: 54, 59, 62, 66, 72, 75, 84, 85, 98, 103, 107, 111

### apps/web/src/pages/organizations/organization-public-v2.css
- LAYOUT | hits: 6 | first lines: 152, 156, 229, 1284, 1387, 1412
- SHARED_UI | hits: 44 | first lines: 48, 57, 67, 75, 308, 309, 330, 331, 374, 376, 385, 593
- DESIGN_SYSTEM | hits: 104 | first lines: 2, 3, 4, 18, 22, 25, 27, 44, 129, 142, 154, 161

### apps/web/src/pages/organizations/OrganizationQuickCreate.tsx
- SHARED_UI | hits: 8 | first lines: 153, 154, 155, 165, 237, 238, 239, 244
- CONTROLLER_SERVICE | hits: 13 | first lines: 58, 61, 64, 70, 76, 84, 93, 97, 101, 106, 126, 132

### apps/web/src/pages/organizations/OrganizationRemoval.tsx
- CONTROLLER_SERVICE | hits: 5 | first lines: 35, 45, 50, 60, 68

### apps/web/src/pages/organizations/organization-resources.css
- SHARED_UI | hits: 1 | first lines: 1
- DESIGN_SYSTEM | hits: 1 | first lines: 1

### apps/web/src/pages/organizations/OrganizationResourcesPage.tsx
- LAYOUT | hits: 2 | first lines: 25, 26
- SHARED_UI | hits: 6 | first lines: 17, 18, 19, 22, 24, 25
- CONTROLLER_SERVICE | hits: 1 | first lines: 15
- AUTH_RBAC | hits: 1 | first lines: 26
- TESTS | hits: 1 | first lines: 22

### apps/web/src/pages/organizations/OrganizationVerificationForm.tsx
- SHARED_UI | hits: 1 | first lines: 17
- CONTROLLER_SERVICE | hits: 2 | first lines: 8, 12

### apps/web/src/pages/organizations/organization-verification-submit.css
- SHARED_UI | hits: 2 | first lines: 4, 6
- DESIGN_SYSTEM | hits: 1 | first lines: 6

### apps/web/src/pages/organizations/PublicOrganizationPage.tsx
- LAYOUT | hits: 5 | first lines: 596, 631, 1019, 1209, 1293
- SHARED_UI | hits: 55 | first lines: 316, 317, 321, 322, 326, 334, 343, 344, 350, 354, 620, 621
- CONTROLLER_SERVICE | hits: 29 | first lines: 133, 151, 175, 191, 212, 219, 222, 279, 286, 294, 303, 308
- AUTH_RBAC | hits: 9 | first lines: 853, 857, 861, 878, 884, 1382, 1383, 1391, 1392
- PRODUCTION_FLAGS | hits: 5 | first lines: 1028, 1045, 1060, 1092, 1213
- ERROR_HANDLING | hits: 1 | first lines: 233
- TESTS | hits: 1 | first lines: 208

### apps/web/src/pages/RoutePlaceholder.tsx
- LAYOUT | hits: 9 | first lines: 1, 2, 3, 4, 20, 22, 42, 43, 44
- NAVIGATION | hits: 4 | first lines: 26, 27, 32, 33
- SHARED_UI | hits: 6 | first lines: 13, 26, 27, 28, 32, 33
- AUTH_RBAC | hits: 6 | first lines: 14, 23, 27, 36, 37, 39

### apps/web/src/pages/settings/AccountSettingsPage.tsx
- AUTH_RBAC | hits: 3 | first lines: 6, 9, 14

### apps/web/src/pages/settings/SessionManagementPage.tsx
- LAYOUT | hits: 2 | first lines: 88, 89
- SHARED_UI | hits: 9 | first lines: 4, 10, 93, 94, 98, 105, 113, 114, 118
- CONTROLLER_SERVICE | hits: 7 | first lines: 38, 44, 46, 47, 52, 55, 57
- AUTH_RBAC | hits: 33 | first lines: 2, 9, 15, 16, 17, 18, 21, 23, 24, 25, 28, 37

### apps/web/src/routes/access-policy.ts
- LAYOUT | hits: 2 | first lines: 36, 46
- AUTH_RBAC | hits: 16 | first lines: 10, 13, 15, 28, 30, 31, 32, 33, 34, 39, 40, 41
- MESSENGER_NOTIFICATION | hits: 1 | first lines: 41
- PRODUCTION_FLAGS | hits: 2 | first lines: 30, 31

### apps/web/src/routes/admin-navigation.ts
- LAYOUT | hits: 1 | first lines: 61

### apps/web/src/routes/AppRouter.tsx
- ROUTER | hits: 40 | first lines: 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30
- LAYOUT | hits: 10 | first lines: 6, 15, 59, 82, 83, 84, 85, 86, 87, 105
- NAVIGATION | hits: 1 | first lines: 65
- AUTH_RBAC | hits: 5 | first lines: 10, 62, 80, 123, 134
- MESSENGER_NOTIFICATION | hits: 4 | first lines: 19, 26, 89, 112
- PRODUCTION_FLAGS | hits: 5 | first lines: 56, 72, 91, 92, 120
- ERROR_HANDLING | hits: 3 | first lines: 9, 135, 137

### apps/web/src/routes/auth-state.ts
- VALIDATOR | hits: 1 | first lines: 1
- AUTH_RBAC | hits: 5 | first lines: 6, 8, 12, 16, 17

### apps/web/src/routes/match-route.ts
- TESTS | hits: 1 | first lines: 8

### apps/web/src/routes/navigation.ts
- LAYOUT | hits: 2 | first lines: 1, 20
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 14, 21
- PRODUCTION_FLAGS | hits: 2 | first lines: 17, 18

### apps/web/src/routes/paths.ts
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 29, 30
- TESTS | hits: 1 | first lines: 81

### apps/web/src/routes/ProtectedRoute.tsx
- NAVIGATION | hits: 1 | first lines: 12
- SHARED_UI | hits: 2 | first lines: 2, 24
- AUTH_RBAC | hits: 1 | first lines: 18

### apps/web/src/routes/return-target.ts
- LAYOUT | hits: 1 | first lines: 9

### apps/web/src/routes/route-config.ts
- LAYOUT | hits: 74 | first lines: 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15
- MESSENGER_NOTIFICATION | hits: 2 | first lines: 32, 33

### apps/web/src/routes/RouteErrorBoundary.tsx
- SHARED_UI | hits: 2 | first lines: 2, 18
- ERROR_HANDLING | hits: 4 | first lines: 4, 8, 11, 14
- TESTS | hits: 1 | first lines: 14

### apps/web/src/routes/use-location.ts
- NAVIGATION | hits: 3 | first lines: 9, 16, 26
- SHARED_UI | hits: 1 | first lines: 20
- REALTIME | hits: 2 | first lines: 4, 17
- TESTS | hits: 1 | first lines: 24

### apps/web/src/services/api-error.ts
- LAYOUT | hits: 2 | first lines: 78, 185
- ERROR_HANDLING | hits: 5 | first lines: 3, 14, 28, 152, 157
- TESTS | hits: 2 | first lines: 84, 207

### apps/web/src/services/auth.api.ts
- LAYOUT | hits: 16 | first lines: 48, 50, 77, 80, 82, 83, 85, 91, 98, 99, 100, 121
- SHARED_UI | hits: 19 | first lines: 249, 256, 257, 258, 270, 277, 289, 296, 308, 311, 312, 314
- API_CLIENT | hits: 2 | first lines: 46, 171
- VALIDATOR | hits: 1 | first lines: 40
- AUTH_RBAC | hits: 43 | first lines: 17, 18, 19, 37, 38, 48, 50, 66, 99, 100, 104, 105
- TESTS | hits: 2 | first lines: 110, 479

### apps/web/src/services/auth-response.validator.ts
- AUTH_RBAC | hits: 19 | first lines: 3, 4, 5, 44, 56, 75, 76, 77, 78, 82, 90, 94
- TESTS | hits: 3 | first lines: 26, 31, 46

### apps/web/src/services/password-reset-otp.api.ts
- LAYOUT | hits: 2 | first lines: 8, 14
- API_CLIENT | hits: 1 | first lines: 7
- TESTS | hits: 2 | first lines: 22, 27

### apps/web/src/shared/site-dialog.css
- LAYOUT | hits: 3 | first lines: 64, 71, 98
- SHARED_UI | hits: 14 | first lines: 1, 3, 18, 22, 31, 43, 48, 54, 64, 71, 82, 88
- DESIGN_SYSTEM | hits: 5 | first lines: 28, 39, 50, 57, 77

### apps/web/src/shared/site-dialog.ts
- LAYOUT | hits: 5 | first lines: 61, 62, 115, 118, 121
- SHARED_UI | hits: 27 | first lines: 1, 15, 25, 27, 28, 31, 34, 48, 51, 55, 57, 62

### apps/web/src/styles/fonts.css
- DESIGN_SYSTEM | hits: 5 | first lines: 2, 10, 18, 26, 34

### apps/web/src/styles/index.css
- DESIGN_SYSTEM | hits: 4 | first lines: 1, 8, 41, 58

### apps/web/src/styles/shared-components.css
- SHARED_UI | hits: 27 | first lines: 2, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17

### apps/web/src/styles/tokens.css
- LAYOUT | hits: 1 | first lines: 108
- SHARED_UI | hits: 2 | first lines: 54, 110
- DESIGN_SYSTEM | hits: 126 | first lines: 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13

### apps/web/tests/auth-form.test.mts
- SHARED_UI | hits: 1 | first lines: 10
- VALIDATOR | hits: 5 | first lines: 3, 6, 7, 11, 12
- TESTS | hits: 2 | first lines: 5, 10

### apps/web/tests/campaign-draft-window.test.mts
- TESTS | hits: 1 | first lines: 8

### apps/web/tests/nova-history.test.mts
- TESTS | hits: 2 | first lines: 5, 23

### apps/web/tests/organization-draft-description.test.mts
- TESTS | hits: 2 | first lines: 14, 33

### apps/web/tests/profile-crop.test.mts
- TESTS | hits: 12 | first lines: 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16

### apps/web/tests/return-target.test.mts
- TESTS | hits: 2 | first lines: 5, 11

### apps/web/tests/socket-recovery.test.mts
- REALTIME | hits: 8 | first lines: 5, 6, 9, 11, 13, 23, 35, 39
- TESTS | hits: 1 | first lines: 9

### apps/web/vite.config.ts
- DESIGN_SYSTEM | hits: 2 | first lines: 2, 16
- REALTIME | hits: 1 | first lines: 22

### manifest.json
- LAYOUT | hits: 2 | first lines: 8, 23

### package.json
- VALIDATOR | hits: 1 | first lines: 29
- REALTIME | hits: 1 | first lines: 22

### packages/api-contracts/index.d.ts
- SHARED_UI | hits: 5 | first lines: 63, 372, 377, 382, 386
- API_CLIENT | hits: 1 | first lines: 189
- CONTROLLER_SERVICE | hits: 2 | first lines: 2, 19
- VALIDATOR | hits: 2 | first lines: 56, 58
- AUTH_RBAC | hits: 13 | first lines: 9, 29, 30, 32, 37, 42, 43, 44, 45, 46, 218, 264
- ERROR_HANDLING | hits: 2 | first lines: 3, 4

### packages/api-contracts/profile-details.d.ts
- AUTH_RBAC | hits: 1 | first lines: 1

### vercel.json
- REALTIME | hits: 2 | first lines: 14, 15
- DEPLOYMENT_STORAGE_EMAIL | hits: 3 | first lines: 3, 11, 15


## Scan warnings

## Review limitations
- Keyword evidence is not a semantic code review.
- Dynamic routes may not appear as literal paths.
- Comments may produce classification matches.
- Ignored, sensitive and oversized files are excluded.
- Existing errors and runtime behavior require validation.
- Reuse and ownership decisions require exact source review.
- Build: NOT RUN
- Typecheck: NOT RUN
- Runtime tests: NOT RUN
- Phase acceptance: NOT ACCEPTED
