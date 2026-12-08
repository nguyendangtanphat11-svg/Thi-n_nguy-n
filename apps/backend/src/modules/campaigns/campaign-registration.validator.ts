import {z} from 'zod';
import {campaignIdSchema} from './campaign.validator.js';
import {CAMPAIGN_MEMBER_STATUSES} from './campaign.constants.js';
import {CAMPAIGN_REGISTRATION_DECISIONS} from './campaign-registration.policy.js';
// Actor and target campaign are resolved by authenticated service and route, never the body.
export const campaignRegistrationRequestSchema=z.strictObject({});
export const campaignRegistrationCancelSchema=z.strictObject({});
export const campaignRegistrationDecisionSchema=z.strictObject({
 action:z.enum(CAMPAIGN_REGISTRATION_DECISIONS),
 expectedStatus:z.enum(['PENDING','APPROVED']),
});
export const campaignRegistrationQuerySchema=z.strictObject({
 status:z.enum(CAMPAIGN_MEMBER_STATUSES).optional(),
 beforeId:campaignIdSchema.optional(),
 limit:z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).default('20'),
});
