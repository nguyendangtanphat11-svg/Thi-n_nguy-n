import { organizationHttpEnabled } from '../organizations/organization-http.config.js';

// Resources are organization-scoped, not campaign-scoped. Disabled by default.
export function organizationResourceHttpEnabled(env: Record<string, string | undefined>): boolean {
  if (env.NODE_ENV === 'production') {
    return (
      env.PROD_ORGANIZATION_TRANSACTION_ENABLED === 'true' &&
      env.PROD_ORGANIZATION_API_ENABLED === 'true' &&
      env.ORGANIZATION_RESOURCE_ENABLED === 'true'
    );
  }

  return organizationHttpEnabled(env) &&
    env.ORGANIZATION_RESOURCE_ENABLED === 'true';
}
