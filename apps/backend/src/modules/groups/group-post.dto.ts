import type { GroupMemberIdentity } from "./group-member-identity.service.js";
import type { GroupMediaDto } from "./group-post-media.service.js";
import type { GroupPostRow } from "./group-post.repository.js";

export type GroupPostStatus = "PENDING" | "APPROVED" | "REJECTED" | "HIDDEN";
export interface GroupPostDto {
  id: string;
  groupId: string;
  authorId: string;
  authorIdentity?: GroupMemberIdentity | null;
  categoryId: string;
  title: string;
  content: string;
  areaId: string | null;
  status: GroupPostStatus;
  media: GroupMediaDto[];
  controls?: {pinned:boolean;featured:boolean;commentsLocked:boolean;canPin:boolean;canFeature:boolean;canLock:boolean} | undefined;
  canEdit: boolean;
  canDelete: boolean;
  canInteract: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface GroupPostPageDto {
  items: GroupPostDto[];
  nextCursor: string | null;
}
export interface GroupPostViewer {
  userId: bigint;
  active: boolean;
}
function parseStatus(status: string): GroupPostStatus {
  switch (status) {
    case "PENDING":
    case "APPROVED":
    case "REJECTED":
    case "HIDDEN":
      return status;
    default: throw new Error("Invalid group post status.");
  }
}
export function toGroupPostDto(row: GroupPostRow, viewer: GroupPostViewer, media: GroupMediaDto[] = []): GroupPostDto {
  if (row.group_id === null) throw new Error("Invalid group post projection.");
  const status = parseStatus(row.status);
  const isAuthor = row.author_id === viewer.userId;
  return {
    id: row.id.toString(), groupId: row.group_id.toString(),
    authorId: row.author_id.toString(), categoryId: row.category_id.toString(),
    title: row.title, content: row.content, areaId: row.area_id?.toString() ?? null,
    status, media,
    canEdit: viewer.active && isAuthor && (status === "PENDING" || status === "APPROVED"),
    canDelete: viewer.active && isAuthor,
    canInteract: false,
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  };
}
export function toGroupPostPageDto(page: { items: readonly GroupPostRow[]; nextCursor: string | null }, viewer: GroupPostViewer): GroupPostPageDto {
  return { items: page.items.map(row => toGroupPostDto(row, viewer)), nextCursor: page.nextCursor };
}
