import { validSearchCursor } from './search-state';
export type DiscoveryMember = { userId: string; displayName: string | null; following: boolean };
export type DiscoveryPage = { items: DiscoveryMember[]; nextCursor: string | null };
function object(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
export function parseDiscoveryPage(value: unknown, viewer: string, previous: string | null): DiscoveryPage {
  if (!object(value) || !Array.isArray(value.items) || value.items.length > 20 || !(value.nextCursor === null || typeof value.nextCursor === 'string') || !validSearchCursor(previous, value.nextCursor)) throw new Error('Phản hồi danh sách thành viên không hợp lệ.');
  let before = previous;
  const items: DiscoveryMember[] = [];
  for (const row of value.items) {
    if (!object(row) || typeof row.userId !== 'string' || row.userId === viewer || !validSearchCursor(before, row.userId) || !(row.displayName === null || typeof row.displayName === 'string') || typeof row.following !== 'boolean') throw new Error('Phản hồi thành viên không hợp lệ.');
    before = row.userId;
    items.push({userId:row.userId,displayName:row.displayName,following:row.following});
  }
  if (value.nextCursor !== null && (!items.length || value.nextCursor !== before)) throw new Error('Con trỏ danh sách không hợp lệ.');
  return {items,nextCursor:value.nextCursor};
}
