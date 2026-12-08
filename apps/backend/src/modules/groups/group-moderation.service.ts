import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema } from "../community/community.validator.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { withGroupModerationTransaction } from "./group-moderation.authorization.js";
import { groupModerationRepository as repo, moderationQueueQuery } from "./group-moderation.repository.js";
const id = (value:unknown) => BigInt(communityIdSchema.parse(value));
export const groupModerationService = {
  async list(actor:CommunityActor,groupInput:unknown,input:unknown) {
    try {
      const gid=id(groupInput), query=moderationQueueQuery.parse(input);
      return await withGroupModerationTransaction(actor,false,(tx,uid)=>repo.list(tx,gid,uid,query));
    } catch(error) { throw mapPostDatabaseError(error); }
  },
  async detail(actor:CommunityActor,groupInput:unknown,postInput:unknown) {
    try {
      const gid=id(groupInput), pid=id(postInput);
      return await withGroupModerationTransaction(actor,false,(tx,uid)=>repo.detail(tx,gid,uid,pid));
    } catch(error) { throw mapPostDatabaseError(error); }
  },
};
