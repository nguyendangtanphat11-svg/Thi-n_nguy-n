import { coordinationSummaryDto, type CoordinationCountRow } from './coordination.dto.js';

export interface DashboardOperationalCounts {
  organizationTasks: number;
  campaignTasks: number;
  resourceRecords: number;
}
export function checkedDashboardCount(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid dashboard count');
  return value;
}
export function coordinationDashboardDto(
  orgId: bigint, members: readonly CoordinationCountRow[], campaigns: readonly CoordinationCountRow[],
  updates: number, reports: number, operational: DashboardOperationalCounts | null,
) {
  const summary = coordinationSummaryDto(orgId, members, campaigns);
  const organizationTasks = operational === null ? null : checkedDashboardCount(operational.organizationTasks);
  const campaignTasks = operational === null ? null : checkedDashboardCount(operational.campaignTasks);
  return {
    ...summary,
    progress: { updateCount: checkedDashboardCount(updates), reportCount: checkedDashboardCount(reports) },
    operational: operational === null ? { available: false as const, volunteers: null, resources: null } : {
      available: true as const,
      volunteers: { organizationTasks: organizationTasks!, campaignTasks: campaignTasks!, totalTasks: checkedDashboardCount(organizationTasks! + campaignTasks!) },
      resources: { recordCount: checkedDashboardCount(operational.resourceRecords), attribution: 'ORGANIZATION_ONLY' as const },
    },
  };
}
