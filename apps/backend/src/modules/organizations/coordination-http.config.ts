import { organizationHttpEnabled } from './organization-http.config.js';

// Internal read-only coordination. Disabled by default; isolated dev/test only.
export function organizationCoordinationHttpEnabled(env: Record<string, string | undefined>): boolean {
  if (env.NODE_ENV === 'production') {
    return (
      env.PROD_ORGANIZATION_TRANSACTION_ENABLED === 'true' &&
      env.PROD_ORGANIZATION_API_ENABLED === 'true' &&
      env.ORGANIZATION_COORDINATION_ENABLED === 'true'
    );
  }

  return organizationHttpEnabled(env) &&
    env.ORGANIZATION_COORDINATION_ENABLED === 'true';
}
