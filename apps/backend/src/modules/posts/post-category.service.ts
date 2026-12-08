// COMMUNITY CONNECT V1.2 — TASK 8.5.1 / 8.5.11
import type { CommunityPostCategoryListResponseDto } from "@community-connect/api-contracts";
import { AuthError } from "../../errors/auth.error.js";
import { getCommunityViewerId } from "../community/community-access.policy.js";
import { toCommunityPageDto, toCommunityPostCategoryDto } from "../community/community.dto.js";
import { finishCommunityPage } from "../community/community-pagination.js";
import type { CommunityActor } from "../community/community.types.js";
import { communityIdSchema, communityPageQuerySchema } from "../community/community.validator.js";
import { withPostCategoryRead } from "./post-category.repository.js";
import { mapPostDatabaseError } from "./post-error.policy.js";

function principalId(actor: CommunityActor): bigint | null {
  if (actor.kind === "GUEST") return null;
  if (actor.kind === "AUTHENTICATED") {
    const parsed = communityIdSchema.safeParse(actor.principal.user.id);
    if (parsed.success) return BigInt(parsed.data);
  }
  throw new AuthError("INVALID_ACCESS_TOKEN", 401, "Phiên xác thực không hợp lệ hoặc đã hết hạn.");
}

// Input remains the raw HTTP-shaped query, including string limit/cursor.
// Public taxonomy does not grant permission to read or write any post.
export async function listPostCategories(
  actor: CommunityActor,
  input: unknown,
): Promise<CommunityPostCategoryListResponseDto> {
  const query = communityPageQuerySchema.parse(input);
  const userId = principalId(actor);
  try {
    return await withPostCategoryRead(async repo => {
      const viewerAccount = userId === null ? null : await repo.findAccount(userId);
      getCommunityViewerId({ actor, viewerAccount, blockChecks: [] });
      const rows = await repo.listActiveCategories(query);
      if (rows.some(row => row.is_active !== true)) {
        throw new Error("Unexpected inactive post category projection.");
      }
      return toCommunityPageDto(
        finishCommunityPage(rows, query, row => row.id),
        toCommunityPostCategoryDto,
      );
    });
  } catch (error: unknown) {
    throw mapPostDatabaseError(error);
  }
}
