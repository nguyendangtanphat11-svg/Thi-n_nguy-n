
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";

import {
  requireGroupPostAccess,
  resolveGroupPostStatus,
} from "./group-post.authorization.js";

import { groupAccess } from "./group.authorization.js";
import {
  parseCreatePost,
  parseUpdatePost,
} from "../posts/post.validator.js";
import { requirePostWriteEnabled } from "../posts/post-write.config.js";

type Tx = Prisma.TransactionClient;

const postSelect = {
  id: true,
  group_id: true,
  author_id: true,
  category_id: true,
  title: true,
  content: true,
  area_id: true,
  status: true,
  created_at: true,
  updated_at: true,
} as const;

export type GroupPostRow = Prisma.postsGetPayload<{
  select: typeof postSelect;
}>;

export interface GroupPostPageQuery {
  limit: number;
  cursor: string | null;
}

function notFound(): never {
  throw new CommunityError("NOT_FOUND");
}

function conflict(): never {
  throw new CommunityError("CONFLICT");
}

function validatePage(query: GroupPostPageQuery) {
  if (
    !Number.isInteger(query.limit) ||
    query.limit < 1 ||
    query.limit > 100
  ) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }

  if (query.cursor !== null) {
    if (
      !/^[1-9][0-9]{0,19}$/.test(query.cursor) ||
      BigInt(query.cursor) > 18446744073709551615n
    ) {
      throw new CommunityError("INVALID_REQUEST_BODY");
    }
  }
}

function finishPage(
  rows: GroupPostRow[],
  limit: number,
) {
  const items = rows.slice(0, limit);

  return {
    items,
    nextCursor:
      rows.length > limit
        ? items[items.length - 1]!.id.toString()
        : null,
  };
}

async function validateReferences(
  tx: Tx,
  categoryId?: bigint,
  areaId?: bigint | null,
) {
  if (categoryId !== undefined) {
    const category = await tx.post_categories.findFirst({
      where: {
        id: categoryId,
        is_active: true,
      },
      select: { id: true },
    });

    if (!category) {
      throw new CommunityError("CATEGORY_UNAVAILABLE");
    }
  }

  if (areaId !== undefined && areaId !== null) {
    const area = await tx.administrative_areas.findFirst({
      where: {
        id: areaId,
        is_active: true,
      },
      select: { id: true },
    });

    if (!area) conflict();
  }
}

async function requireTextOnlyPost(
  tx: Tx,
  postId: bigint,
) {
  const count = await tx.post_media.count({
    where: { post_id: postId },
  });

  if (count !== 0) {
    throw new CommunityError("MEDIA_UNAVAILABLE");
  }
}

