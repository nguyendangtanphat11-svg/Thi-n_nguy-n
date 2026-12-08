// COMMUNITY CONNECT V1.2 — TASK 8.2.4
// Keyset pagination by the unique row ID in descending order.
// No database queries or permission decisions are made here.
import { COMMUNITY_ID_LIMITS, COMMUNITY_PAGINATION } from "./community.constants.js";
import type { CommunityPage, CommunityPageQuery } from "./community.types.js";
import { parseCommunityId } from "./community.validator.js";

export interface CommunityPageWindow {
  readonly take: number;
  readonly beforeId: bigint | null;
}

export function buildCommunityPageWindow(query: CommunityPageQuery): CommunityPageWindow {
  if (!Number.isInteger(query.limit) || query.limit < COMMUNITY_PAGINATION.MIN_LIMIT ||
      query.limit > COMMUNITY_PAGINATION.MAX_LIMIT) {
    throw new RangeError("Invalid community page limit.");
  }
  return {
    take: query.limit + 1,
    beforeId: query.cursor === null ? null : parseCommunityId(query.cursor),
  };
}

// Repository usage for a model whose pagination key is id:
// where: { AND: [authorizedWhere, businessFilters,
//   window.beforeId === null ? {} : { id: { lt: window.beforeId } }] },
// orderBy: { id: "desc" }, take: window.take.
// For user_profiles use user_id, or use another unique row key as applicable.
// A cursor does not authorize any row. Reapply ALL filters on every page.
// Do not look up the cursor row or rely on it still existing.
// This helper is not for relevance-ranked or non-ID ordering.
export function finishCommunityPage<T>(
  rows: readonly T[],
  query: CommunityPageQuery,
  getId: (row: T) => bigint,
): CommunityPage<T> {
  const window = buildCommunityPageWindow(query);
  if (rows.length > window.take) throw new RangeError("Unexpected community page size.");

  let previous = window.beforeId;
  const ids: bigint[] = [];
  for (const row of rows) {
    const id = getId(row);
    if (typeof id !== "bigint" || id < COMMUNITY_ID_LIMITS.MIN || id > COMMUNITY_ID_LIMITS.MAX ||
        (previous !== null && id >= previous)) {
      throw new RangeError("Invalid community page order or identifier.");
    }
    ids.push(id);
    previous = id;
  }

  const items = rows.slice(0, query.limit);
  const lastId = ids[items.length - 1];
  return {
    items,
    nextCursor: rows.length > query.limit && lastId !== undefined ? lastId.toString() : null,
  };
}
