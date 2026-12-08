import { getPrismaClient } from '../../config/prisma.js';
import { CommunityError } from '../../errors/community.error.js';
import { PERMISSIONS } from '../../constants/permissions.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CommunityActor } from '../community/community.types.js';
import { requireCommunityActionIdentity, requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { canReadCommunityProfile, requireCommunityViewer } from '../community/community-access.policy.js';
import { loadInteractionContext } from '../interactions/interaction-target.repository.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';
import { communityIdSchema, communityPageQuerySchema } from '../community/community.validator.js';
import { buildCommunityPageWindow, finishCommunityPage } from '../community/community-pagination.js';

type Kind = 'followers' | 'following';

// Match the owner list policy and additionally exclude edges hidden from the
// profile owner. Counts describe only the same visible population as the list.
function visiblePeople(viewerId: bigint, targetId: bigint): Prisma.usersWhereInput {
  const ids = viewerId === targetId ? [viewerId] : [viewerId, targetId];
  return {
    status: 'ACTIVE', deleted_at: null,
    user_profiles: { is: { profile_visibility: 'PUBLIC' } },
    user_blocks_user_blocks_blocker_idTousers: { none: { blocked_id: { in: ids } } },
    user_blocks_user_blocks_blocked_idTousers: { none: { blocker_id: { in: ids } } },
  };
}
function edges(kind: Kind, targetId: bigint, visible: Prisma.usersWhereInput): Prisma.followsWhereInput {
  return kind === 'followers'
    ? { followed_id: targetId, users_follows_follower_idTousers: { is: visible } }
    : { follower_id: targetId, users_follows_followed_idTousers: { is: visible } };
}
// PROD-03.2B-withVisibleProfile
async function withVisibleProfile<T>(actor: CommunityActor, targetInput: unknown, read: (tx: Prisma.TransactionClient, viewer: bigint, target: bigint) => Promise<T>): Promise<T> {
  const requested = targetInput === undefined ? undefined : BigInt(communityIdSchema.parse(targetInput));
  try {
    return await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      const viewer = requireCommunityActionIdentity(fresh).userId;
      const target = requested ?? viewer;
      if (!fresh.principal.permissions.includes(PERMISSIONS.PROFILE_READ)) throw new CommunityError('NOT_FOUND');
      const context = await loadInteractionContext(tx, fresh, [target]);
      if (requireCommunityViewer(context) !== viewer) throw new CommunityError('FORBIDDEN');
      const row = await tx.user_profiles.findUnique({where:{user_id:target},select:{
        profile_visibility:true, avatar_id:true, cover_id:true,
        users:{select:{id:true,status:true,deleted_at:true}},
      }});
      if (!row || row.users.id !== target || !canReadCommunityProfile(context, {
        account:{id:row.users.id,status:row.users.status,deletedAt:row.users.deleted_at},
        visibility:row.profile_visibility,avatarMediaId:row.avatar_id,coverMediaId:row.cover_id,
      })) throw new CommunityError('NOT_FOUND');
      const result = await read(tx, viewer, target);
      await requireCommunityActionSession(tx, fresh);
      return result;
    }, {isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable"});
  } catch (error) { throw mapInteractionDatabaseError(error); }
}
export function readProfileConnectionCounts(actor: CommunityActor, target?: unknown) {
  return withVisibleProfile(actor, target, async (tx, viewer, id) => {
    const visible = visiblePeople(viewer,id);
    const followers = await tx.follows.count({where:edges('followers',id,visible)});
    const following = await tx.follows.count({where:edges('following',id,visible)});
    return { followers, following };
  });
}
export function readMemberConnections(actor: CommunityActor, target: unknown, kind: Kind, input: unknown) {
  const query = communityPageQuerySchema.parse(input);
  const window = buildCommunityPageWindow(query);
  return withVisibleProfile(actor,target,async (tx,viewer,id) => {
    const where: Prisma.followsWhereInput = {...edges(kind,id,visiblePeople(viewer,id)), ...(window.beforeId===null?{}:{id:{lt:window.beforeId}})};
    const user = {select:{id:true,status:true,deleted_at:true,user_profiles:{select:{display_name:true,profile_visibility:true}}}} as const;
    const select = {id:true,created_at:true,users_follows_follower_idTousers:user,users_follows_followed_idTousers:user} as const satisfies Prisma.followsSelect;
    const rows=await tx.follows.findMany({where,select,orderBy:{id:'desc'},take:window.take});
    const page=finishCommunityPage(rows,query,r=>r.id);
    const items=page.items.map(r=>{
      const u=kind==='followers'?r.users_follows_follower_idTousers:r.users_follows_followed_idTousers;
      if(u.status!=='ACTIVE'||u.deleted_at!==null||u.user_profiles?.profile_visibility!=='PUBLIC')throw new CommunityError('NOT_FOUND');
      return {userId:u.id.toString(),displayName:u.user_profiles.display_name,avatarMediaId:null,createdAt:r.created_at.toISOString()};
    });
    return {items,nextCursor:page.nextCursor};
  });
}