export const groupPostRepository = {

  async writeLog(
    tx: Tx,
    groupId: bigint,
    actorId: bigint,
    postId: bigint,
    action: string,
    details?: Prisma.InputJsonObject,
  ) {
    await tx.group_moderation_logs.create({
      data: {
        group_id: groupId,
        actor_id: actorId,
        target_type: "POST",
        target_id: postId,
        action,
        ...(details === undefined ? {} : { details }),
      },
      select: { id: true },
    });
  },

  // ==========================================
  // CREATE GROUP POST
  // ==========================================

  async createPost(
    tx: Tx,
    groupId: bigint,
    userId: bigint,
    input: unknown,
  ): Promise<GroupPostRow> {
    requirePostWriteEnabled();

    const access = await requireGroupPostAccess(
      tx,
      groupId,
      userId,
      "CREATE",
    );

    const data = parseCreatePost(input);

    // Media integration belongs to FE08.5.6.
    if ((data.mediaIds?.length ?? 0) > 0) {
      throw new CommunityError("MEDIA_UNAVAILABLE");
    }

    await validateReferences(
      tx,
      data.categoryId,
      data.areaId,
    );

    const status = resolveGroupPostStatus(access.owner ? "DIRECT" : access.postPolicy);

    const post = await tx.posts.create({
      data: {
        group_id: groupId,
        organization_id: null,
        author_id: userId,
        category_id: data.categoryId,
        title: data.title,
        content: data.content,
        area_id: data.areaId ?? null,
        status,
      },
      select: postSelect,
    });

    await this.writeLog(
      tx,
      groupId,
      userId,
      post.id,
      "CREATE_GROUP_POST",
      { status },
    );

    return post;
  },

  // ==========================================
  // FIND GROUP POST
  // ==========================================

  async findPost(
    tx: Tx,
    groupId: bigint,
    userId: bigint,
    postId: bigint,
  ): Promise<GroupPostRow> {
    await requireGroupPostAccess(
      tx,
      groupId,
      userId,
      "READ",
      postId,
    );

    const post = await tx.posts.findFirst({
      where: {
        id: postId,
        group_id: groupId,
        organization_id: null,
        deleted_at: null,
      },
      select: postSelect,
    });

    if (!post) return notFound();

    return post;
  },

  // ==========================================
  // GROUP FEED
  // ==========================================

  async listPosts(
    tx: Tx,
    groupId: bigint,
    userId: bigint,
    query: GroupPostPageQuery,
  ) {
    validatePage(query);

    const access = await groupAccess(
      tx,
      groupId,
      userId,
    );

    if (
      !access.active &&
      access.group.visibility !== "PUBLIC"
    ) {
      return notFound();
    }

    const rows = await tx.posts.findMany({
      where: {
        group_id: groupId,
        organization_id: null,
        deleted_at: null,
        status: "APPROVED",

        ...(query.cursor === null
          ? {}
          : { id: { lt: BigInt(query.cursor) } }),

        users: {
          is: {
            status: "ACTIVE",
            deleted_at: null,
            email_verified_at: { not: null },

            user_blocks_user_blocks_blocker_idTousers: {
              none: { blocked_id: userId },
            },

            user_blocks_user_blocks_blocked_idTousers: {
              none: { blocker_id: userId },
            },
          },
        },
      },

      select: postSelect,
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });

    if (rows.some(row => row.status !== "APPROVED")) {
      return conflict();
    }

    return finishPage(rows, query.limit);
  },

  // ==========================================
  // MY GROUP POSTS
  // ==========================================

  async listOwnPosts(
    tx: Tx,
    groupId: bigint,
    userId: bigint,
    query: GroupPostPageQuery,
  ) {
    validatePage(query);

    const access = await groupAccess(
      tx,
      groupId,
      userId,
    );

    if (!access.active) {
      throw new CommunityError("FORBIDDEN");
    }

    const rows = await tx.posts.findMany({
      where: {
        group_id: groupId,
        organization_id: null,
        author_id: userId,
        deleted_at: null,

        status: {
          in: [
            "PENDING",
            "APPROVED",
            "REJECTED",
            "HIDDEN",
          ],
        },

        ...(query.cursor === null
          ? {}
          : { id: { lt: BigInt(query.cursor) } }),
      },

      select: postSelect,
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });

    if (rows.some(row =>
      !["PENDING", "APPROVED", "REJECTED", "HIDDEN"]
        .includes(row.status)
    )) {
      return conflict();
    }

    return finishPage(rows, query.limit);
  },

  // ==========================================
  // UPDATE GROUP POST
  // ==========================================

  async updatePost(
    tx: Tx,
    groupId: bigint,
    userId: bigint,
    postId: bigint,
    input: unknown,
  ): Promise<GroupPostRow> {
    requirePostWriteEnabled();

    const access = await requireGroupPostAccess(
      tx,
      groupId,
      userId,
      "UPDATE",
      postId,
    );

    const current = access.post;

    if (!current) return notFound();

    const patch = parseUpdatePost(input);

    if (patch.mediaIds !== undefined) {
      throw new CommunityError("MEDIA_UNAVAILABLE");
    }

    await requireTextOnlyPost(tx, postId);

    await validateReferences(
      tx,
      patch.categoryId,
      patch.areaId,
    );

    const changed =
      (patch.title !== undefined &&
        patch.title !== current.title) ||
      (patch.content !== undefined &&
        patch.content !== current.content) ||
      (patch.categoryId !== undefined &&
        patch.categoryId !== current.category_id) ||
      (patch.areaId !== undefined &&
        patch.areaId !== current.area_id);

    if (!changed) {
      return this.findPost(
        tx,
        groupId,
        userId,
        postId,
      );
    }

    const status = current.status === "PENDING" ? "PENDING" : resolveGroupPostStatus(access.owner ? "DIRECT" : access.postPolicy);

    const result = await tx.posts.updateMany({
      where: {
        id: postId,
        group_id: groupId,
        organization_id: null,
        author_id: userId,
        deleted_at: null,
        status: current.status,
        updated_at: current.updated_at,
      },

      data: {
        ...(patch.title === undefined
          ? {}
          : { title: patch.title }),

        ...(patch.content === undefined
          ? {}
          : { content: patch.content }),

        ...(patch.categoryId === undefined
          ? {}
          : { category_id: patch.categoryId }),

        ...(patch.areaId === undefined
          ? {}
          : { area_id: patch.areaId }),

        status,
        updated_at: new Date(),
      },
    });

    if (result.count !== 1) conflict();

    await this.writeLog(
      tx,
      groupId,
      userId,
      postId,
      "UPDATE_GROUP_POST",
      {
        previousStatus: current.status,
        newStatus: status,
      },
    );

    return this.findPost(
      tx,
      groupId,
      userId,
      postId,
    );
  },

  // ==========================================
  // SOFT DELETE GROUP POST
  // ==========================================

  async deletePost(
    tx: Tx,
    groupId: bigint,
    userId: bigint,
    postId: bigint,
  ): Promise<void> {
    requirePostWriteEnabled();

    const access = await requireGroupPostAccess(
      tx,
      groupId,
      userId,
      "DELETE",
      postId,
    );

    if (!access.post) return notFound();

    const result = await tx.posts.updateMany({
      where: {
        id: postId,
        group_id: groupId,
        organization_id: null,
        author_id: userId,
        deleted_at: null,
        status: access.post.status,
        updated_at: access.post.updated_at,
      },

      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });

    if (result.count !== 1) conflict();

    await this.writeLog(
      tx,
      groupId,
      userId,
      postId,
      "DELETE_GROUP_POST",
      { previousStatus: access.post.status },
    );
  },

  // ==========================================
  // PENDING MODERATION QUEUE
  // ==========================================

  async listPendingPosts(
    tx: Tx,
    groupId: bigint,
    userId: bigint,
    query: GroupPostPageQuery,
  ) {
    validatePage(query);

    const access = await groupAccess(
      tx,
      groupId,
      userId,
    );

    const allowed = access.permissions.POST_MODERATE;

    if (!allowed) {
      throw new CommunityError("FORBIDDEN");
    }

    const rows = await tx.posts.findMany({
      where: {
        group_id: groupId,
        organization_id: null,
        deleted_at: null,
        status: "PENDING",
        author_id: { not: userId },

        users: {
          is: {
            status: "ACTIVE",
            deleted_at: null,
            email_verified_at: { not: null },
          },
        },

        ...(query.cursor === null
          ? {}
          : { id: { lt: BigInt(query.cursor) } }),
      },

      select: postSelect,
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });

    if (rows.some(row => row.status !== "PENDING")) {
      return conflict();
    }

    return finishPage(rows, query.limit);
  },
};
