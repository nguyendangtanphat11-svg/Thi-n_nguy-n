import {
  z,
} from "zod";

import {
  ROLES,
} from "../../constants/roles.js";

import type {
  AssignUserRoleInput,
} from "./roles.types.js";

// ==================================================
// MYSQL UNSIGNED BIGINT LIMIT
// ==================================================

const MAX_UNSIGNED_BIGINT =
  18446744073709551615n;

// ==================================================
// ID VALIDATION
// ==================================================

export const roleEntityIdSchema = z
  .string()
  .regex(
    /^[1-9][0-9]{0,19}$/,
    "Định danh không hợp lệ.",
  )
  .refine(
    (value) =>
      /^[1-9][0-9]{0,19}$/.test(value) &&
      BigInt(value) <= MAX_UNSIGNED_BIGINT,

    "Định danh vượt quá giới hạn cho phép.",
  )
  .transform(
    (value) => BigInt(value),
  );

// ==================================================
// ROLE CODE SCHEMA
// ==================================================

export const roleCodeSchema =
  z.enum(ROLES);

// ==================================================
// LIST ROLES QUERY
// ==================================================

export const listRolesQuerySchema =
  z.object({}).strict();

// ==================================================
// ASSIGN ROLE PARAMS
// ==================================================

export const assignRoleParamsSchema = z
  .object({
    userId: roleEntityIdSchema,
  })
  .strict();

// ==================================================
// ASSIGN ROLE BODY
// ==================================================

export const assignRoleBodySchema = z
  .object({
    roleCode: roleCodeSchema,
  })
  .strict();

// ==================================================
// VALIDATE LIST ROLES INPUT
// ==================================================

export function validateListRolesQuery(
  query: unknown,
): void {
  listRolesQuerySchema.parse(query);
}

// ==================================================
// VALIDATE ASSIGN ROLE INPUT
// ==================================================

export function validateAssignRoleInput(
  params: unknown,
  body: unknown,
): AssignUserRoleInput {
  const validatedParams =
    assignRoleParamsSchema.parse(params);

  const validatedBody =
    assignRoleBodySchema.parse(body);

  return {
    userId: validatedParams.userId,

    roleCode: validatedBody.roleCode,
  };
}