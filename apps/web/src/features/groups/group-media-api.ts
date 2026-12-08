import { request, isId } from '../community/workspace-api';
import { sessionManager } from '../auth/session-manager';
import { ApiError, createInvalidResponseError } from '../../services/api-error';
import { prepareProfileImage } from '../community/prepare-profile-image';
import type { ProfileCrop } from '../community/profile-crop';

export type GroupMediaSlot = 'avatar' | 'cover';
export type GroupMediaLinks = Readonly<{
  avatarMediaId: string | null;
  coverMediaId: string | null;
}>;

const MiB = 1024 * 1024;
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
function invalid(): never { throw createInvalidResponseError(); }
function id(v: unknown): string { return isId(v) ? v : invalid(); }
function slot(v: unknown): GroupMediaSlot {
  return v === 'avatar' || v === 'cover' ? v : invalid();
}
function maxBytes(s: GroupMediaSlot): number { return (s === 'avatar' ? 2 : 5) * MiB; }
function scopeCheck(scope: string): void {
  const auth = sessionManager.getSnapshot().auth;
  if (!scope || auth.status !== 'authenticated' || auth.sessionId !== scope || auth.roles.includes('ADMIN')) {
    throw new ApiError({ status: 403, code: 'SESSION_CHANGED', message: 'Phiên cộng đồng không còn hợp lệ.' });
  }
}
function checkAbort(signal?: AbortSignal): void { signal?.throwIfAborted(); }
async function call(scope: string, path: string, method: 'GET' | 'POST' | 'PATCH', body?: object, signal?: AbortSignal): Promise<unknown> {
  scopeCheck(scope); checkAbort(signal);
  const result = await request(path, scope, method, body, signal);
  scopeCheck(scope); checkAbort(signal);
  return result;
}
function mediaPath(groupId: string, s: GroupMediaSlot): string {
  return `/groups/${id(groupId)}/media/${slot(s)}`;
}
function checkFile(s: GroupMediaSlot, file: File): void {
  if ((file.type !== 'image/jpeg' && file.type !== 'image/png') || file.size < 1 || file.size > maxBytes(s)) {
    throw new ApiError({ status: null, code: 'INVALID_GROUP_IMAGE', message: `Chọn ảnh JPEG hoặc PNG, dung lượng tối đa ${s === 'avatar' ? 2 : 5} MiB.` });
  }
}
function links(v: unknown): GroupMediaLinks {
  if (!record(v) || !(v.avatarMediaId === null || isId(v.avatarMediaId)) ||
      !(v.coverMediaId === null || isId(v.coverMediaId)) ||
      (v.avatarMediaId !== null && v.avatarMediaId === v.coverMediaId)) return invalid();
  return { avatarMediaId: v.avatarMediaId, coverMediaId: v.coverMediaId };
}
function imageSource(v: unknown, s: GroupMediaSlot): string {
  if (!record(v) || (v.mimeType !== 'image/jpeg' && v.mimeType !== 'image/png') || typeof v.imageBase64 !== 'string') return invalid();
  const b64 = v.imageBase64;
  // Bounded canonical base64, with a decoded-size check for the selected slot.
  if (!b64.length || b64.length > 4 * Math.ceil(maxBytes(s) / 3) || b64.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return invalid();
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  const size = b64.length / 4 * 3 - padding;
  if (size < 1 || size > maxBytes(s)) return invalid();
  // Check canonical padding bits without decoding the entire payload.
  const tail = b64.slice(-4);
  try {
    if (btoa(atob(tail)) !== tail) return invalid();
    const prefix = atob(b64.slice(0, 12));
    if (v.mimeType === 'image/png' ? !prefix.startsWith('\x89PNG\r\n\x1a\n') : !prefix.startsWith('\xff\xd8\xff')) return invalid();
  } catch { return invalid(); }
  return `data:${v.mimeType};base64,${b64}`;
}

// The UI prepares the selected file once and previews the same File it uploads.
// Browser checks are UX only; the backend remains authoritative.
export const groupMediaApi = {
  async prepare(scope: string, s: GroupMediaSlot, file: File, crop?: ProfileCrop, signal?: AbortSignal): Promise<File> {
    scopeCheck(scope); checkAbort(signal); slot(s); checkFile(s, file);
    const prepared = await prepareProfileImage(file, s, crop);
    scopeCheck(scope); checkAbort(signal); checkFile(s, prepared);
    return prepared;
  },
  async upload(scope: string, s: GroupMediaSlot, prepared: File, signal?: AbortSignal): Promise<string> {
    slot(s); scopeCheck(scope); checkAbort(signal); checkFile(s, prepared);
    const body = new FormData();
    body.append('file', prepared, `${s}.${prepared.type === 'image/png' ? 'png' : 'jpg'}`);
    const result = await call(scope, `/media/upload/${s === 'avatar' ? 'AVATAR' : 'COVER'}`, 'POST', body, signal);
    if (!record(result) || !isId(result.mediaId)) return invalid();
    return result.mediaId;
  },
  async update(scope: string, groupId: string, s: GroupMediaSlot, mediaId: string | null, signal?: AbortSignal): Promise<GroupMediaLinks> {
    const expected = mediaId === null ? null : id(mediaId);
    const result = links(await call(scope, mediaPath(groupId, s), 'PATCH', { mediaId: expected }, signal));
    if ((s === 'avatar' ? result.avatarMediaId : result.coverMediaId) !== expected) return invalid();
    return result;
  },
  async image(scope: string, groupId: string, s: GroupMediaSlot, mediaId: string, signal?: AbortSignal): Promise<string> {
    return imageSource(await call(scope, `${mediaPath(groupId, s)}/${id(mediaId)}`, 'GET', undefined, signal), s);
  },
};
// No global caching or localStorage of media. UI must clear image state on scope,
// group, permission or slot ID changes; abort stale requests and revoke preview URLs.
// If upload succeeds but update fails, refresh group detail before retrying. Do not
// automatically retry mutation or delete staged media: the commit may be uncertain.
