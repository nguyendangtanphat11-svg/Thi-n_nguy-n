# COMMUNITY CONNECT V2.0 - SOURCE AUDIT

Generated: 2026-12-11 23:26:30
Project: D:\Du An\thien nguyen

## 1. Runtime
Node: v24.16.0
NPM: 11.13.0

## 2. Git
main
484cef9 fix
ab8da74 fix(forms): complete group and aid submissions and align validation
104258c fix(production): enable public locations and align Nova availability
86cecb4 test(acceptance): verify session rotation, feed ownership and campaign visibility
e81b11f docs(production): record acceptance evidence and remaining access blockers
 M apps/web/src/features/organizations/organization-branding-capability.ts

## 3. Layout / Router / Navigation
apps/backend/src/middlewares/security-headers.ts
apps/backend/src/modules/admin-dashboard/admin-dashboard.routes.ts
apps/backend/src/modules/administration/administration-analytics.routes.ts
apps/backend/src/modules/administration/administration-operations.routes.ts
apps/backend/src/modules/administration/administration-verification.routes.ts
apps/backend/src/modules/admin-users/admin-role-revocation.routes.ts
apps/backend/src/modules/admin-users/admin-users.routes.ts
apps/backend/src/modules/auth/auth.routes.ts
apps/backend/src/modules/auth/mfa/mfa.routes.ts
apps/backend/src/modules/campaigns/campaign.routes.ts
apps/backend/src/modules/campaigns/campaign-progress.routes.ts
apps/backend/src/modules/campaigns/campaign-registration.routes.ts
apps/backend/src/modules/campaigns/organization-resource.routes.ts
apps/backend/src/modules/comments/comment.routes.ts
apps/backend/src/modules/community/community-router.ts
apps/backend/src/modules/community/community-social.routes.ts
apps/backend/src/modules/conversations/conversation.routes.ts
apps/backend/src/modules/friends/friendship.routes.ts
apps/backend/src/modules/groups/group.routes.ts
apps/backend/src/modules/groups/group-comment-moderation.routes.ts
apps/backend/src/modules/groups/group-discovery.routes.ts
apps/backend/src/modules/groups/group-media.routes.ts
apps/backend/src/modules/groups/group-membership.routes.ts
apps/backend/src/modules/groups/group-moderation-approval.routes.ts
apps/backend/src/modules/groups/group-moderation-decision.routes.ts
apps/backend/src/modules/groups/group-moderation-history.routes.ts
apps/backend/src/modules/groups/group-moderation-preview.routes.ts
apps/backend/src/modules/groups/group-moderation-queue.routes.ts
apps/backend/src/modules/groups/group-post.routes.ts
apps/backend/src/modules/groups/group-post-media.routes.ts
apps/backend/src/modules/groups/group-post-social.routes.ts
apps/backend/src/modules/groups/group-role.routes.ts
apps/backend/src/modules/handovers/routes.ts
apps/backend/src/modules/locations/location-moderation.routes.ts
apps/backend/src/modules/locations/location-publication.routes.ts
apps/backend/src/modules/locations/location-report.routes.ts
apps/backend/src/modules/locations/location-suggestion.routes.ts
apps/backend/src/modules/locations/location-verification.routes.ts
apps/backend/src/modules/media/media-upload.routes.ts
apps/backend/src/modules/messages/message.routes.ts
apps/backend/src/modules/messenger/messenger.routes.ts
apps/backend/src/modules/messenger/messenger-media.routes.ts
apps/backend/src/modules/moderation/moderation.routes.ts
apps/backend/src/modules/mutual-aid/aid-social-interactions.routes.ts
apps/backend/src/modules/mutual-aid/attachments.routes.ts
apps/backend/src/modules/notifications/notification.routes.ts
apps/backend/src/modules/nova/nova-chat.routes.ts
apps/backend/src/modules/nova/nova-history.routes.ts
apps/backend/src/modules/nova/nova-runtime.routes.ts
apps/backend/src/modules/nova/providers/provider.router.ts
apps/backend/src/modules/organizations/coordination.routes.ts
apps/backend/src/modules/organizations/membership.routes.ts
apps/backend/src/modules/organizations/organization.routes.ts
apps/backend/src/modules/organizations/public-directory.routes.ts
apps/backend/src/modules/permissions/permissions.routes.ts
apps/backend/src/modules/posts/post.routes.ts
apps/backend/src/modules/posts/post-category.routes.ts
apps/backend/src/modules/profiles/profile-details.routes.ts
apps/backend/src/modules/realtime/messaging-runtime.routes.ts
apps/backend/src/modules/resources/routes.ts
apps/backend/src/modules/roles/roles.routes.ts
apps/backend/src/modules/search/community-search.routes.ts
apps/backend/src/modules/support/routes.ts
apps/backend/src/modules/users/user-profile.routes.ts
apps/backend/src/modules/volunteers/routes.ts
apps/backend/src/routes/api-v1.routes.ts
apps/backend/src/routes/health.routes.ts
apps/backend/src/routes/mutual-aid-directory.routes.ts
apps/backend/src/routes/mutual-aid-report.routes.ts
apps/web/src/components/navigation/index.ts
apps/web/src/components/navigation/Links.tsx
apps/web/src/components/navigation/Pagination.tsx
apps/web/src/components/navigation/Tabs.tsx
apps/web/src/features/community/CommunityRightSidebar.tsx
apps/web/src/features/community/HeaderSearch.tsx
apps/web/src/features/friends/friends-navigation.ts
apps/web/src/features/groups/GroupDetailNavigation.tsx
apps/web/src/features/groups/GroupHeader.tsx
apps/web/src/features/organizations/organization-navigation.ts
apps/web/src/features/organizations/OrganizationNavigation.tsx
apps/web/src/features/organizations/OrganizationRoutePages.tsx
apps/web/src/layouts/AdminCenterLayout.tsx
apps/web/src/layouts/AdminLayout.tsx
apps/web/src/layouts/AuthLayout.tsx
apps/web/src/layouts/CommunityLayout.tsx
apps/web/src/layouts/OrganizationLayout.tsx
apps/web/src/layouts/WorkspaceShell.tsx
apps/web/src/pages/admin/AdminManagementRoute.tsx
apps/web/src/pages/dev/DevNavigation.tsx
apps/web/src/pages/dev/layoutExamples.ts
apps/web/src/pages/dev/LayoutShowcase.tsx
apps/web/src/pages/RoutePlaceholder.tsx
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

