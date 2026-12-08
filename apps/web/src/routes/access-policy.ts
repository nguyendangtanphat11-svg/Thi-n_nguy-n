import { systemRoles, type AuthState } from './auth-state';
import type { RouteMatch } from './match-route';
import { registry } from './route-config';
import { panels } from '../features/admin/admin-integration.model';
import { findOrganizationRoute } from '../features/organizations/organization-navigation';

export function allows(match: RouteMatch, auth: AuthState): boolean {
  const policy = registry[match.id].policy;
  if (policy === 'public') return true;
  if (auth.status !== 'authenticated' || !auth.userId || !auth.sessionId || !auth.roles.length) return false;
  if (!auth.roles.every(role => systemRoles.includes(role))) return false;
  const admin = auth.roles.includes('ADMIN');
  if (!admin && auth.permissions.includes('community.moderate')) return false;
  // Only implemented ADMIN pages are in scope.
  // Actual API permissions remain enforced by the server; later Phase 12 pages stay closed.
  if (policy === 'admin') return admin && (
    match.id === 'admin' ||
    (
      [
        'adminGroupsManagement',
        'adminAidSupport',
        'adminAidResources',
        'adminAidActivity',
        'adminOrganizationDirectory',
        'adminCampaignDirectory',
        'adminCatalogManagement'
      ].includes(match.id) &&
      auth.permissions.includes('community.moderate')
    ) ||
    (match.id === 'analytics' && import.meta.env.DEV && import.meta.env.VITE_ADMIN_INTEGRATION_ENABLED === 'true' && panels(auth.permissions).length > 0) ||
    (match.id === 'adminAdvancedPreview' && import.meta.env.DEV && (auth.permissions.includes('message.review_report') || auth.permissions.includes('verification.review') || auth.permissions.includes('coordination.review_incident'))) ||
    (match.id === 'adminOrganizationReview' && auth.permissions.includes('verification.review')) ||
    ((match.id === 'users' || match.id === 'adminUserDirectory' || match.id === 'adminRoles') && auth.permissions.includes('role.manage')) ||
    (['moderation', 'adminComments', 'adminReports', 'audit', 'adminMedia'].includes(match.id) && auth.permissions.includes('community.moderate'))
  );
  // Phase 10 workspace is a signed-in user shell; organization membership is checked by each API.
  if (findOrganizationRoute(match.pathname)) return !admin;
  if (match.id === 'groups' || match.id === 'groupDetail') return !admin;
  if (match.id === 'friends' || match.id === 'connections') return auth.permissions.includes('profile.read') || auth.permissions.includes('user.block');
  if (match.id === 'profile' || match.id === 'memberProfile') return auth.permissions.includes('profile.read');
  if (match.id === 'messages' || match.id === 'conversation') return !admin && auth.permissions.includes('message.use');
  // Resource identity is authorized independently on every Handover endpoint.
  if (['handover','receipt','appointment','history'].includes(match.id))
    return auth.permissions.includes('handover.participate') || auth.permissions.includes('coordination.manage_handover');
  switch (policy) {
    case 'self': return true; // Shell only. Private DTOs must still be filtered by the server.
    case 'message': return auth.permissions.includes('message.use');
    case 'report': return auth.permissions.includes('incident.submit');
    default: return false; // No verified resource, organization, area or administrative decision yet.
  }
}
