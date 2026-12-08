// COMMUNITY CONNECT V1.2 — D08.6
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityCommentFacts, CommunityPostFacts } from "../community/community-access.policy.js";
import { loadInteractionPost } from "../interactions/interaction-target.repository.js";
import type { ReportTarget } from "./report.types.js";
const MAX_ANCESTORS = 64;
const commentSelect = { id: true, post_id: true, parent_id: true, author_id: true,
  status: true, deleted_at: true, users: { select: { id: true, status: true, deleted_at: true } } } as const;
async function findComment(tx: Prisma.TransactionClient, id: bigint): Promise<CommunityCommentFacts> {
  const row = await tx.comments.findUnique({ where: { id }, select: commentSelect });
  if (row === null || row.id !== id || row.author_id !== row.users.id) throw new CommunityError("NOT_FOUND");
  return { id: row.id, postId: row.post_id, parentId: row.parent_id,
    author: { id: row.users.id, status: row.users.status, deletedAt: row.users.deleted_at },
    status: row.status, deletedAt: row.deleted_at };
}
export async function loadReportTarget(tx: Prisma.TransactionClient, target: ReportTarget): Promise<Readonly<{
  post: CommunityPostFacts; comment: CommunityCommentFacts | null; ancestors: readonly CommunityCommentFacts[];
}>> {
  if (target.kind === "POST") {
    const post = await loadInteractionPost(tx, target.id);
    if (post === null) throw new CommunityError("NOT_FOUND");
    return { post, comment: null, ancestors: [] };
  }
  if (target.kind !== "COMMENT") throw new CommunityError("INVALID_REQUEST_BODY");
  const comment = await findComment(tx, target.id);
  const post = await loadInteractionPost(tx, comment.postId);
  if (post === null) throw new CommunityError("NOT_FOUND");
  const ancestors: CommunityCommentFacts[] = [];
  const seen = new Set<bigint>([comment.id]);
  let next = comment.parentId;
  while (next !== null) {
    if (seen.has(next) || ancestors.length >= MAX_ANCESTORS) throw new CommunityError("NOT_FOUND");
    const parent = await findComment(tx, next);
    if (parent.postId !== post.id) throw new CommunityError("NOT_FOUND");
    seen.add(next); ancestors.push(parent); next = parent.parentId;
  }
  return { post, comment, ancestors };
}
