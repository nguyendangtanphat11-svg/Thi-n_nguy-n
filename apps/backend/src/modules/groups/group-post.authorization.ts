
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";

import {
  groupAccess,
  groupSession,
  requireGroupPermission,
  requireGroupActor,
} from "./group.authorization.js";

export type GroupPostAction =
  | "READ"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "INTERACT"
  | "MODERATE";

export function requireGroupPostEnabled(): void {
  if (
    process.env.GROUP_MANAGEMENT_ENABLED !== "true" ||
    process.env.GROUP_POST_ENABLED !== "true" ||
    !(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_POST_ENABLED === "true"
      )
    )
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

export function withGroupPostTransaction<T>(
  actor: CommunityActor,
  work: (
    tx: Prisma.TransactionClient,
    userId: bigint
  ) => Promise<T>,
): Promise<T> {
  requireGroupPostEnabled();
  requireGroupActor(actor);

  return getPrismaClient().$transaction(
    async tx => {
      const userId = await groupSession(tx, actor);

      const result = await work(tx, userId);

      requireGroupPostEnabled();
      await groupSession(tx, actor);

      return result;
    },
    { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" },
  );
}

import { getPrismaClient } from "../../config/prisma.js";

export async function requireGroupPostAccess(
  tx: Prisma.TransactionClient,
  groupId: bigint,
  userId: bigint,
  action: GroupPostAction,
  postId?: bigint,
) {
  requireGroupPostEnabled();

  const access = await groupAccess(
    tx,
    groupId,
    userId,
  );

  const canModerate = access.permissions.POST_MODERATE;

  if (
    action === "READ" &&
    !access.active &&
    access.group.visibility !== "PUBLIC"
  ) {
    throw new CommunityError("NOT_FOUND");
  }

  if (action !== "READ" && !access.active) {
    throw new CommunityError("FORBIDDEN");
  }

  if (action === "MODERATE" && !canModerate) {
    throw new CommunityError("FORBIDDEN");
  }

  if (action === "CREATE" || action === "UPDATE") requireGroupPermission(access,"POST_CREATE");

  if (action === "CREATE") {
    if (postId !== undefined) {
      throw new CommunityError("INVALID_REQUEST_BODY");
    }

    return {
      ...access,
      post: null,
      canModerate,
      isAuthor: false,
    };
  }

  if (postId === undefined) {
    throw new CommunityError("INVALID_REQUEST_BODY");
  }

  const post = await tx.posts.findFirst({
    where: {
      id: postId,
      group_id: groupId,
      organization_id: null,
      deleted_at: null,
      users: {
        is: {
          status: "ACTIVE",
          deleted_at: null,
          email_verified_at: { not: null },
        },
      },
    },
  });

  if (!post) {
    throw new CommunityError("NOT_FOUND");
  }

  if (
    !["PENDING", "APPROVED", "REJECTED", "HIDDEN"]
      .includes(post.status)
  ) {
    throw new CommunityError("NOT_FOUND");
  }

  const isAuthor = post.author_id === userId;

  if (!isAuthor && action !== "MODERATE") {
    const blocked = await tx.user_blocks.findFirst({
      where: {
        OR: [
          {
            blocker_id: userId,
            blocked_id: post.author_id,
          },
          {
            blocker_id: post.author_id,
            blocked_id: userId,
          },
        ],
      },
      select: { id: true },
    });

    if (blocked) {
      throw new CommunityError("NOT_FOUND");
    }
  }

  switch (action) {
    case "READ":
      if (
        post.status !== "APPROVED" &&
        !(access.active && isAuthor)
      ) {
        throw new CommunityError("NOT_FOUND");
      }
      break;

    case "UPDATE":
      if (!isAuthor) {
        throw new CommunityError("FORBIDDEN");
      }

      if (
        post.status === "HIDDEN" ||
        post.status === "REJECTED"
      ) {
        throw new CommunityError("CONFLICT");
      }
      break;

    case "DELETE":
      if (!isAuthor) {
        throw new CommunityError("FORBIDDEN");
      }
      break;

    case "INTERACT":
      if (post.status !== "APPROVED") {
        throw new CommunityError("NOT_FOUND");
      }
      break;

    case "MODERATE":
      if (!canModerate || isAuthor) {
        throw new CommunityError("FORBIDDEN");
      }
      break;
  }

  return {
    ...access,
    post,
    canModerate,
    isAuthor,
  };
}

export function resolveGroupPostStatus(
  policy: "DIRECT" | "REVIEW_REQUIRED",
): "APPROVED" | "PENDING" {
  switch (policy) {
    case "DIRECT":
      return "APPROVED";

    case "REVIEW_REQUIRED":
      return "PENDING";

    default:
      throw new CommunityError("CONFLICT");
  }
}
