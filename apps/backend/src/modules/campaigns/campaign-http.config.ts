import { organizationHttpEnabled } from '../organizations/organization-http.config.js';

// Both flags must be enabled in isolated development/test. No production rollout.
export function campaignHttpEnabled(env: Record<string, string | undefined>): boolean {
  return organizationHttpEnabled(env) && env.CAMPAIGN_MANAGEMENT_ENABLED === 'true';
}
