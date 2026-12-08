import {
  getPrismaClient,
} from "../../config/prisma.js";

import {
  ROLES,
} from "../../constants/roles.js";

import type {
  RoleCode,
} from "../../constants/roles.js";

import {
  PERMISSIONS,
  PERMISSION_CODES,
  EXPECTED_PERMISSION_COUNT,
  isValidPermissionCode,
} from "../../constants/permissions.js";

import type {
  PermissionCode,
} from "../../constants/permissions.js";

import {
  AuthError,
} from "../../errors/auth.error.js";

import {
  validatePrincipalAccess,
} from "../../middlewares/authentication.middleware.js";

import {
  hasRole,
  hasPermission,
} from "../../middlewares/authorization.middleware.js";

import { lockSession, loadPrincipal } from "../auth/session.repository.js";

import type {
  SessionPrincipal,
} from "../auth/session.repository.js";

import {
  findAllPermissions,
  findRolePermissions,
  addRolePermissions,
  removeRolePermissions,
  createPermissionUpdateAudit,
} from "./permissions.repository.js";

import {
  toPermissionDto,
  toRolePermissionsDto,
} from "./permissions.dto.js";

import type {
  PermissionListResponseDto,
  UpdateRolePermissionsResponseDto,
} from "./permissions.dto.js";

import {
  PermissionsError,
} from "./permissions.types.js";

import type {
  PermissionRecord,
  UpdateRolePermissionsInput,
} from "./permissions.types.js";

// ==================================================
// ADMIN-ONLY PERMISSIONS
// ==================================================

const adminOnlyPermissions:
  ReadonlySet<PermissionCode> =
    new Set([
      PERMISSIONS.APPEAL_REVIEW,

      PERMISSIONS.COMMUNITY_MODERATE,

      PERMISSIONS.COORDINATION_ASSIGN,

      PERMISSIONS.MESSAGE_REVIEW_REPORT,

      PERMISSIONS.PERMISSION_MANAGE,

      PERMISSIONS.ROLE_MANAGE,

      PERMISSIONS.USER_MANAGE,

      PERMISSIONS.VERIFICATION_REVIEW,
    ]);

// ==================================================
// COORDINATOR-ONLY PERMISSIONS
// ==================================================

const coordinationPermissions:
  ReadonlySet<PermissionCode> =
    new Set([
      PERMISSIONS.COORDINATION_MANAGE_HANDOVER,

      PERMISSIONS.COORDINATION_REVIEW_INCIDENT,

      PERMISSIONS.COORDINATION_REVIEW_PLEDGE,

      PERMISSIONS.COORDINATION_REVIEW_SUPPORT,
    ]);

// ==================================================
// REQUIRE PERMISSION MANAGEMENT ACCESS
// ==================================================

export function assertPermissionManagementAccess(
  principal: SessionPrincipal,
): void {
  // Preserve current authentication and MFA policy.
  validatePrincipalAccess(principal);

  if (
    !hasRole(
      principal,
      ROLES.ADMIN,
    ) ||
    !hasPermission(
      principal,
      PERMISSIONS.PERMISSION_MANAGE,
    )
  ) {
    throw new AuthError(
      "FORBIDDEN",

      403,

      "Bạn không có quyền quản lý phân quyền.",
    );
  }
}

// ==================================================
// VALIDATE PERMISSION REGISTRY
// ==================================================

function assertPermissionRegistry(
  records: PermissionRecord[],
): void {
  const actualCodes =
    new Set(
      records.map(
        (record) => record.code,
      ),
    );

  if (
    records.length !== EXPECTED_PERMISSION_COUNT ||

    actualCodes.size !== EXPECTED_PERMISSION_COUNT ||

    !PERMISSION_CODES.every(
      (code) => actualCodes.has(code),
    )
  ) {
    throw new Error(
      "Permission registry is inconsistent.",
    );
  }
}

// ==================================================
// VALIDATE TARGET ROLE PERMISSIONS
// ==================================================

export function assertRolePermissionPolicy(
  roleCode: RoleCode,

  permissionCodes: readonly PermissionCode[],
): void {
  // ADMIN permission matrix is protected.
  if (roleCode === ROLES.ADMIN) {
    throw new PermissionsError(
      "PROTECTED_ROLE",

      403,

      "Không được thay đổi quyền của ADMIN.",
    );
  }

  if (
    !Array.isArray(permissionCodes) ||

    permissionCodes.length === 0 ||

    permissionCodes.length >
      EXPECTED_PERMISSION_COUNT ||

    new Set(permissionCodes).size !==
      permissionCodes.length ||

    !permissionCodes.every(
      isValidPermissionCode,
    )
  ) {
    throw new PermissionsError(
      "INVALID_PERMISSION_ASSIGNMENT",

      400,

      "Danh sách quyền không hợp lệ.",
    );
  }

  for (const code of permissionCodes) {
    // Administrative permissions cannot be assigned
    // to non-administrative roles.
    if (adminOnlyPermissions.has(code)) {
      throw new PermissionsError(
        "INVALID_PERMISSION_ASSIGNMENT",

        403,

        "Không được cấp quyền quản trị cho vai trò này.",
      );
    }

    // Coordination permissions are restricted
    // to the COORDINATOR role.
    if (
      coordinationPermissions.has(code) &&

      roleCode !== ROLES.COORDINATOR
    ) {
      throw new PermissionsError(
        "INVALID_PERMISSION_ASSIGNMENT",

        403,

        "Vai trò không được nhận quyền điều phối.",
      );
    }
  }
}

