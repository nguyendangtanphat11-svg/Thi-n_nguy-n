import { z } from 'zod';
import { organizationIdSchema } from './foundation.validator.js';
import { CAMPAIGN_STATUSES } from './foundation.constants.js';

export const coordinationCampaignQuerySchema=z.strictObject({
 status:z.enum(CAMPAIGN_STATUSES).optional(),
 beforeId:organizationIdSchema.optional(),
 limit:z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).default('20'),
});
export { coordinationTaskQuerySchema } from './coordination.validator.js';
