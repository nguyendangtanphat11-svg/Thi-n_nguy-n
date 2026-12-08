import type { Prisma } from "../../generated/prisma/client.js";
export const groupSelect = { id:true, avatar_id:true, cover_id:true, name:true, description:true, category_id:true, area_id:true, visibility:true, join_policy:true, post_policy:true, status:true, created_at:true, updated_at:true } as const;
type Group = Prisma.community_groupsGetPayload<{select:typeof groupSelect}>;
export function groupDto(g: Group, full: boolean) {
  return { id:String(g.id), name:g.name, categoryId:String(g.category_id), visibility:g.visibility, joinPolicy:g.join_policy, ...(full ? { avatarMediaId:g.avatar_id?.toString() ?? null, coverMediaId:g.cover_id?.toString() ?? null, description:g.description, areaId:g.area_id?.toString() ?? null, postPolicy:g.post_policy, status:g.status, createdAt:g.created_at.toISOString(), updatedAt:g.updated_at.toISOString() } : {}) };
}
export function ruleDto(r: {id:bigint; title:string; content:string; sort_order:number}) { return {id:String(r.id), title:r.title, content:r.content, sortOrder:r.sort_order}; }
