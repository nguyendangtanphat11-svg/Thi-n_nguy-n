import { z } from 'zod';
import { organizationIdSchema } from '../organizations/foundation.validator.js';
import { ORGANIZATION_RESOURCE_STATUSES } from './organization-resource.policy.js';
export const organizationResourceIdSchema=organizationIdSchema;
// Organization comes from the route and verified membership, never from query/body.
export const organizationResourceQuerySchema=z.strictObject({
  categoryId:organizationIdSchema.optional(),
  areaId:organizationIdSchema.optional(),
  status:z.enum(ORGANIZATION_RESOURCE_STATUSES).optional(),
  beforeId:organizationIdSchema.optional(),
  limit:z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).default('20'),
});
