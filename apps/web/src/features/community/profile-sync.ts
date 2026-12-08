import { useSyncExternalStore } from 'react';
import { sessionManager } from '../auth/session-manager';

const EVENT = 'community-profile-updated';
const KEY = 'community-connect-profile-revision-v1';
let revision = 0;
const listeners = new Set<() => void>();
function invalidate() { revision++; for (const listener of [...listeners]) listener(); }
let scope = '';
sessionManager.subscribe(() => {
  const auth = sessionManager.getSnapshot().auth;
  const next = auth.status === 'authenticated' ? `${auth.userId}:${auth.sessionId}` : '';
  if (scope !== next) { scope = next; invalidate(); }
});
if (typeof window !== 'undefined') {
  window.addEventListener(EVENT, () => {
    invalidate();
    // Only a random revision, never user data or authorization.
    try { window.localStorage.setItem(KEY, crypto.randomUUID()); } catch { /* same-tab invalidation still works */ }
  });
  window.addEventListener('storage', e => {
    if (e.key === KEY) { invalidate(); window.dispatchEvent(new Event('community-profile-external-update')); }
  });
  window.addEventListener('community-relationship-updated', invalidate);
}
export function subscribeProfileRevision(listener: () => void) {
  listeners.add(listener); return () => { listeners.delete(listener); };
}
export const getProfileRevision = () => revision;
export function useProfileRevision() { return useSyncExternalStore(subscribeProfileRevision, getProfileRevision, getProfileRevision); }
