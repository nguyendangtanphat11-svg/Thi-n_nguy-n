import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";
import { requireMediaUploadEnabled } from "../media/media-write.config.js";
import { groupAccess, groupSession, requireGroupActor } from "./group.authorization.js";

export type GroupMediaAccessMode = "READ" | "WRITE";
export type GroupMediaAccess = Awaited<ReturnType<typeof groupAccess>>;
export type GroupMediaContext = Readonly<{
  userId: bigint;
  access: GroupMediaAccess;
}>;

export function requireGroupMediaEnabled(): void {
  if (process.env.GROUP_MANAGEMENT_ENABLED !== "true" ||
      !(
      ["development", "test"].includes(process.env.NODE_ENV ?? "") ||
      (
        process.env.NODE_ENV === "production" &&
        process.env.PROD_COMMUNITY_READ_ENABLED === "true" &&
        process.env.PROD_GROUP_MEDIA_ENABLED === "true"
      )
    )) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}

export function requireGroupMediaWriteEnabled(): void {

  if (
    process.env.NODE_ENV === "production" &&
    (
      process.env.PROD_GROUP_ADMIN_ENABLED !== "true" ||
      process.env.PROD_R2_READ_ENABLED !== "true" ||
      process.env.PROD_R2_WRITE_ENABLED !== "true" ||
      process.env.PROD_MEDIA_UPLOAD_ENABLED !== "true"
    )
  ) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }

  requireGroupMediaEnabled();
  requireMediaUploadEnabled();
}

export function assertGroupMediaReadAccess(access: GroupMediaAccess): void {
  if (access.group.status !== "ACTIVE" || access.group.deleted_at !== null ||
      access.member?.status === "BANNED") {
    throw new CommunityError("NOT_FOUND");
  }
  if (access.group.visibility === "PRIVATE" && !access.active) {
    throw new CommunityError("NOT_FOUND");
  }
}

export function assertGroupMediaWriteAccess(access: GroupMediaAccess): void {
  assertGroupMediaReadAccess(access);
  if (!access.active || !access.permissions.SETTINGS_MANAGE) {
    throw new CommunityError("FORBIDDEN");
  }
}

async function resolveGroupMediaContext(
  tx: Prisma.TransactionClient,
  actor: CommunityActor,
  groupId: bigint,
  mode: GroupMediaAccessMode,
): Promise<GroupMediaContext> {
  requireGroupMediaEnabled();
  if (mode === "WRITE") requireGroupMediaWriteEnabled();
  const userId = await groupSession(tx, actor);
  const access = await groupAccess(tx, groupId, userId);
  if (mode === "WRITE") assertGroupMediaWriteAccess(access);
  else assertGroupMediaReadAccess(access);
  return Object.freeze({ userId, access });
}

// DB operations only. Storage reads and decoding must stay outside this transaction.
export async function withGroupMediaAccess<T>(
  actor: CommunityActor,
  groupId: bigint,
  mode: GroupMediaAccessMode,
  work: (tx: Prisma.TransactionClient, context: GroupMediaContext) => Promise<T>,
): Promise<T> {
  requireGroupMediaEnabled();
  requireGroupActor(actor);
  if (mode === "WRITE") requireGroupMediaWriteEnabled();
  return getPrismaClient().$transaction(async (tx) => {
    const context = await resolveGroupMediaContext(tx, actor, groupId, mode);
    const result = await work(tx, context);
    const current = await resolveGroupMediaContext(tx, actor, groupId, mode);
    if (current.userId !== context.userId) throw new CommunityError("FORBIDDEN");
    return result;
  }, { isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable" });
}
