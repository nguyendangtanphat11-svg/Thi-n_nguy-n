import { z } from 'zod';
import { organizationIdSchema } from './foundation.validator.js';
export const coordinationOrganizationIdSchema=organizationIdSchema;
export const coordinationSummaryQuerySchema=z.strictObject({});
// A filter is not authority; service must re-read the campaign under the route organization.
export const coordinationTaskQuerySchema=z.strictObject({
  campaignId:organizationIdSchema.optional(),
  beforeId:organizationIdSchema.optional(),
  limit:z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).default('20'),
});