## 4. Frontend Pages and Features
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
apps/web/src/pages/admin/CommunityModerationWorkspace.tsx
apps/web/src/pages/admin/OwnAudit.tsx
apps/web/src/pages/auth/AdminMfaPage.tsx
apps/web/src/pages/auth/forgot-password-otp.css
apps/web/src/pages/auth/ForgotPasswordPage.tsx
apps/web/src/pages/auth/LoginPage.tsx
apps/web/src/pages/auth/RegisterPage.tsx
apps/web/src/pages/auth/ResetPasswordPage.tsx
apps/web/src/pages/auth/VerifyEmailPage.tsx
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
apps/web/src/pages/errors/ForbiddenPage.tsx
apps/web/src/pages/errors/NotFoundPage.tsx
apps/web/src/pages/groups/group-detail.css
apps/web/src/pages/groups/GroupDetailPage.tsx
apps/web/src/pages/groups/group-list.css
apps/web/src/pages/groups/GroupListPage.tsx
apps/web/src/pages/groups/group-responsive.css
apps/web/src/pages/groups/group-workspace-v2.css
apps/web/src/pages/home/home-page.css
apps/web/src/pages/home/HomePage.tsx
apps/web/src/pages/messages/MessengerPage.tsx
apps/web/src/pages/notifications/NotificationCenter.tsx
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
apps/web/src/pages/RoutePlaceholder.tsx
apps/web/src/pages/settings/AccountSettingsPage.tsx
apps/web/src/pages/settings/SessionManagementPage.tsx

