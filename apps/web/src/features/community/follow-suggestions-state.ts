import { parseDiscoveryPage, type DiscoveryMember } from './discovery-state';
export const SUGGESTIONS_LIMIT = 5;
export function parseFollowSuggestions(value: unknown, viewer: string): DiscoveryMember[] {
  const page = parseDiscoveryPage(value, viewer, null);
  if (page.items.length > SUGGESTIONS_LIMIT || page.items.some(row => row.following)) {
    throw new Error('Phản hồi gợi ý theo dõi không hợp lệ.');
  }
  return page.items;
}
