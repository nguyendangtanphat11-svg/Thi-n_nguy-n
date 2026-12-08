import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { configurableRoles, groupPermissionCodes, permissionDecisions, type PermissionRow } from "./group-permissions.policy.js";
export function groupCustomPermissionsEnabled(){return process.env.GROUP_CUSTOM_PERMISSIONS_ENABLED === "true";}
// Parameterized raw queries avoid depending on unverified generated model names.
// Never catch a missing-table or permission error and silently restore broader rights.
export async function readGroupPermissionRows(tx:Prisma.TransactionClient,gid:bigint):Promise<PermissionRow[]> {
  const rows=await tx.$queryRaw<PermissionRow[]>`SELECT role, permission_code AS permission, decision FROM group_role_permissions WHERE group_id = ${gid} ORDER BY role,permission_code`;
  if(rows.length>51||rows.some(r=>!configurableRoles.includes(r.role)||!groupPermissionCodes.includes(r.permission)||!permissionDecisions.includes(r.decision)))throw new CommunityError("CONFLICT");
  return rows;
}
export async function writeGroupPermissionRow(tx:Prisma.TransactionClient,gid:bigint,uid:bigint,row:PermissionRow){
  await tx.$executeRaw`INSERT INTO group_role_permissions (group_id,role,permission_code,decision,updated_by) VALUES (${gid},${row.role},${row.permission},${row.decision},${uid}) ON DUPLICATE KEY UPDATE decision=${row.decision},updated_by=${uid},updated_at=CURRENT_TIMESTAMP`;
}
