import type { Prisma } from '../../generated/prisma/client.js';
import { CommunityError } from '../../errors/community.error.js';
import type { FriendshipPair, FriendshipState } from './friendship.policy.js';
export function createFriendshipRepository(tx:Prisma.TransactionClient){
  const select={user_low_id:true,user_high_id:true,requested_by:true,status:true,requested_at:true,responded_at:true,version:true} as const;
  return {
    find(pair:FriendshipPair):Promise<FriendshipState|null>{
      return tx.friendships.findUnique({where:{user_low_id_user_high_id:pair},select});
    },
    async save(next:FriendshipState,old:FriendshipState|null):Promise<FriendshipState>{
      const pair={user_low_id:next.user_low_id,user_high_id:next.user_high_id};
      const data={requested_by:next.requested_by,status:next.status,requested_at:next.requested_at,responded_at:next.responded_at,version:next.version};
      if(!old)return tx.friendships.create({data:{...pair,...data},select});
      const result=await tx.friendships.updateMany({where:{...pair,version:old.version},data});
      if(result.count!==1)throw new CommunityError('CONFLICT');
      const row=await tx.friendships.findUnique({where:{user_low_id_user_high_id:pair},select});
      if(!row||row.version!==next.version)throw new CommunityError('CONFLICT');
      return row;
    },
    async blocked(a:bigint,b:bigint):Promise<boolean>{
      return !!await tx.user_blocks.findFirst({where:{OR:[{blocker_id:a,blocked_id:b},{blocker_id:b,blocked_id:a}]},select:{id:true}});
    },
    async eligible(id:bigint,publicProfile:boolean):Promise<boolean>{
      const user=await tx.users.findFirst({where:{id,status:'ACTIVE',deleted_at:null,email_verified_at:{not:null},user_roles_user_roles_user_idTousers:{none:{roles:{is:{code:'ADMIN',is_active:true}}}}},select:{id:true}});
      if(!user)return false;
      if(!publicProfile)return true;
      return !!await tx.user_profiles.findFirst({where:{user_id:id,profile_visibility:'PUBLIC'},select:{user_id:true}});
    },
  };
}
