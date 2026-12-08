// Called in the existing block/unblock transaction, even if FRIENDSHIP_ENABLED is off.
// MSG.02 and MSG.03 grants must be installed before deploying this integration.
import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import { canonicalPair,MAX_UINT64 } from './friendship.policy.js';
import { blockTerminalStatus } from './friendship-list.policy.js';
import { createFriendshipRepository } from './friendship.repository.js';
export async function terminateFriendshipForBlock(tx:Prisma.TransactionClient,actorId:bigint,targetId:bigint){
 const pair=canonicalPair(actorId,targetId);
 if(!pair)throw new CommunityError('FORBIDDEN');
 const repo=createFriendshipRepository(tx),old=await repo.find(pair);
 if(!old)return;
 const status=blockTerminalStatus(old.status);
 if(!status)return;
 const row=await repo.save({...old,status,responded_at:new Date(Math.max(Date.now(),old.requested_at.getTime())),version:old.version===MAX_UINT64?old.version:old.version+1n},old);
 await tx.audit_logs.create({data:{actor_id:actorId,entity_type:'FRIENDSHIP',entity_id:targetId,action:'FRIENDSHIP_BLOCK_TERMINATE',details:{status:row.status}},select:{id:true}});
}
