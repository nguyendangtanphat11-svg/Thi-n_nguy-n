import { organizationHttpEnabled } from './organization-http.config.js';

// Internal read-only coordination. Disabled by default; isolated dev/test only.
export function organizationCoordinationHttpEnabled(env: Record<string, string | undefined>): boolean {
  return organizationHttpEnabled(env) && env.ORGANIZATION_COORDINATION_ENABLED === 'true';
}