## 5. Backend Modules
apps/backend/src/integrations/email/email.service.ts
apps/backend/src/middlewares/authentication.middleware.ts
apps/backend/src/middlewares/authorization.middleware.ts
apps/backend/src/middlewares/community-error-handler.ts
apps/backend/src/middlewares/community-http.middleware.ts
apps/backend/src/middlewares/community-rate-limit.middleware.ts
apps/backend/src/middlewares/error-handler.ts
apps/backend/src/middlewares/not-found.ts
apps/backend/src/middlewares/rate-limit.middleware.ts
apps/backend/src/middlewares/security-headers.ts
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
apps/backend/src/modules/appeals/appeal-fixture.service.ts
apps/backend/src/modules/audit/own-moderation-audit.service.ts
apps/backend/src/modules/audit/rbac-audit.service.ts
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
apps/backend/src/modules/handovers/repository.ts
apps/backend/src/modules/handovers/routes.ts
apps/backend/src/modules/handovers/service.ts
apps/backend/src/modules/handovers/validator.ts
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
apps/backend/src/modules/resources/controller.ts
apps/backend/src/modules/resources/dto.ts
apps/backend/src/modules/resources/image.service.ts
apps/backend/src/modules/resources/policy.ts
apps/backend/src/modules/resources/repository.ts
apps/backend/src/modules/resources/routes.ts
apps/backend/src/modules/resources/service.ts
apps/backend/src/modules/resources/validator.ts
apps/backend/src/modules/roles/roles.controller.ts
apps/backend/src/modules/roles/roles.dto.ts
apps/backend/src/modules/roles/roles.repository.ts
apps/backend/src/modules/roles/roles.routes.ts
apps/backend/src/modules/roles/roles.service.ts
apps/backend/src/modules/roles/roles.types.ts
apps/backend/src/modules/roles/roles.validator.ts
apps/backend/src/modules/search/community-search.routes.ts
apps/backend/src/modules/search/community-search.service.ts
apps/backend/src/modules/support/controller.ts
apps/backend/src/modules/support/direct-publish.policy.ts
apps/backend/src/modules/support/dto.ts
apps/backend/src/modules/support/image.service.ts
apps/backend/src/modules/support/policy.ts
apps/backend/src/modules/support/repository.ts
apps/backend/src/modules/support/routes.ts
apps/backend/src/modules/support/service.ts
apps/backend/src/modules/support/validator.ts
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
apps/backend/src/modules/volunteers/production.config.ts
apps/backend/src/modules/volunteers/routes.ts
apps/backend/src/modules/volunteers/service.ts
apps/backend/src/modules/volunteers/validator.ts
apps/backend/src/routes/api-v1.routes.ts
apps/backend/src/routes/health.routes.ts
apps/backend/src/routes/mutual-aid-directory.routes.ts
apps/backend/src/routes/mutual-aid-report.routes.ts
apps/backend/src/scripts/login-repository-check.ts
apps/backend/src/scripts/login-service-check.ts
apps/backend/src/services/security-audit.service.ts
apps/web/src/routes/access-policy.ts
apps/web/src/routes/admin-navigation.ts
apps/web/src/routes/auth-state.ts
apps/web/src/routes/match-route.ts
apps/web/src/routes/navigation.ts
apps/web/src/routes/paths.ts
apps/web/src/routes/return-target.ts
apps/web/src/routes/route-config.ts
apps/web/src/routes/use-location.ts
apps/web/src/services/api-error.ts
apps/web/src/services/auth.api.ts
apps/web/src/services/auth-response.validator.ts
apps/web/src/services/password-reset-otp.api.ts

## 6. Prisma Models and Enums

