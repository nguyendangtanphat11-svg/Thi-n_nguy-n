import { connectionTabs, type ConnectionTab } from '../community/connection-state';
export const friendTabs = [['suggestions','Gợi ý kết bạn'],['incoming','Lời mời đã nhận'],['outgoing','Lời mời đã gửi'],['friends','Tất cả bạn bè']] as const;
export type FriendTab = typeof friendTabs[number][0];
export type FriendsTab = FriendTab | ConnectionTab | 'discover';
const relationLabels: Record<ConnectionTab,string> = {followers:'Người theo dõi',following:'Đang theo dõi',blocks:'Đã chặn'};
export function friendsTabs(permissions: readonly string[], friendshipEnabled: boolean, admin: boolean): ReadonlyArray<readonly [FriendsTab,string]> {
 const read=permissions.includes('profile.read');
 return [...(read && friendshipEnabled && !admin ? friendTabs : []), ...(read ? [['discover','Khám phá thành viên'] as const] : []), ...connectionTabs(permissions).map(t=>[t,relationLabels[t]] as const)];
}
export function friendsPath(tab: FriendsTab): string { return '/friends?tab='+tab; }
export function selectedFriendsTab(address:string, tabs:ReadonlyArray<readonly [FriendsTab,string]>): FriendsTab | undefined {
 const raw=new URLSearchParams(address.split('?')[1]??'').get('tab');
 return tabs.find(([id])=>id===raw)?.[0]??tabs[0]?.[0];
}
export function isFriendTab(tab: FriendsTab): tab is FriendTab {return friendTabs.some(([id])=>id===tab);}
export function isConnectionTab(tab: FriendsTab): tab is ConnectionTab {return tab==='followers'||tab==='following'||tab==='blocks';}
