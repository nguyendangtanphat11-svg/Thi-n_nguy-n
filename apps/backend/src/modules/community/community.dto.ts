// COMMUNITY CONNECT V1.2 — TASK 8.2.9
// Explicit output serialization, NOT resource authorization.
// Services must authorize and filter every source row/field before mapping.
import type {
  CommunityIdDto,
  CommunityDateTimeDto,
  CommunityPageResponseDto,
  CommunityPostCategoryDto,
} from "@community-connect/api-contracts";
import { COMMUNITY_ID_LIMITS } from "./community.constants.js";
import type { CommunityPage } from "./community.types.js";

export function toCommunityIdDto(value: bigint): CommunityIdDto {
  if (typeof value !== "bigint" || value < COMMUNITY_ID_LIMITS.MIN || value > COMMUNITY_ID_LIMITS.MAX) {
    throw new RangeError("Invalid internal community ID.");
  }
  return value.toString();
}

export function toNullableCommunityIdDto(value: bigint | null): CommunityIdDto | null {
  return value === null ? null : toCommunityIdDto(value);
}

// Unlike IDs, unsigned byte counts can legitimately be zero.
export function toCommunityUnsignedBigIntDto(value: bigint): string {
  if (typeof value !== "bigint" || value < 0n || value > COMMUNITY_ID_LIMITS.MAX) {
    throw new RangeError("Invalid internal unsigned bigint.");
  }
  return value.toString();
}

export function toCommunityDateTimeDto(value: Date): CommunityDateTimeDto {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new RangeError("Invalid internal community timestamp.");
  }
  return value.toISOString();
}

export function toNullableCommunityDateTimeDto(value: Date | null): CommunityDateTimeDto | null {
  return value === null ? null : toCommunityDateTimeDto(value);
}

// Counts use JSON numbers in the current contracts; never silently truncate.
export function toCommunityCountDto(value: number | bigint): number {
  if (typeof value === "bigint" && (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER))) {
    throw new RangeError("Invalid internal community count.");
  }
  const count = typeof value === "bigint" ? Number(value) : value;
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("Invalid internal community count.");
  return count;
}

// Only use with an already-authorized page from finishCommunityPage().
// The mapper must explicitly project safe fields; do not return raw ORM rows.
export function toCommunityPageDto<T, Dto>(
  page: CommunityPage<T>,
  mapAuthorizedItem: (item: T) => Dto,
): CommunityPageResponseDto<Dto> {
  const cursor = page.nextCursor;
  if (cursor !== null) {
    if (typeof cursor !== "string" || cursor.length > COMMUNITY_ID_LIMITS.MAX_DIGITS ||
        !/^[1-9][0-9]*(?![\s\S])/.test(cursor)) throw new RangeError("Invalid internal community cursor.");
    toCommunityIdDto(BigInt(cursor));
    if (page.items.length === 0) throw new RangeError("Invalid empty community page cursor.");
  }
  return { items: page.items.map(mapAuthorizedItem), nextCursor: cursor };
}

export interface CommunityCategoryProjection {
  readonly id: bigint;
  readonly name: string;
  readonly description: string | null;
}

// Example domain projection; caller must filter category availability first.
export function toCommunityPostCategoryDto(row: CommunityCategoryProjection): CommunityPostCategoryDto {
  return { id: toCommunityIdDto(row.id), name: row.name, description: row.description };
}
