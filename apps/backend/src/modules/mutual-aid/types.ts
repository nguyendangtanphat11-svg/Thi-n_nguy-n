export interface SummaryRow {
  id: bigint;
  title: string;
  areaId: bigint | null;
  status: string;
}
export interface OwnerSummaryRow extends SummaryRow {
  ownerId: bigint;
  updatedAt: Date;
}
export interface ScopedMembership {
  userId: bigint;
  scopeId: bigint;
  status: string;
  startsAt: Date;
  expiresAt: Date | null;
}
