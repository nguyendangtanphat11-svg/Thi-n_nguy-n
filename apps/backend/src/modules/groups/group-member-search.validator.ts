import { z } from "zod";
import { communityPageQuerySchema } from "../community/community.validator.js";
export const groupMemberSearchQuery = communityPageQuerySchema.extend({
  q: z.string().trim().min(1).max(200).refine(v => !v.includes(String.fromCharCode(0)) && !/[\uD800-\uDFFF]/u.test(v)).optional(),
  role: z.enum(["OWNER", "ADMIN", "MODERATOR", "MEMBER"]).optional(),
});
export type GroupMemberSearch = Pick<z.output<typeof groupMemberSearchQuery>, "q" | "role">;
