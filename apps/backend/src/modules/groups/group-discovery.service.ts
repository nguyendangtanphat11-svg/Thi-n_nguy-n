import { z } from "zod";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema, communityPageQuerySchema } from "../community/community.validator.js";
import { mapPostDatabaseError } from "../posts/post-error.policy.js";
import { groupSession, requireGroupActor } from "./group.authorization.js";
import { countGroupMembers } from "./group-statistics.repository.js";

const searchText = z.string().trim().min(1).max(200).refine(v => !v.includes(String.fromCharCode(0)) && !/[\uD800-\uDFFF]/u.test(v));
const filters = { q: searchText.optional(), categoryId: communityIdSchema.optional(), areaId: communityIdSchema.optional() };
const publicQuery = communityPageQuerySchema.extend(filters);
const ownQuery = publicQuery.extend({ membershipStatus: z.enum(["ACTIVE", "PENDING"]).optional() });
type Mode = "PUBLIC" | "MINE" | "RECOMMENDED";
function enabled() {
  if (process.env.GROUP_MANAGEMENT_ENABLED !== "true" || !(
    ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
    (
      process.env.NODE_ENV === "production" &&
      process.env.PROD_COMMUNITY_READ_ENABLED === "true"
    )
  )) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
}
export async function discoverGroups(actor: CommunityActor, input: unknown, mode: Mode) {
  enabled(); requireGroupActor(actor);
  const q = ownQuery.parse(input);
  if (mode !== "MINE" && q.membershipStatus !== undefined) throw new CommunityError("INVALID_REQUEST_BODY");
  try {
    return await getPrismaClient().$transaction(async tx => {
      const uid = await groupSession(tx, actor);
      const literal = q.q?.replace(/[\\%_]/g, c => "\\" + c);
      const where: Prisma.community_groupsWhereInput = {
        status: "ACTIVE", deleted_at: null,
        users: { is: { status: "ACTIVE", deleted_at: null, email_verified_at: { not: null },
          user_blocks_user_blocks_blocker_idTousers: { none: { blocked_id: uid } },
          user_blocks_user_blocks_blocked_idTousers: { none: { blocker_id: uid } } } },
        ...(mode === "MINE" ? {
          group_members: { some: { user_id: uid, status: q.membershipStatus ?? { in: ["ACTIVE", "PENDING"] } } },
        } : {
          visibility: "PUBLIC", group_categories: { is: { is_active: true } },
          group_members: { none: { user_id: uid, status: { in: mode === "RECOMMENDED" ? ["BANNED", "ACTIVE", "PENDING"] : ["BANNED"] } } },
        }),
        ...(q.categoryId === undefined ? {} : { category_id: BigInt(q.categoryId) }),
        ...(q.areaId === undefined ? {} : { area_id: BigInt(q.areaId) }),
        ...(q.cursor === null ? {} : { id: { lt: BigInt(q.cursor) } }),
        ...(literal === undefined ? {} : { name: { contains: literal } }),
      };
      // Recommendations are deterministic discovery suggestions, not personal profiling.
      const rows = await tx.community_groups.findMany({ where, orderBy: { id: "desc" }, take: q.limit + 1,
        select: { id: true, name: true, description: true, visibility: true, join_policy: true, post_policy: true,
          category_id: true, area_id: true, created_at: true, avatar_id: true, cover_id: true,
          group_categories: { select: { name: true } },
          group_members: { where: { user_id: uid }, select: { role: true, status: true }, take: 1 },
        },
      });
      const page = rows.slice(0, q.limit);
      const visibleIds = page.filter(g => g.group_members[0]?.status !== "BANNED" &&
        (g.visibility === "PUBLIC" || g.group_members[0]?.status === "ACTIVE")).map(g => g.id);
      const counts = await countGroupMembers(tx, visibleIds);
      const items = page.map(g => {
        const m = g.group_members[0] ?? null;
        const active = m?.status === "ACTIVE";
        if (m?.status === "BANNED" || (mode !== "MINE" && g.visibility !== "PUBLIC") || (mode === "MINE" && !active && m?.status !== "PENDING")) throw new CommunityError("CONFLICT");
        const full = active || g.visibility === "PUBLIC";
        return { id: String(g.id), name: g.name, visibility: g.visibility, joinPolicy: g.join_policy,
          categoryId: String(g.category_id), categoryName: g.group_categories.name,
          avatarMediaId: full ? g.avatar_id?.toString() ?? null : null,
          coverMediaId: full ? g.cover_id?.toString() ?? null : null,
          memberCount: full ? counts.get(g.id) ?? 0 : null,
          description: full ? g.description : null, areaId: full ? g.area_id?.toString() ?? null : null,
          postPolicy: full ? g.post_policy : null, createdAt: full ? g.created_at.toISOString() : null,
          membership: m, canJoin: !active && m?.status !== "PENDING", canReadPosts: full && process.env.GROUP_POST_ENABLED === "true",
        };
      });
      await groupSession(tx, actor); enabled();
      return { items, nextCursor: rows.length > q.limit ? items[items.length - 1]!.id : null };
    }, { isolationLevel:
        process.env.NODE_ENV === "production"
          ? "RepeatableRead"
          : "Serializable" });
  } catch (error) { throw mapPostDatabaseError(error); }
}