Schema: apps/backend/prisma/schema.prisma
model administrative_areas {
model ai_classifications {
model ai_conversations {
model ai_messages {
model ai_suggestions {
model appeal_reviews {
model appeals {
model area_coordinators {
model audit_logs {
model auth_tokens {
model campaign_categories {
model campaign_members {
model campaign_reports {
model campaign_updates {
model campaign_verifications {
model campaigns {
model comments {
model conversation_members {
model conversations {
model donation_resources {
model follows {
model handover_appointments {
model handover_confirmations {
model handover_items {
model handover_media {
model incident_categories {
model incident_confirmations {
model incident_media {
model incident_updates {
model incidents {
model location_categories {
model location_reports {
model location_suggestions {
model location_verifications {
model locations {
model media_files {
model message_attachments {
model message_reports {
model messages {
model moderation_logs {
model notification_settings {
model notifications {
model organization_members {
model organization_verifications {
model organizations {
model permissions {
model post_categories {
model post_likes {
model post_media {
model post_saves {
model post_shares {
model posts {
model reports {
model resource_categories {
model resource_handovers {
model resource_history {
model resource_images {
model resource_package_items {
model resource_requests {
model role_permissions {
model roles {
model skills {
model sponsor_profiles {
model support_assignments {
model support_categories {
model support_confirmations {
model support_pledge_items {
model support_pledges {
model support_request_items {
model support_request_media {
model support_requests {
model support_updates {
model system_settings {
model user_blocks {
model user_profiles {
model user_roles {
model user_sessions {
model user_verifications {
model users {
model verification_documents {
model volunteer_profiles {
model volunteer_registrations {
model volunteer_skills {
model volunteer_task_updates {
model volunteer_tasks {
model session_refresh_tokens {
model user_mfa_challenges {
model user_mfa_methods {
model user_mfa_recovery_codes {
model community_groups {
model group_categories {
model group_invitations {
model group_members {
model group_moderation_logs {
model group_rules {
model user_profile_details {
model group_content_reports {
model group_member_restrictions {
model group_notification_preferences {
model group_post_controls {
model group_role_permissions {
model group_settings {
model conversation_member_preferences {
model direct_conversation_pairs {
model friendships {
model message_reactions {
model message_user_visibility {
model messenger_conversations {
model user_messaging_settings {
model aid_agreements {
model aid_social_interactions {
model aid_completion_rounds {
model campaign_contribution_config {
model campaign_media {
model campaign_demo_donations {
model campaign_demo_expenses {
model campaign_demo_referral_credits {
model campaign_demo_referrals {
model campaign_demo_volunteers {
model organization_followers {
model resource_request_items {
enum ai_messages_sender {
enum conversation_members_member_role {
enum conversations_type {
enum handover_media_purpose {
enum appeal_reviews_action {
enum auth_tokens_token_type {
enum handover_confirmations_participant_role {
enum incident_confirmations_verdict {
enum messages_message_type {
enum organization_members_member_role {
enum area_coordinators_status {
enum handover_confirmations_decision {
enum incident_updates_status_after {
enum user_sessions_platform {
enum users_status {
enum appeals_status {
enum message_reports_status {
enum support_requests_priority {
enum conversations_status {
enum incidents_severity {
enum media_files_visibility {
enum user_profiles_profile_visibility {
enum handover_appointments_status {
enum support_pledges_status {
enum incidents_status {
enum user_mfa_methods_status {
enum user_mfa_challenges_kind {
enum user_mfa_challenges_platform {
enum group_members_role {
enum group_moderation_logs_target_type {
enum group_invitations_status {
enum group_members_status {
enum community_groups_visibility {
enum community_groups_join_policy {
enum community_groups_post_policy {
enum community_groups_status {
enum user_profile_details_nickname_visibility {
enum user_profile_details_gender_visibility {
enum user_profile_details_occupation_visibility {
enum user_profile_details_workplace_visibility {
enum user_profile_details_job_title_visibility {
enum user_profile_details_university_visibility {
enum user_profile_details_major_visibility {
enum user_profile_details_high_school_visibility {
enum user_profile_details_current_city_visibility {
enum user_profile_details_hometown_visibility {
enum user_profile_details_languages_visibility {
enum user_profile_details_interests_visibility {
enum user_profile_details_community_interests_visibility {
enum user_profile_details_website_url_visibility {
enum user_profile_details_github_url_visibility {
enum user_profile_details_facebook_url_visibility {
enum user_profile_details_linkedin_url_visibility {
enum group_role_permissions_role {
enum group_settings_post_audience {
enum group_notification_preferences_notification_level {
enum group_role_permissions_permission_code {
enum group_settings_comment_audience {
enum group_content_reports_target_type {
enum group_member_restrictions_restriction_type {
enum group_role_permissions_decision {
enum group_settings_invite_audience {
enum group_content_reports_status {
enum user_messaging_settings_message_request_policy {
enum friendships_status {
enum message_reactions_reaction {
enum direct_conversation_pairs_request_status {
enum aid_social_interactions_action {
enum aid_agreements_status {
enum aid_completion_rounds_status {
enum campaign_contribution_config_campaign_type {
enum campaign_demo_volunteers_status {

## 7. Deployment Configuration Files
vercel.json

## 8. Package Scripts

Package: apps/backend/package.json
Name: @community-connect/backend
Scripts:
predev
dev
pretypecheck
typecheck
prebuild
build
start
predb:check
db:check
db:pull:preview
db:pull
db:generate
db:validate

Package: apps/web/package.json
Name: @community-connect/web
Scripts:
dev
typecheck
build
preview

Package: package.json
Name: community-connect
Scripts:
dev
dev:web
dev:backend
typecheck
build
test
test:qa:local
start:backend
preview:web
db:check
db:pull:preview
db:pull
db:generate
db:validate

Package: packages/api-contracts/package.json
Name: @community-connect/api-contracts

Package: packages/shared-types/package.json
Name: @community-connect/shared-types

Package: packages/shared-utils/package.json
Name: @community-connect/shared-utils

## 9. Audit Status
SOURCE INVENTORY GENERATED
Runtime tests: NOT RUN
Production tests: NOT RUN
Database changes: NONE
Source changes: NONE
