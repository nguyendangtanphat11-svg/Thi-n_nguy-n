// QA-FEED-003-FIX.01

import { toCommunityPostMediaDto }
  from "../media/media.dto.js";

import { publicPostReadEnabled }
  from "./post-public-read.service.js";

// COMMUNITY CONNECT V1.2 — TASK 8.5.10
// Owner-only list. No write flags, public feed fallback, or filesystem reads.
import type { CommunityOwnPostListResponseDto } from "@community-connect/api-contracts";
import { requireCommunityViewer, canReadCommunityPost } from "../community/community-access.policy.js";
import { toCommunityPageDto } from "../community/community.dto.js";
import { attachSharedOriginal } from "./post-shared-read.service.js";
import type { CommunityActor } from "../community/community.types.js";
import { loadOwnPostAccessContext } from "./post.authorization.js";
import { toCommunityOwnPostDto, toCommunityPostFacts } from "./post.dto.js";
import { mapPostDatabaseError } from "./post-error.policy.js";
import { withPostRead } from "./post.repository.js";
import { parsePostListQuery } from "./post.validator.js";

export async function listOwnCommunityPosts(
  actor: CommunityActor,
  input: unknown,
): Promise<CommunityOwnPostListResponseDto> {
  const query = parsePostListQuery(input);
  try {
    return await withPostRead(async repo => {
      const context = await loadOwnPostAccessContext(repo, actor);
      const ownerId = requireCommunityViewer(context);
      const page = await repo.listOwnPosts(ownerId, query);
      // Map only after owner-scoped pagination. The mapper rechecks OWNER policy
      // and author profile visibility. No storage verification in a list query:
      // Approved attachments are projected using existing public read authorization.
      // GET /me/posts/:postId remains the verified metadata projection.
      const items = await Promise.all(
        page.items.map(async snapshot => {

          const dto = toCommunityOwnPostDto(
            context,
            snapshot,
            []
          );

          let media = dto.media;

          if (
            snapshot.post.status === "APPROVED" &&
            publicPostReadEnabled()
          ) {

            const publicPost = await repo.findPublicPost(
              snapshot.post.id
            );

            if (
              publicPost &&
              publicPost.authorAccount.id === ownerId
            ) {

              const scoped = {
                ...context,
                blockChecks: [
                  await repo.findBlockFacts(
                    ownerId,
                    publicPost.authorAccount.id
                  )
                ]
              };

              if (
                canReadCommunityPost(
                  scoped,
                  toCommunityPostFacts(publicPost),
                  "PUBLIC"
                )
              ) {

                const links =
                  await repo.listApprovedAttachments(
                    snapshot.post.id,
                    ownerId
                  );

                media = links.map(link =>
                  toCommunityPostMediaDto(
                    link.candidate.media.metadata,
                    link.candidate.sortOrder
                  )
                );

              }

            }

          }

          // Preserve shared-post projection.
          return attachSharedOriginal(
            repo,
            context,
            snapshot,
            {
              ...dto,
              media
            }
          );

        })
      );
      return toCommunityPageDto({ ...page, items }, dto => dto);
    });
  } catch (error: unknown) {
    throw mapPostDatabaseError(error);
  }
}
