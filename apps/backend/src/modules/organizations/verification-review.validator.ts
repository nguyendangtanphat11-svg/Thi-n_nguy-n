import { z } from 'zod';
import { organizationIdSchema } from './foundation.validator.js';
export const verificationQueueQuerySchema = z.strictObject({
  beforeId: organizationIdSchema.optional(),
  limit: z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).optional(),
});
export const verificationReviewParamsSchema = z.strictObject({
  organizationId: organizationIdSchema,
  verificationId: organizationIdSchema,
});
