import type { CommunitySearchResponseDto } from "@community-connect/api-contracts";
import type { CommunityActor } from "../community/community.types.js";
import { communitySearchQuerySchema } from "../community/community.validator.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { readPublicFeed } from "../posts/post-public-read.service.js";
import { withUserProfileRead } from "../users/user-profile.repository.js";
import { loadUserProfileAccessContext } from "../users/user-profile.service.js";
import { requireProfileOperation, runProfileOperation } from "../users/user-profile-security.policy.js";

export async function searchCommunity(actor: CommunityActor, input: unknown): Promise<CommunitySearchResponseDto> {
  const query = communitySearchQuerySchema.parse(input);
  if (query.kind === "POST") {
    const page = await readPublicFeed(actor, {limit:query.limit,cursor:query.cursor}, query.q);
    return {items:page.items.map(post=>({kind:"POST" as const,post})),nextCursor:page.nextCursor};
  }
  return runProfileOperation(actor, () => withUserProfileRead(async repo => {
    const context = await loadUserProfileAccessContext(repo, actor);
    const viewerId = requireProfileOperation(context, "PUBLIC_READ");
    const window = buildCommunityPageWindow(query);
    const rows = await repo.searchPublicDisplayNames(query.q, viewerId, window.beforeId, window.take);
    const page = finishCommunityPage(rows, query, row => row.user_id);
    return { items: page.items.map(row => ({
      kind: "USER" as const, user: { userId: row.user_id.toString(), displayName: row.display_name, avatarMediaId: null },
    })), nextCursor: page.nextCursor };
  }));
}
