import { validSearchCursor } from './search-state';

export function canManageSearchFollow(viewer: string | null, target: string, permissions: readonly string[]): boolean {
  return viewer !== null && validSearchCursor(null, viewer) && validSearchCursor(null, target) && viewer !== target && permissions.includes('profile.read');
}

export function searchFollowAction(state: { following: boolean; blocked: boolean } | null): boolean | null {
  return state === null || state.blocked ? null : !state.following;
}
