import { z } from 'zod';
import { communityIdSchema } from '../community/community.validator.js';
import { CommunityError } from '../../errors/community.error.js';
import { MESSAGE_PAGE_DEFAULT, MESSAGE_PAGE_MAX, normalizeMessageText } from './messenger-message.policy.js';

export const messengerMessageParamsSchema = z.strictObject({conversationId: communityIdSchema});
export const messengerTextBodySchema = z.strictObject({content:z.string()});
export const messengerHistoryQuerySchema = z.strictObject({
  limit:z.string().regex(/^[1-9][0-9]?(?![\s\S])/).transform(Number).pipe(z.number().int().max(MESSAGE_PAGE_MAX)).optional(),
  cursor:communityIdSchema.optional(),
});
export function parseMessengerMessageParams(input: unknown) {
  const result = messengerMessageParamsSchema.safeParse(input);
  if (!result.success) throw new CommunityError('INVALID_REQUEST_BODY');
  return BigInt(result.data.conversationId);
}
export function parseMessengerTextBody(input: unknown) {
  const result = messengerTextBodySchema.safeParse(input);
  if (!result.success) throw new CommunityError('INVALID_REQUEST_BODY');
  const content = normalizeMessageText(result.data.content);
  if (content === null) throw new CommunityError('INVALID_REQUEST_BODY');
  return content;
}
export function parseMessengerHistoryQuery(input: unknown) {
  const result = messengerHistoryQuerySchema.safeParse(input);
  if (!result.success) throw new CommunityError('INVALID_REQUEST_BODY');
  return {limit:result.data.limit ?? MESSAGE_PAGE_DEFAULT,cursor:result.data.cursor ? BigInt(result.data.cursor) : 0n};
}
