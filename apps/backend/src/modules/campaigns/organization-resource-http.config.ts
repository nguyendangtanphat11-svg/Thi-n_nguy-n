import { organizationHttpEnabled } from '../organizations/organization-http.config.js';

// Resources are organization-scoped, not campaign-scoped. Disabled by default.
export function organizationResourceHttpEnabled(env: Record<string, string | undefined>): boolean {
  return organizationHttpEnabled(env) && env.ORGANIZATION_RESOURCE_ENABLED === 'true';
}