// ==================================================
// CALCULATE PERMISSION CHANGES
// ==================================================

export function calculatePermissionChanges(
  current: readonly PermissionCode[],

  requested: readonly PermissionCode[],
): {
  addedPermissions: PermissionCode[];

  removedPermissions: PermissionCode[];

  changed: boolean;
} {
  const currentSet =
    new Set(current);

  const requestedSet =
    new Set(requested);

  const addedPermissions =
    [...requestedSet]
      .filter(
        (code) =>
          !currentSet.has(code),
      )
      .sort();

  const removedPermissions =
    [...currentSet]
      .filter(
        (code) =>
          !requestedSet.has(code),
      )
      .sort();

  return {
    addedPermissions,

    removedPermissions,

    changed:
      addedPermissions.length > 0 ||
      removedPermissions.length > 0,
  };
}

// ==================================================
// LIST PERMISSIONS
// ==================================================

export async function listPermissions(
  principal: SessionPrincipal,
): Promise<PermissionListResponseDto> {
  assertPermissionManagementAccess(
    principal,
  );

  const records =
    await findAllPermissions();

  assertPermissionRegistry(
    records,
  );

  return {
    data:
      records.map(toPermissionDto),

    page: {
      nextCursor: null,
    },
  };
}

// ==================================================
// INVALID SESSION
// ==================================================

function invalidSession(): AuthError {
  return new AuthError(
    "INVALID_ACCESS_TOKEN",

    401,

    "Phiên xác thực không hợp lệ hoặc đã hết hạn.",
  );
}

// ==================================================
// DATABASE CONFLICT DETECTION
// ==================================================

function isPermissionConflict(
  error: unknown,
): boolean {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error)
  ) {
    return false;
  }

  return (
    error.code === "P2002" ||
    error.code === "P2034"
  );
}

// ==================================================
// UPDATE ROLE PERMISSIONS
// ==================================================

