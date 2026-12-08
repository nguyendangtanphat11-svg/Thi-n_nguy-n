import { campaignHttpEnabled } from './campaign-http.config.js';

// Internal read-only module. Disabled by default; development/test only.
export function campaignProgressHttpEnabled(env: Record<string, string | undefined>): boolean {
  // PROD-02.8G
  if (env.NODE_ENV === "production") {
    return (
      env.PROD_ORGANIZATION_TRANSACTION_ENABLED === "true" &&
      env.PROD_ORGANIZATION_API_ENABLED === "true" &&
      env.PROD_CAMPAIGN_API_ENABLED === "true" &&
      env.PROD_CAMPAIGN_PROGRESS_READ_ENABLED === "true" &&
      env.CAMPAIGN_PROGRESS_ENABLED === "true"
    );
  }

  return campaignHttpEnabled(env) &&
    env.CAMPAIGN_PROGRESS_ENABLED === "true";
}
