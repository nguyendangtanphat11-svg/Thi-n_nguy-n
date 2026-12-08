import { z } from 'zod';
import { campaignDraftSchema, organizationIdSchema } from '../organizations/foundation.validator.js';
export { campaignDraftSchema, organizationIdSchema as campaignIdSchema };
export const campaignCategoryQuerySchema = z.strictObject({});
// No organization id, status, addresses, contacts or author fields are accepted in draft body.
