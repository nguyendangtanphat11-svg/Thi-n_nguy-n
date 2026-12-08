import { getPrismaClient } from '../../config/prisma.js';
import { CommunityError } from '../../errors/community.error.js';
import { PERMISSIONS } from '../../constants/permissions.js';
import type { CommunityActor } from '../community/community.types.js';
import { requireCommunityActionIdentity, requireCommunityActionSession } from '../community/community-action-session.repository.js';
import { requireCommunityViewer } from '../community/community-access.policy.js';
import { loadInteractionContext } from '../interactions/interaction-target.repository.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';
import { communityPageQuerySchema } from '../community/community.validator.js';
import { buildCommunityPageWindow, finishCommunityPage } from '../community/community-pagination.js';

// The discovery directory is deliberately authenticated and PUBLIC-only.
export async function discoverMembers(actor: CommunityActor, input: unknown, suggestionsOnly = false) {
  const query = communityPageQuerySchema.parse(input);
  const window = buildCommunityPageWindow(query);
  try {
    return await getPrismaClient().$transaction(async tx => {
      const fresh = await requireCommunityActionSession(tx, actor);
      const { userId } = requireCommunityActionIdentity(fresh);
      if (!fresh.principal.permissions.includes(PERMISSIONS.PROFILE_READ)) throw new CommunityError('FORBIDDEN');
      if (requireCommunityViewer(await loadInteractionContext(tx, fresh, [])) !== userId) throw new CommunityError('FORBIDDEN');
      const rows = await tx.user_profiles.findMany({
        where: {
          profile_visibility: 'PUBLIC',
          user_id: { not: userId, ...(window.beforeId === null ? {} : { lt: window.beforeId }) },
          users: { ...(suggestionsOnly ? { follows_follows_followed_idTousers: { none: { follower_id: userId } } } : {}), status: 'ACTIVE', deleted_at: null,
            user_blocks_user_blocks_blocker_idTousers: { none: { blocked_id: userId } },
            user_blocks_user_blocks_blocked_idTousers: { none: { blocker_id: userId } },
          },
        },
        select: { user_id: true, display_name: true }, orderBy: { user_id: 'desc' }, take: window.take,
      });
      const page = finishCommunityPage(rows, query, row => row.user_id);
      const follows = !suggestionsOnly && page.items.length ? await tx.follows.findMany({
        where: { follower_id: userId, followed_id: { in: page.items.map(row => row.user_id) } },
        select: { followed_id: true },
      }) : [];
      const followed = new Set(follows.map(row => row.followed_id));
      await requireCommunityActionSession(tx, fresh);
      return { items: page.items.map(row => ({ userId: row.user_id.toString(), displayName: row.display_name, following: followed.has(row.user_id) })), nextCursor: page.nextCursor };
    }, { isolationLevel:
      process.env.NODE_ENV === "production"
        ? "RepeatableRead"
        : "Serializable" });
  } catch (error) { throw mapInteractionDatabaseError(error); }
}
