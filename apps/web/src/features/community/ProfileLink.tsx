import type { ReactNode } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { isId } from './workspace-api';
import { pathFor } from '../../routes/paths';

// A null author projection is intentional: never reconstruct a hidden author ID.
export function ProfileLink({userId, own=false, label, children}: {
  userId?: string | undefined; own?: boolean; label?: string; children: ReactNode;
}) {
  const { auth } = useAuth();
  const id = own && auth.status==='authenticated' ? auth.userId : userId;
  if (!isId(id)) return <>{children}</>;
  const href = auth.status==='authenticated' && auth.userId===id ? '/profile' : pathFor('memberProfile',{userId:id});
  return <a className="cc-profile-link" href={href} aria-label={label}>{children}</a>;
}
