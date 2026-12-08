import { useEffect, useState, useSyncExternalStore } from 'react';
import { Avatar } from '../../components/ui';
import { sessionManager } from '../auth/session-manager';
import { fetchOwnAccountProfile } from './AccountName';
import { request, isId } from './workspace-api';
import { subscribeProfileRevision, useProfileRevision } from './profile-sync';

// Only the owner's successful image is retained in memory for the session.
// Member images are deduplicated while in flight, then checked again on remount.
const flights = new Map<string, Promise<string>>();
subscribeProfileRevision(() => flights.clear());
function imageFor(scope: string, userId: string, owner: boolean, key: string, revision: number) {
  const old = flights.get(key);
  if (old) return old;
  const path = owner ? '/me/profile/images/avatar' : `/users/${userId}/profile/images/avatar`;
  const pending = (async () => {
    if (owner && !(await fetchOwnAccountProfile(scope, userId, revision)).avatarMediaId) return undefined;
    return request(path, scope);
  })().then(value => {
    if (!value || typeof value !== 'object') return '';
    const image = value as Record<string, unknown>;
    return (image.mimeType === 'image/png' || image.mimeType === 'image/jpeg') &&
      typeof image.imageBase64 === 'string' && image.imageBase64.length <= 2_796_204 && /^[A-Za-z0-9+/]+={0,2}$/.test(image.imageBase64)
      ? `data:${image.mimeType};base64,${image.imageBase64}` : '';
  }).catch(() => '');
  flights.set(key, pending);
  void pending.then(src => { if ((!owner || !src) && flights.get(key) === pending) flights.delete(key); });
  return pending;
}

export function AccountAvatar({ userId, name, size = 'md', own = false }: {
  userId?: string | undefined; name: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'; own?: boolean;
}) {
  const auth = useSyncExternalStore(sessionManager.subscribe, sessionManager.getSnapshot).auth;
  const revision = useProfileRevision();
  const [refresh, setRefresh] = useState(0);
  const [image, setImage] = useState({ key: '', src: '' });
  const target = own && auth.status === 'authenticated' ? auth.userId : userId;
  const scope = auth.status === 'authenticated' && isId(target) ? auth.sessionId : null;
  const owner = auth.status === 'authenticated' && target === auth.userId;
  const key = `${scope}:${target}:${revision}:${owner ? 0 : refresh}`;
  // A previously delivered member image cannot be recalled, but do not retain
  // it as a durable grant. Revalidate while visible and after focus changes.
  useEffect(() => {
    if (!scope || owner) return;
    const check = () => { if (document.visibilityState === 'visible') setRefresh(v => v + 1); };
    const timer = window.setInterval(check, 60_000);
    window.addEventListener('focus', check);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', check); };
  }, [scope, owner]);
  useEffect(() => {
    let active = true;
    if (scope && isId(target)) void imageFor(scope, target, owner, key, revision).then(src => { if (active) setImage({ key, src }); });
    return () => { active = false; };
  }, [scope, target, owner, key, revision]);
  return <Avatar name={name} src={scope && image.key === key ? image.src : ''} size={size}/>;
}
