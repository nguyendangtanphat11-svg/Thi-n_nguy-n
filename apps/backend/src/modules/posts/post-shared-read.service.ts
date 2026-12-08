// SHARE.07 — one-level original projection; all reads use the caller's transaction.
import type { CommunityPostDto, CommunitySharedPostDto } from "@community-connect/api-contracts";
import { canReadCommunityPost, getCommunityViewerId } from "../community/community-access.policy.js";
import type { CommunityAccessContext } from "../community/community-access.policy.js";
import { toCommunityPostMediaDto } from "../media/media.dto.js";
import { toCommunityPublicPostDto, toCommunityPostFacts } from "./post.dto.js";
import type { PostReadRepository } from "./post.repository.js";
import type { PostSnapshot } from "./post.types.js";

async function readSharedOriginal(repo: PostReadRepository, context: CommunityAccessContext,
  wrapper: PostSnapshot): Promise<CommunitySharedPostDto> {
  const originalId = wrapper.post.shared_post_id;
  const unavailable = { state: "UNAVAILABLE" } as const;
  if (originalId === null || originalId === wrapper.post.id) return unavailable;
  // Same public predicate as normal post detail: active author/category,
  // APPROVED, not deleted, no group or organization, no owner-only fallback.
  const original = await repo.findPublicPost(originalId);
  if (!original || original.post.id !== originalId || original.post.shared_post_id !== null) return unavailable;
  const viewer = getCommunityViewerId(context);
  const scoped = { ...context, blockChecks: viewer === null ? [] :
    [await repo.findBlockFacts(viewer, original.authorAccount.id)] };
  if (!canReadCommunityPost(scoped, toCommunityPostFacts(original), "PUBLIC")) return unavailable;
  const dto = toCommunityPublicPostDto(scoped, original);
  const links = await repo.listApprovedAttachments(originalId, original.authorAccount.id);
  // Explicit projection: no recursive DTO, no storage paths, no private IDs.
  return { state: "AVAILABLE", post: { id: dto.id, author: dto.author, category: dto.category,
    title: dto.title, content: dto.content, areaId: dto.areaId, createdAt: dto.createdAt, updatedAt: dto.updatedAt,
    media: links.map(x => toCommunityPostMediaDto(x.candidate.media.metadata, x.candidate.sortOrder)) } };
}

// Call only after the outer public/owner projection has authorized the wrapper.
export async function attachSharedOriginal<T extends CommunityPostDto>(repo: PostReadRepository,
  context: CommunityAccessContext, wrapper: PostSnapshot, dto: T): Promise<T> {
  if (wrapper.post.shared_post_id === null) return dto;
  return { ...dto, sharedPost: await readSharedOriginal(repo, context, wrapper) };
}
