export const paths = {
  // ADMIN-03.1
  adminGroupsManagement: '/admin/groups',
  adminAidSupport: '/admin/aid/support',
  adminAidResources: '/admin/aid/resources',
  adminAidActivity: '/admin/aid/activity',
  adminOrganizationDirectory: '/admin/organizations/directory',
  adminCampaignDirectory: '/admin/campaigns',
  adminCatalogManagement: '/admin/catalogs',
  home: '/',
  login: '/login',
  adminLogin: '/admin/login',
  register: '/register',
  verifyEmail: '/verify-email',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  onboarding: '/onboarding',
  feed: '/feed',
  groups: '/groups',
  groupDetail: '/groups/:groupId',
  post: '/posts/:postId',
  profile: '/profile',
  connections: '/connections',
  friends: '/friends',
  memberProfile: '/profile/:userId',
  search: '/search',
  privacy: '/settings/privacy',
  messages: '/messages',
  conversation: '/messages/:conversationId',
  notifications: '/notifications',
  volunteers: '/mutual-aid/volunteers',
  mutualAid: '/mutual-aid',
  newRequest: '/support/requests/new',
  request: '/support/requests/:requestId',
  newResource: '/resources/new',
  resource: '/resources/:resourceId',
  registrations: '/registrations',
  appointment: '/handovers/:handoverId/appointment',
  handover: '/handovers/:handoverId',
  receipt: '/handovers/:handoverId/receipt',
  history: '/history',
  map: '/map',
  newIncident: '/incidents/new',
  incident: '/incidents/:incidentId',
  organizations: '/organizations',
  organizationMemberships: '/organization-memberships',
  campaigns: '/campaigns',
  campaignRegistrations: '/campaign-registrations',
  organizationResources: '/organization-resources',
  campaignProgress: '/campaign-progress',
  organizationDashboard: '/organization-dashboard',
  organization: '/organizations/:organizationId',
  campaign: '/campaigns/:campaignId',
  orgDashboard: '/org/:organizationId/dashboard',
  nova: '/nova',
  admin: '/admin',
  adminAdvancedPreview: '/admin/advanced-preview',
  verifications: '/admin/verifications',
  users: '/admin/users',
  adminUserDirectory: '/admin/users/directory',
  adminOrganizations: '/admin/organizations',
  adminOrganizationReview: '/admin/organization-review',
  moderation: '/admin/moderation',
  adminComments: '/admin/comments',
  adminReports: '/admin/reports',
  adminRoles: '/admin/roles',
  adminMedia: '/admin/media',
  appeals: '/admin/appeals',
  analytics: '/admin/analytics',
  campaignAnalytics: '/admin/analytics/campaigns',
  safetyAnalytics: '/admin/analytics/safety',
  audit: '/admin/audit',
  forbidden: '/403',
  notFound: '/404',
} as const;
export type RouteId = keyof typeof paths;
type ParamNames<S extends string> = S extends `${string}:${infer Name}/${infer Rest}` ? Name | ParamNames<Rest> : S extends `${string}:${infer Name}` ? Name : never;
export type RouteParams<I extends RouteId> = Record<ParamNames<(typeof paths)[I]>, string>;

export function validId(value: string) {
  return /^[1-9][0-9]{0,19}$/.test(value) && BigInt(value) <= 18446744073709551615n;
}
export function pathFor<I extends RouteId>(id: I, ...args: ParamNames<(typeof paths)[I]> extends never ? [] : [RouteParams<I>]): string {
  const params: Record<string, string> = args[0] ?? {};
  return paths[id].replace(/:(\w+)/g, (_, name: string) => {
    const value = params[name];
    if (!value || !validId(value)) throw new RangeError('ID không hợp lệ');
    return value;
  });
}
