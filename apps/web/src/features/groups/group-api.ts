import { groupAdminCapabilityKeys } from './group.types';
import { isGroupMemberIdentity } from './group-member-identity';
import { request, isId } from '../community/workspace-api';
import { createInvalidResponseError } from '../../services/api-error';
import type { GroupCategory, GroupSummary, DiscoveryGroup, GroupDetail, Membership, GroupMember, GroupInvitation, GroupPage, GroupFilters, GroupCreateInput } from './group.types';

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string';
const date = (v: unknown): v is string => text(v) && Number.isFinite(Date.parse(v));
const policy = (v: unknown) => v === 'DIRECT' || v === 'REVIEW_REQUIRED';
const role = (v: unknown) => v === 'OWNER' || v === 'ADMIN' || v === 'MODERATOR' || v === 'MEMBER';
const status = (v: unknown) => v === 'ACTIVE' || v === 'PENDING' || v === 'REJECTED' || v === 'BANNED' || v === 'LEFT';
function member(v: unknown): v is Membership & Record<string, unknown> { return record(v) && role(v.role) && status(v.status); }
function category(v: unknown): v is GroupCategory { return record(v) && isId(v.id) && text(v.name) && (v.description === null || text(v.description)); }
function summary(v: unknown): v is GroupSummary & Record<string, unknown> {
  return record(v) && isId(v.id) && text(v.name) && isId(v.categoryId) && (v.visibility === 'PUBLIC' || v.visibility === 'PRIVATE') && policy(v.joinPolicy)
    && (v.description === undefined || v.description === null || text(v.description))
    && (v.areaId === undefined || v.areaId === null || isId(v.areaId))
    && (v.postPolicy === undefined || v.postPolicy === null || policy(v.postPolicy))
    && (v.createdAt === undefined || v.createdAt === null || date(v.createdAt))
    && (v.avatarMediaId === undefined || v.avatarMediaId === null || isId(v.avatarMediaId))
    && (v.coverMediaId === undefined || v.coverMediaId === null || isId(v.coverMediaId))
    && (v.memberCount === undefined || v.memberCount === null || (typeof v.memberCount === 'number' && Number.isSafeInteger(v.memberCount) && v.memberCount >= 0))
    && !(typeof v.avatarMediaId === 'string' && v.avatarMediaId === v.coverMediaId);
}
// A private group's non-active viewer must not receive branding IDs or counts.
function brandingVisible(v: GroupSummary, membership: Membership | null): boolean {
  return v.visibility === 'PUBLIC' || membership?.status === 'ACTIVE' ||
    (v.avatarMediaId == null && v.coverMediaId == null && v.memberCount == null);
}
function discovery(v: unknown): v is DiscoveryGroup { return record(v) && summary(v) && text(v.categoryName) && (v.membership === null || member(v.membership)) && brandingVisible(v,v.membership) && typeof v.canJoin === 'boolean' && typeof v.canReadPosts === 'boolean'; }
function detail(v: unknown): v is GroupDetail { return record(v) && summary(v) && (v.membership === null || member(v.membership)) && brandingVisible(v,v.membership) && typeof v.canManage === 'boolean' && (v.postControlsAvailable===undefined||typeof v.postControlsAvailable==='boolean') && (v.advancedSettingsAvailable===undefined||typeof v.advancedSettingsAvailable==='boolean') && (v.activityCapabilities===undefined||(record(v.activityCapabilities)&&typeof v.activityCapabilities.post==='boolean'&&typeof v.activityCapabilities.comment==='boolean'&&['requiresReview','postBlocked','commentBlocked'].every(k=>{const a=v.activityCapabilities as Record<string,unknown>;return a[k]===undefined||typeof a[k]==='boolean';}))) && (v.adminCapabilities === undefined || (record(v.adminCapabilities) && groupAdminCapabilityKeys.every(k => typeof (v.adminCapabilities as Record<string,unknown>)[k] === 'boolean'))); }
function memberRow(v: unknown): v is GroupMember { return record(v) && member(v) && isId(v.id) && isId(v.userId) && (v.joinedAt === null || date(v.joinedAt)) && date(v.requestedAt) && isGroupMemberIdentity(v.identity,v.userId); }
function invitation(v: unknown): v is GroupInvitation { return record(v) && isId(v.id) && isId(v.groupId) && isId(v.inviterId) && isId(v.inviteeId) && (v.status === 'PENDING' || v.status === 'ACCEPTED' || v.status === 'REJECTED' || v.status === 'CANCELLED' || v.status === 'EXPIRED') && date(v.expiresAt) && isGroupMemberIdentity(v.inviterIdentity,v.inviterId); }
function checked<T>(v: unknown, check: (v: unknown) => v is T): T { if (!check(v)) throw createInvalidResponseError(); return v; }
function id(v: string): string { if (!isId(v)) throw createInvalidResponseError(); return v; }
function page<T extends {id:string}>(v: unknown, check: (v: unknown) => v is T, previous: string | null): GroupPage<T> {
  if (!record(v) || !Array.isArray(v.items) || v.items.length > 20 || !v.items.every(check) || !(v.nextCursor === null || isId(v.nextCursor))) throw createInvalidResponseError();
  let last = previous;
  for (const row of v.items) { if (last !== null && BigInt(row.id) >= BigInt(last)) throw createInvalidResponseError(); last = row.id; }
  if (v.nextCursor !== null && (!v.items.length || v.nextCursor !== last)) throw createInvalidResponseError();
  return { items: v.items, nextCursor: v.nextCursor };
}
function query(f: GroupFilters, mine: boolean): string {
  const p = new URLSearchParams({limit:'20'});
  if (f.q?.trim()) p.set('q',f.q.trim());
  if (f.categoryId) p.set('categoryId',id(f.categoryId));
  if (f.areaId) p.set('areaId',id(f.areaId));
  if (f.cursor) p.set('cursor',id(f.cursor));
  if (mine && f.membershipStatus) p.set('membershipStatus',f.membershipStatus);
  return '?'+p;
}
async function list(scope:string,path:string,filters:GroupFilters,signal?:AbortSignal) {
  const mine = path === '/me/groups/discovery';
  const result = page(await request(path+query(filters,mine),scope,'GET',undefined,signal),discovery,filters.cursor??null);
  if(result.items.some(r=>r.membership?.status==='BANNED' || (!mine && r.visibility!=='PUBLIC') || (mine && (r.membership?.status!=='ACTIVE' && r.membership?.status!=='PENDING')) || (mine && filters.membershipStatus!==undefined && r.membership?.status!==filters.membershipStatus))) throw createInvalidResponseError();
  return result;
}
export const groupApi = {
  async categories(scope:string,signal?:AbortSignal):Promise<GroupCategory[]> {
    const v=await request('/groups/categories',scope,'GET',undefined,signal);
    if(!Array.isArray(v)||v.length>100||!v.every(category))throw createInvalidResponseError();return v;
  },
  discover:(scope:string,f:GroupFilters={},signal?:AbortSignal)=>list(scope,'/groups/discover',f,signal),
  search:(scope:string,f:GroupFilters={},signal?:AbortSignal)=>list(scope,'/groups/search',f,signal),
  recommendations:(scope:string,f:GroupFilters={},signal?:AbortSignal)=>list(scope,'/groups/recommendations',f,signal),
  mine:(scope:string,f:GroupFilters={},signal?:AbortSignal)=>list(scope,'/me/groups/discovery',f,signal),
  async detail(scope:string,gid:string,signal?:AbortSignal){const v=checked(await request(`/groups/${id(gid)}`,scope,'GET',undefined,signal),detail);if(v.id!==gid)throw createInvalidResponseError();return v;},
  async create(scope:string,input:GroupCreateInput){return checked(await request('/groups',scope,'POST',input),summary);},
  async join(scope:string,gid:string){return checked(await request(`/groups/${id(gid)}/join`,scope,'POST'),memberRow);},
  async cancelJoin(scope:string,gid:string){if(await request(`/groups/${id(gid)}/join-request`,scope,'DELETE')!==undefined)throw createInvalidResponseError();},
  async leave(scope:string,gid:string){if(await request(`/groups/${id(gid)}/leave`,scope,'POST')!==undefined)throw createInvalidResponseError();},
  async invitations(scope:string,cursor:string|null=null,signal?:AbortSignal){return page(await request('/me/group-invitations'+query({cursor},false),scope,'GET',undefined,signal),invitation,cursor);},
  async respondInvitation(scope:string,iid:string,accept:boolean){const v=checked(await request(`/me/group-invitations/${id(iid)}`,scope,'PATCH',{accept}),invitation);if(v.id!==iid)throw createInvalidResponseError();return v;},
};
