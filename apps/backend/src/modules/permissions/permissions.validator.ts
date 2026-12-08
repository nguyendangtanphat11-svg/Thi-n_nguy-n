import {
  z,
} from "zod";

import {
  PERMISSIONS,
  EXPECTED_PERMISSION_COUNT,
} from "../../constants/permissions.js";

import {
  roleEntityIdSchema,
} from "../roles/roles.validator.js";

import type {
  UpdateRolePermissionsInput,
} from "./permissions.types.js";

// ==================================================
// PERMISSION CODE SCHEMA
// ==================================================

export const permissionCodeSchema =
  z.enum(PERMISSIONS);

// ==================================================
// LIST PERMISSIONS QUERY
// ==================================================

export const listPermissionsQuerySchema =
  z.object({}).strict();

// ==================================================
// UPDATE ROLE PERMISSIONS PARAMS
// ==================================================

export const updateRolePermissionsParamsSchema =
  z.object({
    roleId: roleEntityIdSchema,
  }).strict();

// ==================================================
// UPDATE ROLE PERMISSIONS BODY
// ==================================================

export const updateRolePermissionsBodySchema =
  z.object({
    permissionCodes: z
      .array(permissionCodeSchema)

      .min(
        1,
        "Phải cung cấp ít nhất một quyền.",
      )

      .max(
        EXPECTED_PERMISSION_COUNT,
        "Số lượng quyền vượt quá giới hạn.",
      )

      .refine(
        (codes) =>
          new Set(codes).size === codes.length,

        "Danh sách quyền không được trùng lặp.",
      ),
  }).strict();

// ==================================================
// VALIDATE LIST PERMISSIONS QUERY
// ==================================================

export function validateListPermissionsQuery(
  query: unknown,
): void {
  listPermissionsQuerySchema.parse(query);
}

// ==================================================
// VALIDATE UPDATE ROLE PERMISSIONS INPUT
// ==================================================

export function validateUpdateRolePermissionsInput(
  params: unknown,

  body: unknown,
): UpdateRolePermissionsInput {
  const validatedParams =
    updateRolePermissionsParamsSchema.parse(
      params,
    );

  const validatedBody =
    updateRolePermissionsBodySchema.parse(
      body,
    );

  return {
    roleId:
      validatedParams.roleId,

    permissionCodes:
      validatedBody.permissionCodes,
  };
}