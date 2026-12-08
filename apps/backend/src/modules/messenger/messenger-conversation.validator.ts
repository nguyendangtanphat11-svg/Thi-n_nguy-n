import { z } from 'zod';
import { communityIdSchema } from '../community/community.validator.js';
import { CommunityError } from '../../errors/community.error.js';
export const directStartSchema = z.strictObject({ userId: communityIdSchema });
export const directDetailSchema = z.strictObject({ conversationId: communityIdSchema });
export const directListSchema = z.strictObject({
  limit: z.string().regex(/^[1-9][0-9]?$/).transform(Number).pipe(z.number().int().max(50)).optional(),
  cursor: communityIdSchema.optional(),
});
export function parseDirectStart(input: unknown) {
  const r = directStartSchema.safeParse(input);
  if (!r.success) throw new CommunityError('INVALID_REQUEST_BODY');
  return BigInt(r.data.userId);
}
export function parseDirectDetail(input: unknown) {
  const r = directDetailSchema.safeParse(input);
  if (!r.success) throw new CommunityError('INVALID_REQUEST_BODY');
  return BigInt(r.data.conversationId);
}
export function parseDirectList(input: unknown) {
  const r = directListSchema.safeParse(input);
  if (!r.success) throw new CommunityError('INVALID_REQUEST_BODY');
  return { limit: r.data.limit ?? 20, cursor: r.data.cursor ? BigInt(r.data.cursor) : 0n };
}

export const inboxListSchema=z.strictObject({
  limit:z.string().regex(/^[1-9][0-9]?$/).transform(Number).pipe(z.number().int().max(50)).optional(),
  cursor:z.string().max(45).optional(), q:z.string().trim().max(100).optional(),
  view:z.enum(['ACTIVE','UNREAD','ARCHIVED','PINNED']).optional(),
});
