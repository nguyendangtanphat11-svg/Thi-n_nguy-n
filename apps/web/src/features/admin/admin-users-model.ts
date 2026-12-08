export const statuses = ['PENDING', 'ACTIVE', 'SUSPENDED', 'LOCKED'] as const;
export type UserStatus = typeof statuses[number];
export type AdminUser = { userId: string; status: UserStatus; displayName: string | null; fullName?:string|null; accountEmail?:string|null; hasPublicAvatar: boolean; emailVerified: boolean; createdAt: string; roles: string[]; protectedAccount: boolean; canEditPublicName: boolean };
export type AdminUserPage = { items: AdminUser[]; nextCursor: string | null };
export function isUserId(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value) && BigInt(value) <= 18446744073709551615n;
}
function record(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
function user(value: unknown): value is AdminUser {
  return record(value) && isUserId(value.userId) && statuses.some(s => s === value.status) &&
    (value.displayName === null || typeof value.displayName === 'string' && value.displayName.length <= 200) &&
    (value.fullName===undefined||value.fullName===null||typeof value.fullName==='string'&&value.fullName.length<=150) &&
    (value.accountEmail===undefined||value.accountEmail===null||typeof value.accountEmail==='string'&&value.accountEmail.length<=255) &&
    typeof value.protectedAccount === 'boolean' && typeof value.canEditPublicName === 'boolean' && typeof value.hasPublicAvatar === 'boolean' && (!value.hasPublicAvatar || value.status === 'ACTIVE') &&
    typeof value.emailVerified === 'boolean' && typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt)) &&
    Array.isArray(value.roles) && value.roles.length <= 100 && value.roles.every(r => typeof r === 'string' && r.length > 0 && r.length <= 50);
}
export function parseAdminUsers(value: unknown, previous: string | null, status: UserStatus | ''): AdminUserPage | null {
  if (!record(value) || !Array.isArray(value.items) || value.items.length > 20 || !value.items.every(user) || !(value.nextCursor === null || isUserId(value.nextCursor))) return null;
  let before = previous;
  for (const item of value.items) {
    if ((status && item.status !== status) || (before !== null && BigInt(item.userId) >= BigInt(before))) return null;
    before = item.userId;
  }
  if (value.nextCursor !== null && (value.items.length !== 20 || value.nextCursor !== before)) return null;
  // Return only the fields used by this UI, even if the server adds other fields.
  return { items: value.items.map(({userId,status,displayName,fullName,accountEmail,hasPublicAvatar,emailVerified,createdAt,roles,protectedAccount,canEditPublicName}) => ({userId,status,displayName,...(fullName!==undefined?{fullName}:{}),...(accountEmail!==undefined?{accountEmail}:{}),hasPublicAvatar,emailVerified,createdAt,roles,protectedAccount,canEditPublicName})), nextCursor: value.nextCursor };
}
export function userQuery(q: string, status: UserStatus | '', cursor: string | null) {
  const params = new URLSearchParams({limit:'20'});
  if (q.trim()) params.set('q',q.trim());
  if (status) params.set('status',status);
  if (cursor) params.set('cursor',cursor);
  return params.toString();
}

export type AccountAction = 'EDIT_NAME'|'SUSPEND'|'RESTORE'|'REVOKE_SESSIONS'|'HARD_DELETE';
export function accountOptions(row: AdminUser, ownId: string, canManage: boolean): AccountAction[] {
  if (!canManage || row.userId === ownId || row.protectedAccount || row.roles.includes('ADMIN')) return [];
  return [...(row.canEditPublicName ? ['EDIT_NAME' as const] : []), ...(row.status === 'ACTIVE' ? ['SUSPEND' as const] : []), ...(row.status === 'SUSPENDED' && row.emailVerified ? ['RESTORE' as const] : []), 'HARD_DELETE'];
}
export function validAccountReply(value: unknown, userId:string, action:AccountAction, expected:UserStatus): boolean {
  return record(value) && value.userId === userId && value.action === action && value.status === (action==='SUSPEND'?'SUSPENDED':action==='RESTORE'?'ACTIVE':expected) && value.softDeleted === false && value.hardDeleted === (action==='HARD_DELETE') && typeof value.sessionsRevoked==='number' && Number.isSafeInteger(value.sessionsRevoked) && value.sessionsRevoked>=0;
}

export type AdminUserDetail = AdminUser & {updatedAt:string;activeSessions:number|null};
export function parseAdminUserDetail(value:unknown,id:string):AdminUserDetail|null {
  if(!record(value)||!user(value)||value.userId!==id)return null;
  const extra=value as AdminUser & Record<string,unknown>;
  if(typeof extra.updatedAt!=='string'||!Number.isFinite(Date.parse(extra.updatedAt))||!(extra.activeSessions===null||typeof extra.activeSessions==='number'&&Number.isSafeInteger(extra.activeSessions)&&extra.activeSessions>=0))return null;
  const parsed=parseAdminUsers({items:[value],nextCursor:null},null,'');
  return parsed?{...parsed.items[0]!,updatedAt:extra.updatedAt,activeSessions:extra.activeSessions}:null;
}
export function parseInviteReply(value:unknown):{userId:string;emailDelivery:'ACCEPTED'|'FAILED'}|null {
  return record(value)&&isUserId(value.userId)&&value.status==='PENDING'&&(value.emailDelivery==='ACCEPTED'||value.emailDelivery==='FAILED')?{userId:value.userId,emailDelivery:value.emailDelivery}:null;
}

// Extend the original lifecycle actions with a separate, non-status-changing security action.
export function managementAccountOptions(row:AdminUser,ownId:string,canManage:boolean):AccountAction[] {
  const base=accountOptions(row,ownId,canManage);
  return base.includes('SUSPEND')?[...base.slice(0,-1),'REVOKE_SESSIONS',base[base.length-1]!]:base;
}
