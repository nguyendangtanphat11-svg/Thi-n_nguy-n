import { z } from 'zod';
import { communityIdSchema, communityPageQuerySchema } from '../community/community.validator.js';
import { MAX_NAME, MAX_DESCRIPTION } from './foundation.constants.js';

// Draft payload only: identity, status, internal roles and private contacts are server controlled.
export const organizationDraftSchema = z.strictObject({
  name: z.string().trim().min(1).max(MAX_NAME),
  description: z.string().trim().max(MAX_DESCRIPTION).optional(),
  areaId: communityIdSchema,
});
export const campaignDraftSchema = z.strictObject({
  title: z.string().trim().min(1).max(MAX_NAME),
  description: z.string().trim().min(1).max(MAX_DESCRIPTION),
  goal: z.string().trim().max(MAX_DESCRIPTION).optional(),
  categoryId: communityIdSchema,
  areaId: communityIdSchema,
  startsAt: z.iso.datetime({precision:3}),
  endsAt: z.iso.datetime({precision:3}),
}).refine(v => Date.parse(v.endsAt) > Date.parse(v.startsAt), {path:['endsAt']});
export { communityIdSchema as organizationIdSchema, communityPageQuerySchema as organizationPageSchema };
