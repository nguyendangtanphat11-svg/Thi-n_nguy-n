import { organizationHttpEnabled } from '../organizations/organization-http.config.js';

// Both flags must be enabled in isolated development/test. No production rollout.
export function campaignHttpEnabled(env: Record<string, string | undefined>): boolean {
  return organizationHttpEnabled(env) && env.CAMPAIGN_MANAGEMENT_ENABLED === 'true';
}

export function campaignAdminSuspensionEnabled(env: NodeJS.ProcessEnv): boolean {
  return env.NODE_ENV==='production' && env.PROD_ORGANIZATION_TRANSACTION_ENABLED==='true' &&
    env.PROD_ORGANIZATION_API_ENABLED==='true' && env.CAMPAIGN_MANAGEMENT_ENABLED==='true' &&
    env.PROD_CAMPAIGN_API_ENABLED==='true' && env.PROD_CAMPAIGN_ADMIN_SUSPEND_ENABLED==='true';
}
