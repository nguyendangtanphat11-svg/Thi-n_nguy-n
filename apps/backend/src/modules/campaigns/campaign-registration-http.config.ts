import { campaignHttpEnabled } from './campaign-http.config.js';

// Isolated development/test only. Inherit both parent feature gates.
export function campaignRegistrationHttpEnabled(env: Record<string, string | undefined>): boolean {
  return campaignHttpEnabled(env) && env.CAMPAIGN_REGISTRATION_ENABLED === 'true';
}
