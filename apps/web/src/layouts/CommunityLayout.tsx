import type { ComponentProps, ReactNode } from 'react';
import { SearchBar } from '../components/common';
import { IconButton } from '../components/ui';
import { WorkspaceShell, type WorkspaceProps } from './WorkspaceShell';

export interface CommunityLayoutProps extends WorkspaceProps {
  search?: ComponentProps<typeof SearchBar>;
  onNotifications?: () => void;
  onMessages?: () => void;
  rightSidebar?: ReactNode;
}
export function CommunityLayout({ search, onNotifications, onMessages, ...props }: CommunityLayoutProps) {
  return <WorkspaceShell {...props} title="Cộng đồng" search={search && <SearchBar {...search} />}
    actions={<>
      {onMessages && <IconButton label="Tin nhắn" icon="chat_bubble" onClick={onMessages} />}
      {onNotifications && <IconButton label="Thông báo" icon="notifications" onClick={onNotifications} />}
    </>} />;
}
