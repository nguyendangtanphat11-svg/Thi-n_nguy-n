import { z } from 'zod';
import { getPrismaClient } from '../../config/prisma.js';
import { CommunityError } from '../../errors/community.error.js';
import type { CommunityActor } from '../community/community.types.js';
import { communityIdSchema, communityPageQuerySchema } from '../community/community.validator.js';
import { buildCommunityPageWindow, finishCommunityPage } from '../community/community-pagination.js';
import { requireModerationTransactionAuthorization } from '../moderation/moderation.authorization.js';
import { mapInteractionDatabaseError } from '../interactions/interaction-error.policy.js';

const actions = ['COMMUNITY_MODERATION_APPROVE','COMMUNITY_MODERATION_REJECT','COMMUNITY_MODERATION_HIDE',
  'COMMUNITY_ADMIN_POST_EDIT','COMMUNITY_ADMIN_POST_HIDE','COMMUNITY_ADMIN_POST_DELETE','COMMUNITY_ADMIN_POST_REQUEUE',
  'COMMUNITY_ADMIN_COMMENT_HIDE','COMMUNITY_ADMIN_COMMENT_DELETE','COMMUNITY_ADMIN_COMMENT_EDIT','COMMUNITY_ADMIN_COMMENT_REQUEUE','COMMUNITY_ADMIN_MEDIA_HIDE','COMMUNITY_ADMIN_MEDIA_DELETE','COMMUNITY_ADMIN_MEDIA_REQUEUE','COMMUNITY_REPORT_RESOLVED','COMMUNITY_REPORT_DISMISSED'] as const;
export const auditQuery = communityPageQuerySchema.extend({
  q: communityIdSchema.optional(), action: z.enum(actions).optional(),
  from: z.iso.datetime().optional(), until: z.iso.datetime().optional(),
}).refine(q => !q.from || !q.until || Date.parse(q.from) < Date.parse(q.until));

function requireReadEnabled() {
  if (process.env.MODERATION_REVIEW_ENABLED !== 'true' || !['development','test'].includes(process.env.NODE_ENV ?? '')) {
    throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');
  }
}
export async function listOwnModerationAudit(actor: CommunityActor, input: unknown) {
  requireReadEnabled();
  const query = auditQuery.parse(input);
  const window = buildCommunityPageWindow(query);
  try {
    return await getPrismaClient().$transaction(async tx => {
      const actorId = await requireModerationTransactionAuthorization(tx,actor);
      const rows = await tx.audit_logs.findMany({
        where: {
          actor_id: actorId, action: query.action ?? { in: [...actions] },
          entity_type: { in: ['POST','COMMENT','MEDIA_FILE','REPORT'] }, entity_id: { not:null },
          ...(query.q && { OR:[{id:BigInt(query.q)},{entity_id:BigInt(query.q)}] }),
          ...(window.beforeId !== null && { id:{lt:window.beforeId} }),
          created_at: { ...(query.from && {gte:new Date(query.from)}), ...(query.until && {lt:new Date(query.until)}) },
        },
        select: {id:true, action:true, entity_type:true, entity_id:true, created_at:true},
        orderBy: {id:'desc'}, take:window.take,
      });
      const page = finishCommunityPage(rows,query,row=>row.id);
      await requireModerationTransactionAuthorization(tx,actor);
      requireReadEnabled();
      return {items:page.items.map(row=>({id:String(row.id),actorId:String(actorId),action:row.action,
        targetType:row.entity_type,targetId:String(row.entity_id),createdAt:row.created_at.toISOString()})),nextCursor:page.nextCursor};
    },{isolationLevel:'Serializable'});
  } catch(e) { throw mapInteractionDatabaseError(e); }
}
