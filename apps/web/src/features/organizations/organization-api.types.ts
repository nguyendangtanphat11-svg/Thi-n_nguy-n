import type {CampaignContribution} from './campaign-contribution';
// ORG-UI.03.3 - Organization archive status
export const ORGANIZATION_STATUSES = ['PENDING','APPROVED','REJECTED','SUSPENDED','ARCHIVED'] as const;
export const CAMPAIGN_STATUSES = ['PENDING','APPROVED','ACTIVE','COMPLETED','CANCELLED','REJECTED','SUSPENDED'] as const;
export const MEMBER_STATUSES = ['PENDING','ACTIVE','REJECTED','LEFT','REMOVED'] as const;
export const ORGANIZATION_REMOVAL_ACTIONS = ['DELETE_DRAFT','ARCHIVE_DRAFT','WITHDRAW_SUBMISSION','ARCHIVE_UNUSED'] as const;
export type OrganizationRemovalAction = typeof ORGANIZATION_REMOVAL_ACTIONS[number];
export type OrganizationStatus = typeof ORGANIZATION_STATUSES[number];
export type CampaignStatus = typeof CAMPAIGN_STATUSES[number];
export interface Page<T> { items:T[]; nextCursor:string|null }
export interface PageFilter { cursor?:string|null; limit?:number }
export interface CampaignFilter extends PageFilter { q?:string; categoryId?:string }
export interface OrganizationProfile { id:string; name:string; description:string|null; areaId:string|null; status:OrganizationStatus; createdAt:string; updatedAt:string; removalAction?:OrganizationRemovalAction|null }
export interface CampaignProfile { contribution?:CampaignContribution|null; id:string; organizationId:string; categoryId:string; areaId:string|null; title:string; description:string; goal:string|null; startsAt:string; endsAt:string; status:CampaignStatus; createdAt:string; updatedAt:string }
export interface CampaignCategory { id:string; name:string; description:string|null }
export interface Counts<K extends string> { total:number; unknown:number; byStatus:Record<K,number> }
export interface OrganizationSummary { organizationId:string; members:Counts<typeof MEMBER_STATUSES[number]>; campaigns:Counts<CampaignStatus> }
export type Operational = {available:false;volunteers:null;resources:null}|{available:true;volunteers:{organizationTasks:number;campaignTasks:number;totalTasks:number};resources:{recordCount:number;attribution:'ORGANIZATION_ONLY'}};
export interface OrganizationDashboard extends OrganizationSummary { progress:{updateCount:number;reportCount:number}; operational:Operational }
