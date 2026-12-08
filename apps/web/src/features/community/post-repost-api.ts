// SHARE.06 — API adapter only; not wired into any UI until SHARE.08/09.
import type { CommunityCreateRepostRequestDto, CommunityRepostResponseDto } from '@community-connect/api-contracts';
import { isId, request } from './workspace-api';
import { createInvalidResponseError } from '../../services/api-error';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

export async function repostCommunityPost(scope: string, postId: string,
  caption = '', signal?: AbortSignal): Promise<CommunityRepostResponseDto> {
  if (!isId(postId)) throw createInvalidResponseError();
  const trimmed = caption.trim();
  const body: CommunityCreateRepostRequestDto = trimmed === '' ? {} : { caption: trimmed };
  const value = await request(`/posts/${postId}/reposts`, scope, 'POST', body, signal);
  if (!record(value) || !isId(value.id) || !isId(value.sharedPostId) ||
      value.id === value.sharedPostId || value.id === postId ||
      value.status !== 'APPROVED' || !isIsoDate(value.createdAt)) {
    throw createInvalidResponseError();
  }
  return { id: value.id, sharedPostId: value.sharedPostId,
    status: value.status, createdAt: value.createdAt };
}

// SHARE.09A — caption-only owner edit, with stale-revision protection.
export async function editCommunityRepost(scope:string, postId:string, caption:string,
  expectedUpdatedAt:string, expectedCaption:string):Promise<void> {
  if (!isId(postId) || !isIsoDate(expectedUpdatedAt)) throw createInvalidResponseError();
  const result=await request(`/me/posts/${postId}/repost`,scope,'PATCH',
    {caption:caption.trim(),expectedUpdatedAt,expectedCaption});
  if(result!==undefined) throw createInvalidResponseError();
}
