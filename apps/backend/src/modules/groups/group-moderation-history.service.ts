import { z } from "zod";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { requireGroupModerator, withGroupModerationTransaction } from "./group-moderation.authorization.js";

const targetType = z.enum(["GROUP", "MEMBER", "POST", "COMMENT", "RULE", "INVITATION"]);
const querySchema = communityPageQuerySchema.extend({ targetType: targetType.optional() });
const select = { id:true, group_id:true, actor_id:true, target_type:true, target_id:true, action:true, reason:true, created_at:true } as const;

export const groupModerationHistoryService = {
  async list(actor: CommunityActor, gid: bigint, input: unknown) {
    try {
      return await withGroupModerationTransaction(actor, false, async (tx, uid) => {
        const access = await requireGroupModerator(tx, gid, uid,"AUDIT_READ");
        const query = querySchema.parse(input);
        const window = buildCommunityPageWindow(query);
        const restricted = !access.manager;
        if (restricted && query.targetType !== undefined && query.targetType !== "POST" && query.targetType !== "COMMENT") {
          throw new CommunityError("FORBIDDEN");
        }
        const types = query.targetType !== undefined ? [query.targetType] : restricted ? ["POST", "COMMENT"] as const : undefined;
        const rows = await tx.group_moderation_logs.findMany({
          where: { group_id: gid,
            ...(types === undefined ? {} : { target_type: { in: [...types] } }),
            ...(window.beforeId === null ? {} : { id: { lt: window.beforeId } }),
          },
          select, orderBy: { id: "desc" }, take: window.take,
        });
        const page = finishCommunityPage(rows, query, row => row.id);
        return { items: page.items.map(row => ({
          id: String(row.id), groupId: String(row.group_id), actorId: String(row.actor_id),
          targetType: row.target_type, targetId: String(row.target_id), action: row.action,
          reason: row.reason, createdAt: row.created_at.toISOString(),
        })), nextCursor: page.nextCursor };
      });
    } catch (error: unknown) { throw mapPostDatabaseError(error); }
  },
};
