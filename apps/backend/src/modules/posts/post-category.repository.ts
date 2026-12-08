// COMMUNITY CONNECT V1.2 — TASK 8.5.1
// Internal read-only repository. Never seed or mutate category records here.
import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { COMMUNITY_ID_LIMITS } from "../community/community.constants.js";
import type { CommunityAccountFacts } from "../community/community-access.policy.js";
import { buildCommunityPageWindow } from "../community/community-pagination.js";
import type { CommunityPageQuery } from "../community/community.types.js";
import type { PostCategoryRow } from "./post-category.types.js";

type CategoryDb = Pick<Prisma.TransactionClient, "post_categories">;
type CategoryReadDb = CategoryDb & Pick<Prisma.TransactionClient, "users">;
const categorySelect = { id: true, name: true, description: true, is_active: true } as const;

function assertId(id: bigint): void {
  if (typeof id !== "bigint" || id < COMMUNITY_ID_LIMITS.MIN || id > COMMUNITY_ID_LIMITS.MAX) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }
}

// Future post writes must call this inside their own write transaction.
// This is a category availability check, not a permission grant.
export async function requireActivePostCategory(
  db: CategoryDb,
  categoryId: bigint,
): Promise<PostCategoryRow> {
  assertId(categoryId);
  const row = await db.post_categories.findFirst({
    where: { id: categoryId, is_active: true },
    select: categorySelect,
  });
  if (row === null || row.is_active !== true) {
    throw new CommunityError("CATEGORY_UNAVAILABLE");
  }
  return row;
}

function createCategoryReadRepository(db: CategoryReadDb) {
  return Object.freeze({
    async findAccount(userId: bigint): Promise<CommunityAccountFacts | null> {
      assertId(userId);
      const row = await db.users.findUnique({
        where: { id: userId },
        select: { id: true, status: true, deleted_at: true },
      });
      return row === null ? null : {
        id: row.id, status: row.status, deletedAt: row.deleted_at,
      };
    },
    async listActiveCategories(query: CommunityPageQuery): Promise<PostCategoryRow[]> {
      const window = buildCommunityPageWindow(query);
      return db.post_categories.findMany({
        where: {
          is_active: true,
          ...(window.beforeId === null ? {} : { id: { lt: window.beforeId } }),
        },
        select: categorySelect,
        orderBy: { id: "desc" },
        take: window.take,
      });
    },
  });
}

export type PostCategoryReadRepository = ReturnType<typeof createCategoryReadRepository>;

export function withPostCategoryRead<T>(
  work: (repo: PostCategoryReadRepository) => Promise<T>,
): Promise<T> {
  return getPrismaClient().$transaction(
    tx => work(createCategoryReadRepository(tx)),
    { isolationLevel: "RepeatableRead" },
  );
}
