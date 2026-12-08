
import { z } from "zod";

import type {
  SessionListQueryDto,
} from "./session-management.dto.js";

// ==================================================
// SESSION MANAGEMENT CONSTANTS
// ==================================================

export const SESSION_MANAGEMENT_CONFIG =
  Object.freeze({

    defaultPageSize: 20,

    maxPageSize: 100,

    maxSessionId: "18446744073709551615",
  });

// ==================================================
// UNSIGNED BIGINT SESSION ID
// ==================================================

const sessionIdSchema = z
  .string()

  .regex(
    /^[1-9][0-9]{0,19}$/,
    "Mã phiên đăng nhập không hợp lệ.",
  )

  .refine(
    (value) => {

      const maximum =
        SESSION_MANAGEMENT_CONFIG.maxSessionId;

      return (
        value.length < maximum.length ||
        (
          value.length === maximum.length &&
          value <= maximum
        )
      );
    },

    {
      message:
        "Mã phiên đăng nhập vượt giới hạn cho phép.",
    },
  );

// ==================================================
// PAGE SIZE SCHEMA
// ==================================================

const pageSizeSchema = z

  .string()

  .regex(
    /^(?:[1-9][0-9]?|100)$/,

    "Số lượng phiên phải từ 1 đến 100.",
  )

  .optional()

  .transform(
    (value) =>
      value === undefined
        ? SESSION_MANAGEMENT_CONFIG.defaultPageSize
        : Number(value),
  );

// ==================================================
// SESSION LIST QUERY SCHEMA
// ==================================================

const sessionListQuerySchema =
  z.object({

    limit: pageSizeSchema,

    cursor: sessionIdSchema.optional(),

  }).strict();

// ==================================================
// VALIDATE SESSION ID
// ==================================================

export function validateManagedSessionId(
  input: unknown,
): string {

  return sessionIdSchema.parse(input);
}

// ==================================================
// VALIDATE SESSION LIST QUERY
// ==================================================

export function validateSessionListQuery(
  input: unknown,
): SessionListQueryDto {

  return sessionListQuerySchema.parse(input);
}
