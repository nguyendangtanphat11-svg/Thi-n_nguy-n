export type GroupVisibility = 'PUBLIC' | 'PRIVATE';
export type GroupPolicy = 'DIRECT' | 'REVIEW_REQUIRED';
export type GroupRole = 'OWNER' | 'ADMIN' | 'MODERATOR' | 'MEMBER';
export type MembershipStatus = 'ACTIVE' | 'PENDING' | 'REJECTED' | 'BANNED' | 'LEFT';
export type Membership = { role: GroupRole; status: MembershipStatus };
export type GroupCategory = { id: string; name: string; description: string | null };
export type GroupSummary = {
  id: string; name: string; categoryId: string; visibility: GroupVisibility;
  joinPolicy: GroupPolicy; description?: string | null; areaId?: string | null;
  postPolicy?: GroupPolicy | null; createdAt?: string | null;
  avatarMediaId?: string | null; coverMediaId?: string | null;
  memberCount?: number | null;
};
export type DiscoveryGroup = GroupSummary & { categoryName: string; membership: Membership | null; canJoin: boolean; canReadPosts: boolean };
export const groupAdminCapabilityKeys = ['overview','settings','roles','rules','invite','review','remove','ban','posts','comments','history','reports','reportSubmit','restrict'] as const;
export type GroupAdminCapabilities = Record<typeof groupAdminCapabilityKeys[number],boolean>;
export type GroupDetail = GroupSummary & { membership: Membership | null; canManage: boolean; adminCapabilities?: GroupAdminCapabilities; advancedSettingsAvailable?:boolean; postControlsAvailable?:boolean; activityCapabilities?:{post:boolean;comment:boolean;requiresReview?:boolean;postBlocked?:boolean;commentBlocked?:boolean} };
// Only present when the backend permits reading the profile. Legacy responses
// and membership mutations may omit identity entirely.
export type GroupMemberIdentity = { userId: string; displayName: string | null; canViewProfile: true };
export type GroupMember = Membership & { id: string; userId: string; joinedAt: string | null; requestedAt: string; identity?: GroupMemberIdentity | null };
export type GroupInvitation = { id: string; groupId: string; inviterId: string; inviteeId: string; status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED'; expiresAt: string; inviterIdentity?: GroupMemberIdentity | null };
export type GroupPage<T> = { items: T[]; nextCursor: string | null };
export type GroupFilters = { q?: string; categoryId?: string; areaId?: string; cursor?: string | null; membershipStatus?: 'ACTIVE' | 'PENDING' };
export type GroupCreateInput = { name: string; categoryId: string; description?: string | null; areaId?: string | null; visibility?: GroupVisibility; joinPolicy?: GroupPolicy; postPolicy?: GroupPolicy };
