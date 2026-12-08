import express, {
  Router,
} from "express";

import type {
  RequestHandler,
  ErrorRequestHandler,
} from "express";

import {
  ZodError,
} from "zod";

import {
  ROLES,
} from "../../constants/roles.js";

import {
  PERMISSIONS,
} from "../../constants/permissions.js";

import {
  requireAuthentication,
} from "../../middlewares/authentication.middleware.js";

import {
  requireRole,
  requirePermission,
} from "../../middlewares/authorization.middleware.js";

import {
  listRolesController,
  assignUserRoleController,
} from "./roles.controller.js";

import {
  RolesError,
} from "./roles.types.js";

// ==================================================
// ROLES ROUTER
// ==================================================

export const rolesRouter =
  Router();

// ==================================================
// PREVENT RESPONSE CACHING
// ==================================================

const noRolesCache: RequestHandler = (
  _req,
  res,
  next,
): void => {
  res.setHeader(
    "Cache-Control",
    "no-store",
  );

  next();
};

// ==================================================
// REQUIRE JSON CONTENT TYPE
// ==================================================

const requireRolesJson: RequestHandler = (
  req,
  _res,
  next,
): void => {
  if (!req.is("application/json")) {
    next(
      new RolesError(
        "UNSUPPORTED_MEDIA_TYPE",

        415,

        "Content-Type phải là application/json.",
      ),
    );

    return;
  }

  next();
};

// ==================================================
// ROLES JSON PARSER
// ==================================================

const rolesJsonParser =
  express.json({
    limit: "4kb",

    strict: true,

    inflate: false,
  });

// ==================================================
// GET ROLE LIST
// ==================================================

rolesRouter.get(
  "/admin/roles",

  noRolesCache,

  requireAuthentication,

  requireRole(ROLES.ADMIN),

  requirePermission(
    PERMISSIONS.ROLE_MANAGE,
  ),

  listRolesController,
);

// ==================================================
// ASSIGN USER ROLE
// ==================================================

rolesRouter.post(
  "/admin/users/:userId/roles",

  noRolesCache,

  requireAuthentication,

  requireRole(ROLES.ADMIN),

  requirePermission(
    PERMISSIONS.ROLE_MANAGE,
  ),

  requireRolesJson,

  rolesJsonParser,

  assignUserRoleController,
);

// ==================================================
// EXTRACT BODY PARSER ERROR TYPE
// ==================================================

function getBodyParserErrorType(
  error: unknown,
): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    typeof error.type === "string"
  ) {
    return error.type;
  }

  return undefined;
}

// ==================================================
// ROLES ERROR HANDLER
// ==================================================

const rolesErrorHandler:
  ErrorRequestHandler = (
    error: unknown,
    _req,
    res,
    next,
  ): void => {
    if (res.headersSent) {
      next(error);

      return;
    }

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    // ==============================================
    // ZOD VALIDATION ERROR
    // ==============================================

    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",

          message:
            "Dữ liệu đầu vào không hợp lệ.",

          details: error.issues.map(
            (issue) => ({
              field:
                issue.path.map(String).join("."),

              message: issue.message,
            }),
          ),
        },
      });

      return;
    }

    // ==============================================
    // ROLE BUSINESS ERROR
    // ==============================================

    if (error instanceof RolesError) {
      res.status(error.statusCode).json({
        error: {
          code: error.code,

          message: error.message,
        },
      });

      return;
    }

    const errorType =
      getBodyParserErrorType(error);

    // ==============================================
    // INVALID JSON
    // ==============================================

    if (
      errorType === "entity.parse.failed"
    ) {
      res.status(400).json({
        error: {
          code: "INVALID_JSON",

          message: "JSON không hợp lệ.",
        },
      });

      return;
    }

    // ==============================================
    // INVALID REQUEST BODY
    // ==============================================

    if (
      errorType === "request.aborted" ||
      errorType === "request.size.invalid"
    ) {
      res.status(400).json({
        error: {
          code: "INVALID_REQUEST_BODY",

          message:
            "Request body không hợp lệ.",
        },
      });

      return;
    }

    // ==============================================
    // PAYLOAD TOO LARGE
    // ==============================================

    if (
      errorType === "entity.too.large"
    ) {
      res.status(413).json({
        error: {
          code: "PAYLOAD_TOO_LARGE",

          message:
            "Dữ liệu vượt quá giới hạn cho phép.",
        },
      });

      return;
    }

    // ==============================================
    // UNSUPPORTED ENCODING
    // ==============================================

    if (
      errorType === "encoding.unsupported" ||
      errorType === "charset.unsupported"
    ) {
      res.status(415).json({
        error: {
          code: "UNSUPPORTED_MEDIA_TYPE",

          message:
            "Định dạng mã hóa không được hỗ trợ.",
        },
      });

      return;
    }

    // Authentication errors and unexpected errors
    // are handled by the existing global handler.
    next(error);
  };

// ==================================================
// REGISTER ROLE ERROR HANDLER
// ==================================================

rolesRouter.use(
  rolesErrorHandler,
);