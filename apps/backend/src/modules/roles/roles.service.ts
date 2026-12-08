import {
  getPrismaClient,
} from "../../config/prisma.js";

import {
  ROLES,
  ROLE_CODES,
  EXPECTED_ROLE_COUNT,
} from "../../constants/roles.js";

import {
  PERMISSIONS,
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
  findAllRoles,
  findRoleByCode,
  findRoleTargetUser,
  findUserRoleAssignment,
  createUserRoleAssignment,
  createRoleAssignmentAudit,
} from "./roles.repository.js";

import {
  toRoleDto,
  toRoleAssignmentDto,
} from "./roles.dto.js";

import type {
  RoleListResponseDto,
  AssignRoleResponseDto,
} from "./roles.dto.js";

import {
  RolesError,
} from "./roles.types.js";

import type {
  AssignUserRoleInput,
} from "./roles.types.js";

// ==================================================
// REQUIRE ROLE ADMINISTRATION ACCESS
// ==================================================

export function assertRoleManagementAccess(
  principal: SessionPrincipal,
): void {
  // Existing policy remains authoritative,
  // including ADMIN MFA restrictions.
  validatePrincipalAccess(principal);

  if (
    !hasRole(principal, ROLES.ADMIN) ||
    !hasPermission(
      principal,
      PERMISSIONS.ROLE_MANAGE,
    )
  ) {
    throw new AuthError(
      "FORBIDDEN",

      403,

      "Bạn không có quyền quản lý vai trò.",
    );
  }
}

// ==================================================
// VALIDATE CURRENT SESSION
// ==================================================

function invalidSession(): AuthError {
  return new AuthError(
    "INVALID_ACCESS_TOKEN",

    401,

    "Phiên xác thực không hợp lệ hoặc đã hết hạn.",
  );
}

// ==================================================
// LIST ROLES
// ==================================================

export async function listRoles(
  principal: SessionPrincipal,
): Promise<RoleListResponseDto> {
  assertRoleManagementAccess(principal);

  const records =
    await findAllRoles();

  const actualCodes = new Set(
    records.map(
      (record) => record.code,
    ),
  );

  if (
    records.length !== EXPECTED_ROLE_COUNT ||
    actualCodes.size !== EXPECTED_ROLE_COUNT ||
    !ROLE_CODES.every(
      (code) => actualCodes.has(code),
    )
  ) {
    throw new Error(
      "Role registry is inconsistent.",
    );
  }

  return {
    data: records.map(toRoleDto),

    page: {
      nextCursor: null,
    },
  };
}

// ==================================================
// DETECT DATABASE CONFLICT
// ==================================================

