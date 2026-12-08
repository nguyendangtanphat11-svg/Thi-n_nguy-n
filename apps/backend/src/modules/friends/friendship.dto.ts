import { relationshipStatus } from './friendship.policy.js';
import type { FriendshipState } from './friendship.policy.js';
export interface FriendshipDto {
  userId:string; relationship:ReturnType<typeof relationshipStatus>; version:string|null;
}
// Only a pair participant may receive this projection; no requester metadata for terminal states.
export function friendshipDto(actor:bigint,target:bigint,row:FriendshipState|null):FriendshipDto {
  return {userId:target.toString(),relationship:relationshipStatus(row,actor),version:row?.version.toString()??null};
}
