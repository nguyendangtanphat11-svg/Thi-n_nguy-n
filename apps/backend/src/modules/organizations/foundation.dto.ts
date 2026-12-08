import type { OrganizationStatus } from './foundation.types.js';
import { ORGANIZATION_STATUSES } from './foundation.constants.js';
export interface OrganizationSummaryRow {
  id: bigint; name: string; area_id: bigint | null; status: string;
  created_at: Date; updated_at: Date;
}
// Owner/authorized reviewer projection only. Public publication requires separate policy.
export function organizationSummaryDto(row: OrganizationSummaryRow) {
  if (!ORGANIZATION_STATUSES.some(x => x === row.status)) throw new Error('Unknown organization status');
  return {
    id: String(row.id), name: row.name, areaId: row.area_id === null ? null : String(row.area_id),
    status: row.status as OrganizationStatus, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  };
}
