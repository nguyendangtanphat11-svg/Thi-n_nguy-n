import { campaignHttpEnabled } from './campaign-http.config.js';

// Isolated development/test only. Inherit both parent feature gates.
export function campaignRegistrationHttpEnabled(env: Record<string, string | undefined>): boolean {
  // PROD-02.8G
  if (env.NODE_ENV === "production") {
    return (
      env.PROD_ORGANIZATION_TRANSACTION_ENABLED === "true" &&
      env.PROD_ORGANIZATION_API_ENABLED === "true" &&
      env.PROD_CAMPAIGN_REGISTRATION_MANAGEMENT_ENABLED === "true" &&
      env.CAMPAIGN_REGISTRATION_ENABLED === "true"
    );
  }

  return campaignHttpEnabled(env) &&
    env.CAMPAIGN_REGISTRATION_ENABLED === "true";
}
