import { useSyncExternalStore, type ReactNode } from 'react';
import { AccountAvatar } from '../community/AccountAvatar';
import { ProfileLink } from '../community/ProfileLink';
import { sessionManager } from '../auth/session-manager';
import { isGroupMemberIdentity } from './group-member-identity';
import type { GroupMemberIdentity as Identity } from './group.types';
import './group-member-identity.css';

type Props = {
  scope: string;
  userId: string;
  identity?: Identity | null | undefined;
  children?: ReactNode;
  size?: 'sm' | 'md';
};

// Never infer profile access from membership or a numeric ID alone.
export function GroupMemberIdentity({scope,userId,identity,children,size='md'}:Props) {
  const auth = useSyncExternalStore(sessionManager.subscribe, sessionManager.getSnapshot).auth;
  const current = auth.status === 'authenticated' && auth.sessionId === scope;
  const allowed = current && identity != null && isGroupMemberIdentity(identity,userId);
  const fallback = current ? `Thành viên #${userId}` : 'Thành viên';
  const name = allowed ? identity.displayName?.trim() || 'Thành viên cộng đồng' : fallback;
  const self = current && auth.userId === userId;
  return <div className="cc-group-identity">
    <span className="cc-group-identity-avatar">
      <AccountAvatar userId={allowed ? userId : undefined} name={name} size={size}/>
    </span>
    <div className="cc-group-identity-body">
      <div className="cc-group-identity-name">
        {allowed ? <ProfileLink userId={userId}>{name}</ProfileLink> : <strong>{name}</strong>}
        {self && <small className="cc-group-identity-self"> (Bạn)</small>}
      </div>
      {current && children != null && <div className="cc-group-identity-meta">{children}</div>}
    </div>
  </div>;
}
