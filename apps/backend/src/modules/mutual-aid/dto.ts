import type { MutualAidCoordinatorSummary, MutualAidOwnerSummary, MutualAidParticipantSummary, MutualAidPublicSummary } from '@community-connect/api-contracts';
import type { OwnerSummaryRow, SummaryRow } from './types.js';

// A caller must authorize access before selecting the projection.
export function publicSummary(row: SummaryRow): MutualAidPublicSummary {
  return {id:String(row.id),title:row.title,areaId:row.areaId?.toString() ?? null,status:row.status};
}
export function ownerSummary(row: OwnerSummaryRow): MutualAidOwnerSummary {
  return {...publicSummary(row),ownerId:String(row.ownerId),updatedAt:row.updatedAt.toISOString()};
}
export function participantSummary(row: Pick<SummaryRow,'id'|'status'>): MutualAidParticipantSummary {
  return {id:String(row.id),status:row.status};
}
export function coordinatorSummary(row: SummaryRow & {areaId:bigint}): MutualAidCoordinatorSummary {
  return {...participantSummary(row),areaId:String(row.areaId)};
}
