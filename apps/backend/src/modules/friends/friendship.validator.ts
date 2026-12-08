import { z } from 'zod';
import { communityIdSchema } from '../community/community.validator.js';
import { CommunityError } from '../../errors/community.error.js';
export const friendshipCommandSchema=z.strictObject({
  userId:communityIdSchema,
  action:z.enum(['SEND','ACCEPT','REJECT','CANCEL','REMOVE']),
  expectedVersion:communityIdSchema.nullable(),
});
export function parseFriendshipCommand(input:unknown){
  const parsed=friendshipCommandSchema.safeParse(input);
  if(!parsed.success)throw new CommunityError('INVALID_REQUEST_BODY');
  return {targetId:BigInt(parsed.data.userId),action:parsed.data.action,expectedVersion:parsed.data.expectedVersion===null?null:BigInt(parsed.data.expectedVersion)};
}