export async function updateRolePermissions(
  principal: SessionPrincipal,

  input: UpdateRolePermissionsInput,
): Promise<UpdateRolePermissionsResponseDto> {
  // ================================================
  // 1. VALIDATE AUTHORIZATION
  // ================================================

  assertPermissionManagementAccess(principal);

  // PROD-02.12B.1D
  function requireProductionPermissionWrite(): void {

    if (
      process.env.NODE_ENV === "production" &&
      process.env.PROD_ADMIN_ACCOUNT_WRITE_ENABLED !== "true"
    ) {

      throw new AuthError(
        "FORBIDDEN",
        403,
        "Permission management is disabled."
      );
    }
  }

  requireProductionPermissionWrite();

  const actorId =
    BigInt(principal.user.id);

  const sessionId =
    BigInt(principal.session.id);

  // Preserve the requested set across async calls.
  const requestedPermissions =
    [...input.permissionCodes].sort();

  const prisma =
    getPrismaClient();

  try {
    return await prisma.$transaction(
      async (tx) => {
        // ==========================================
        // 2. REVALIDATE ADMINISTRATIVE SESSION
        // ==========================================

        // Same user -> session lock order as MFA, refresh and password reset.
        const session = await lockSession(tx, actorId, sessionId);
        const currentPrincipal = session ? await loadPrincipal(tx, session, new Date()) : null;
        if (!currentPrincipal || !currentPrincipal.mfaVerifiedAt ||
            currentPrincipal.mfaVerifiedAt !== principal.mfaVerifiedAt) throw invalidSession();
        assertPermissionManagementAccess(currentPrincipal);

        // ==========================================
        // 4. FIND TARGET ROLE
        // ==========================================

        requireProductionPermissionWrite();

        const lockedRole = await tx.$queryRaw<{id:bigint}[]>`
          SELECT id
          FROM roles
          WHERE id = ${input.roleId}
          FOR UPDATE
        `;

        if (lockedRole.length !== 1) {

          throw new PermissionsError(
            "ROLE_NOT_FOUND",
            404,
            "Role not found."
          );
        }

        const role =await findRolePermissions(
            tx,

            input.roleId,
          );

        if (!role) {
          throw new PermissionsError(
            "ROLE_NOT_FOUND",

            404,

            "Không tìm thấy vai trò.",
          );
        }

        if (!role.is_active) {
          throw new PermissionsError(
            "ROLE_NOT_ACTIVE",

            409,

            "Vai trò không còn hoạt động.",
          );
        }

        const currentRole =
          toRolePermissionsDto(role);

        // ==========================================
        // 5. VALIDATE ROLE PERMISSION POLICY
        // ==========================================

        assertRolePermissionPolicy(
          currentRole.roleCode,

          requestedPermissions,
        );

        // ==========================================
        // 6. LOAD PERMISSION REGISTRY
        // ==========================================

        const permissionRecords =
          await findAllPermissions(tx);

        assertPermissionRegistry(
          permissionRecords,
        );

        const permissionIdMap =
          new Map(
            permissionRecords.map(
              (permission) => [
                permission.code,
                permission.id,
              ] as const,
            ),
          );

        // ==========================================
        // 7. CALCULATE CHANGES
        // ==========================================

        const changes =
          calculatePermissionChanges(
            currentRole.permissionCodes,

            requestedPermissions,
          );

        // ==========================================
        // 8. RETURN WITHOUT WRITING IF UNCHANGED
        // ==========================================

        async function revalidatePermissionWrite(): Promise<void> {

          const row = await lockSession(
            tx,
            actorId,
            sessionId
          );

          const live = row
            ? await loadPrincipal(tx, row, new Date())
            : null;

          if (
            !live ||
            !live.mfaVerifiedAt ||
            live.mfaVerifiedAt !== principal.mfaVerifiedAt
          ) {
            throw invalidSession();
          }

          assertPermissionManagementAccess(live);
          requireProductionPermissionWrite();
        }

        if (!changes.changed) {

          await revalidatePermissionWrite();

          return {
            data: currentRole,

            changed: false,

            addedPermissions: [],

            removedPermissions: [],
          };
        }

        // ==========================================
        // 9. RESOLVE PERMISSION IDS
        // ==========================================

        function resolvePermissionIds(
          codes: PermissionCode[],
        ): bigint[] {
          return codes.map(
            (code) => {
              const id =
                permissionIdMap.get(code);

              if (id === undefined) {
                throw new PermissionsError(
                  "PERMISSION_NOT_FOUND",

                  404,

                  "Không tìm thấy quyền tương ứng.",
                );
              }

              return id;
            },
          );
        }

        const addedIds =
          resolvePermissionIds(
            changes.addedPermissions,
          );

        const removedIds =
          resolvePermissionIds(
            changes.removedPermissions,
          );

        // ==========================================
        // 10. REMOVE OLD PERMISSIONS
        // ==========================================

        const removedCount =
          await removeRolePermissions(
            tx,

            role.id,

            removedIds,
          );

        if (
          removedCount !== removedIds.length
        ) {
          throw new PermissionsError(
            "PERMISSION_UPDATE_CONFLICT",

            409,

            "Dữ liệu phân quyền vừa thay đổi.",
          );
        }

        // ==========================================
        // 11. ADD NEW PERMISSIONS
        // ==========================================

        const addedCount =
          await addRolePermissions(
            tx,

            role.id,

            addedIds,
          );

        if (
          addedCount !== addedIds.length
        ) {
          throw new PermissionsError(
            "PERMISSION_UPDATE_CONFLICT",

            409,

            "Không thể cập nhật đầy đủ quyền.",
          );
        }

        // ==========================================
        // 12. READ UPDATED ROLE
        // ==========================================

        const updatedRole =
          await findRolePermissions(
            tx,

            role.id,
          );

        if (!updatedRole) {
          throw new Error(
            "Updated role could not be loaded.",
          );
        }

        const result =
          toRolePermissionsDto(
            updatedRole,
          );

        // ==========================================
        // 13. VERIFY FINAL PERMISSION SET
        // ==========================================

        const verification =
          calculatePermissionChanges(
            result.permissionCodes,

            requestedPermissions,
          );

        if (verification.changed) {
          throw new PermissionsError(
            "PERMISSION_UPDATE_CONFLICT",

            409,

            "Ma trận quyền không khớp với yêu cầu.",
          );
        }

        // ==========================================
        // 14. CREATE TRANSACTIONAL AUDIT
        // ==========================================

        await createPermissionUpdateAudit(
          tx,

          {
            actorId,

            roleId:
              role.id,

            roleCode:
              result.roleCode,

            previousPermissions:
              currentRole.permissionCodes,

            currentPermissions:
              result.permissionCodes,

            addedPermissions:
              changes.addedPermissions,

            removedPermissions:
              changes.removedPermissions,
          },
        );

        // ==========================================
        // 15. RETURN TRANSACTION RESULT
        // ==========================================

        await revalidatePermissionWrite();

        return {
          data: result,
          changed: true,

          addedPermissions:
            changes.addedPermissions,

          removedPermissions:
            changes.removedPermissions,
        };
      },

      {
        isolationLevel:
      process.env.NODE_ENV === "production"
        ? "ReadCommitted"
        : "Serializable",
      },
    );
  } catch (error: unknown) {
    if (isPermissionConflict(error)) {
      throw new PermissionsError(
        "PERMISSION_UPDATE_CONFLICT",

        409,

        "Dữ liệu phân quyền vừa thay đổi. Vui lòng thử lại.",
      );
    }

    throw error;
  }
}