function isAssignmentConflict(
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
// ASSIGN USER ROLE
// ==================================================

export async function assignUserRole(
  principal: SessionPrincipal,

  input: AssignUserRoleInput,
): Promise<AssignRoleResponseDto> {
  // ================================================
  // 1. CHECK CURRENT ACCESS POLICY
  // ================================================

  assertRoleManagementAccess(principal);

  // PROD-02.12B.1C
  function requireProductionRoleWrite(): void {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.PROD_ADMIN_ACCOUNT_WRITE_ENABLED !== "true"
    ) {
      throw new AuthError(
        "FORBIDDEN",
        403,
        "Chức năng quản lý vai trò chưa được kích hoạt."
      );
    }
  }

  requireProductionRoleWrite();

  const actorId =
    BigInt(principal.user.id);

  const sessionId =
    BigInt(principal.session.id);

  // ================================================
  // 2. PREVENT SELF ROLE ASSIGNMENT
  // ================================================

  if (actorId === input.userId) {
    throw new RolesError(
      "INVALID_ROLE_ASSIGNMENT",

      400,

      "Không được tự gán vai trò cho chính mình.",
    );
  }

  // ================================================
  // 3. PROTECT ADMIN ROLE
  // ================================================

  if (input.roleCode === ROLES.ADMIN) {
    throw new RolesError(
      "INVALID_ROLE_ASSIGNMENT",

      400,

      "Chức năng cấp vai trò ADMIN chưa được mở.",
    );
  }

  const prisma =
    getPrismaClient();

  try {
    return await prisma.$transaction(
      async (tx) => {
        // ==========================================
        // 4. REVALIDATE ADMINISTRATIVE SESSION
        // ==========================================

        // Same user -> session lock order as MFA, refresh and password reset.
        const session = await lockSession(tx, actorId, sessionId);
        const currentPrincipal = session ? await loadPrincipal(tx, session, new Date()) : null;
        if (!currentPrincipal || !currentPrincipal.mfaVerifiedAt ||
            currentPrincipal.mfaVerifiedAt !== principal.mfaVerifiedAt) throw invalidSession();
        assertRoleManagementAccess(currentPrincipal);

        // ==========================================
        // 6. VALIDATE TARGET USER
        // ==========================================

        requireProductionRoleWrite();

        // Share the target-user lock with account management.
        const lockedTarget = await tx.$queryRaw<{id:bigint}[]>`
          SELECT id
          FROM users
          WHERE id = ${input.userId}
          FOR UPDATE
        `;

        if (
          lockedTarget.length !== 1 ||
          lockedTarget[0]?.id !== input.userId
        ) {
          throw new RolesError(
            "USER_NOT_FOUND",
            404,
            "Không tìm thấy tài khoản."
          );
        }

        const targetUser =
          await findRoleTargetUser(
            tx,
            input.userId,
          );

        if (
          !targetUser ||
          targetUser.deleted_at !== null
        ) {
          throw new RolesError(
            "USER_NOT_FOUND",

            404,

            "Không tìm thấy tài khoản.",
          );
        }

        if (targetUser.user_roles_user_roles_user_idTousers.length) {
          throw new RolesError("INVALID_ROLE_ASSIGNMENT", 403, "Tài khoản quản trị được bảo vệ.");
        }
        if (
          targetUser.status !== "ACTIVE" ||
          targetUser.email_verified_at === null
        ) {
          throw new RolesError(
            "USER_NOT_ACTIVE",

            409,

            "Tài khoản chưa đủ điều kiện nhận vai trò.",
          );
        }

        // ==========================================
        // 7. VALIDATE TARGET ROLE
        // ==========================================

        const role =
          await findRoleByCode(
            tx,
            input.roleCode,
          );

        if (
          !role ||
          role.code !== input.roleCode
        ) {
          throw new RolesError(
            "ROLE_NOT_FOUND",

            404,

            "Không tìm thấy vai trò.",
          );
        }

        if (!role.is_active) {
          throw new RolesError(
            "ROLE_NOT_ACTIVE",

            409,

            "Vai trò không còn hoạt động.",
          );
        }

        // ==========================================
        // 8. IDEMPOTENT ASSIGNMENT
        // ==========================================

        const existing =
          await findUserRoleAssignment(
            tx,
            targetUser.id,
            role.id,
          );

        async function revalidateRoleAssignment(): Promise<void> {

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

          assertRoleManagementAccess(live);
          requireProductionRoleWrite();
        }

        if (existing) {

          await revalidateRoleAssignment();

          return {
            data:
              toRoleAssignmentDto(existing),

            created: false,
          };
        }

        // ==========================================
        // 9. CREATE ROLE ASSIGNMENT
        // ==========================================

        const assignment =
          await createUserRoleAssignment(
            tx,
            {
              userId: targetUser.id,

              roleId: role.id,

              actorId,
            },
          );

        // ==========================================
        // 10. WRITE TRANSACTIONAL AUDIT
        // ==========================================

        await createRoleAssignmentAudit(
          tx,
          {
            actorId,

            userId: targetUser.id,

            roleId: role.id,

            roleCode: input.roleCode,

            assignmentId: assignment.id,
          },
        );

        // ==========================================
        // 11. RETURN COMMITTED RESULT
        // ==========================================

        await revalidateRoleAssignment();

        return {
          data:
            toRoleAssignmentDto(assignment),

          created: true,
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
    if (isAssignmentConflict(error)) {
      throw new RolesError(
        "ROLE_ASSIGNMENT_CONFLICT",

        409,

        "Dữ liệu phân quyền vừa thay đổi. Vui lòng thử lại.",
      );
    }

    throw error;
  }
}
