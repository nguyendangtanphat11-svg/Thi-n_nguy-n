import type { RouteId } from '../routes/paths';

export type SiteSection = 'home' | 'aid' | 'community' | 'organization' | 'map' | 'nova';
export type SiteLayoutMode = 'marketplace' | 'community' | 'personal' | 'workspace';
export const siteNavigation = [
  { section: 'home', id: 'home', href: '/', label: 'Trang chủ', links: [] },
  { section: 'aid', id: 'mutualAid', href: '/mutual-aid', label: 'Thiện nguyện', links: [
    { href: '/mutual-aid', label: 'Khám phá thiện nguyện' },
    { href: '/mutual-aid/volunteers', label: 'Tình nguyện' },
    { href: '/registrations', label: 'Hoạt động của tôi' },
  ] },
  { section: 'community', id: 'feed', href: '/feed', label: 'Cộng đồng', links: [
    { href: '/feed', label: 'Bảng tin' },
    { href: '/groups', label: 'Nhóm cộng đồng' },
    { href: '/friends', label: 'Bạn bè' },
  ] },
  { section: 'organization', id: 'campaigns', href: '/campaigns', label: 'Chiến dịch', links: [
    { href: '/campaigns', label: 'Chiến dịch' },
    { href: '/organizations?view=discover', label: 'Tổ chức' },
    { href: '/organizations?view=mine', label: 'Tổ chức của tôi' },
  ] },
  { section: 'map', id: 'map', href: '/map', label: 'Bản đồ', links: [] },
  { section: 'nova', id: 'nova', href: '/nova', label: 'Nova', links: [] },
] as const satisfies readonly { section: SiteSection; id: RouteId; href: string; label: string; links: readonly {href:string;label:string}[] }[];

const aid: readonly RouteId[] = ['mutualAid','volunteers','newRequest','request','newResource','resource','registrations','history','appointment','handover','receipt'];
const organizations: readonly RouteId[] = ['organizations','organization','campaigns','campaign','organizationMemberships','campaignRegistrations','organizationResources','campaignProgress','organizationDashboard','orgDashboard'];
const map: readonly RouteId[] = ['map','newIncident','incident'];
const personal: readonly RouteId[] = ['registrations','history','appointment','handover','receipt','privacy','notifications','organizationMemberships','campaignRegistrations','organizationResources','campaignProgress','organizationDashboard','orgDashboard'];
const immersive: readonly RouteId[] = ['map','nova','messages','conversation'];

// Presentation only. The existing registry, paths, guards and API remain authoritative.
export function getSiteSection(id: RouteId): SiteSection | undefined {
  if (id === 'home') return 'home';
  if (id === 'nova') return 'nova';
  if (aid.includes(id)) return 'aid';
  if (organizations.includes(id)) return 'organization';
  if (map.includes(id)) return 'map';
  if (['feed','groups','groupDetail','post','profile','memberProfile','friends','connections','search'].includes(id)) return 'community';
  return undefined;
}
export function getSiteLayout(id: RouteId): SiteLayoutMode {
  if (immersive.includes(id)) return 'workspace';
  if (personal.includes(id)) return 'personal';
  if (id === 'home' || aid.includes(id) || organizations.includes(id) || map.includes(id)) return 'marketplace';
  return 'community';
}
export function siteHasFooter(mode: SiteLayoutMode): boolean {
  return mode === 'marketplace' || mode === 'personal';
}
