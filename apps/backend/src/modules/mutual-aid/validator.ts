import { z } from 'zod';
import { communityIdSchema, communityPageQuerySchema } from '../community/community.validator.js';
import { quantityPattern, quantityToMillis } from './quantity.js';
import { SUPPORT_PRIORITIES } from './constants.js';

export { communityIdSchema as mutualAidIdSchema, communityPageQuerySchema as mutualAidPageSchema };
export const quantitySchema = z.string().refine(value => quantityPattern.test(value) && value.trim() === value);
export const positiveQuantitySchema = quantitySchema.pipe(z.string().refine(value => quantityToMillis(value) > 0n));
export const itemSchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  unit: z.string().trim().min(1).max(30),
  quantity: positiveQuantitySchema,
});
export const appointmentSchema = z.strictObject({
  startsAt: z.iso.datetime({precision:3}),
  endsAt: z.iso.datetime({precision:3}),
}).refine(value => Date.parse(value.endsAt) > Date.parse(value.startsAt), {path:['endsAt']});
export const supportPrioritySchema = z.enum(SUPPORT_PRIORITIES);
