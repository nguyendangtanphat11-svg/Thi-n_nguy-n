import type { Prisma } from "../../generated/prisma/client.js";

// Aggregate only. Call from a transaction after the caller has established
// group visibility; never use client-supplied IDs to bypass group access.
// Count active memberships of active, verified, non-deleted accounts.
// This is a group-wide total, not the viewer-filtered member directory.
export async function countGroupMembers(tx: Prisma.TransactionClient, groupIds: readonly bigint[]): Promise<Map<bigint, number>> {
  const ids = [...new Set(groupIds)];
  const counts = new Map<bigint, number>(ids.map(id => [id, 0]));
  if (ids.length === 0) return counts;
  const rows = await tx.group_members.groupBy({
    by: ["group_id"],
    where: {
      group_id: { in: ids }, status: "ACTIVE",
      users_group_members_user_idTousers: { is: { status: "ACTIVE", deleted_at: null, email_verified_at: { not: null } } },
    },
    _count: { _all: true },
  });
  for (const row of rows) counts.set(row.group_id, row._count._all);
  return counts;
}
