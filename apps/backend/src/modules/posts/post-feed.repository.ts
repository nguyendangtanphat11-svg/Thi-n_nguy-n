// COMMUNITY CONNECT V1.2 — TASK 8.5.9
// Explicit closed query boundary under B03. No approved public post states.
// Do not replace this with a broad findMany or derive visibility from input.
import { finishCommunityPage } from "../community/community-pagination.js";
import { toCommunityIdDto } from "../community/community.dto.js";
import type { CommunityPage } from "../community/community.types.js";
import type { PostListQuery, PostSnapshot } from "./post.types.js";

export function listClosedPublicFeed(query: PostListQuery): CommunityPage<PostSnapshot> {
  // Validate normalized optional filters at the data boundary as well.
  if (query.categoryId !== undefined) toCommunityIdDto(query.categoryId);
  if (query.areaId !== undefined) toCommunityIdDto(query.areaId);
  // finishCommunityPage validates limit/cursor through buildCommunityPageWindow.
  // No post or media query is made, including for a valid nonempty cursor.
  return finishCommunityPage<PostSnapshot>([], query, item => item.post.id);
}
