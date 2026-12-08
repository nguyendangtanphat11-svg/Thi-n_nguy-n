import { campaignHttpEnabled } from './campaign-http.config.js';

// Internal read-only module. Disabled by default; development/test only.
export function campaignProgressHttpEnabled(env: Record<string, string | undefined>): boolean {
  return campaignHttpEnabled(env) && env.CAMPAIGN_PROGRESS_ENABLED === 'true';
}
