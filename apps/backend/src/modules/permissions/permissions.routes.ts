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
  listPermissionsController,

  updateRolePermissionsController,
} from "./permissions.controller.js";

import {
  PermissionsError,
} from "./permissions.types.js";

// ==================================================
// PERMISSIONS ROUTER
// ==================================================

export const permissionsRouter =
  Router();

// ==================================================
// PREVENT RESPONSE CACHING
// ==================================================

const noPermissionsCache: RequestHandler = (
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

const requirePermissionsJson: RequestHandler = (
  req,

  _res,

  next,
): void => {
  if (!req.is("application/json")) {
    next(
      new PermissionsError(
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
// JSON BODY PARSER
// ==================================================

const permissionsJsonParser =
  express.json({
    limit: "4kb",

    strict: true,

    inflate: false,
  });

// ==================================================
// GET PERMISSIONS
// ==================================================

permissionsRouter.get(
  "/admin/permissions",

  noPermissionsCache,

  requireAuthentication,

  requireRole(
    ROLES.ADMIN,
  ),

  requirePermission(
    PERMISSIONS.PERMISSION_MANAGE,
  ),

  listPermissionsController,
);

// ==================================================
// UPDATE ROLE PERMISSIONS
// ==================================================

permissionsRouter.patch(
  "/admin/roles/:roleId/permissions",

  noPermissionsCache,

  requireAuthentication,

  requireRole(
    ROLES.ADMIN,
  ),

  requirePermission(
    PERMISSIONS.PERMISSION_MANAGE,
  ),

  requirePermissionsJson,

  permissionsJsonParser,

  updateRolePermissionsController,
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
// PERMISSIONS ERROR HANDLER
// ==================================================

const permissionsErrorHandler:
  ErrorRequestHandler = (
    error: unknown,

    _req,

    res,

    next,
  ): void => {
    // ==============================================
    // RESPONSE ALREADY SENT
    // ==============================================

    if (res.headersSent) {
      next(error);

      return;
    }

    res.setHeader(
      "Cache-Control",

      "no-store",
    );

    // ==============================================
    // VALIDATION ERROR
    // ==============================================

    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code:
            "VALIDATION_ERROR",

          message:
            "Dữ liệu đầu vào không hợp lệ.",

          details:
            error.issues.map(
              (issue) => ({
                field:
                  issue.path
                    .map(String)
                    .join("."),

                message:
                  issue.message,
              }),
            ),
        },
      });

      return;
    }

    // ==============================================
    // PERMISSION BUSINESS ERROR
    // ==============================================

    if (error instanceof PermissionsError) {
      res.status(
        error.statusCode,
      ).json({
        error: {
          code:
            error.code,

          message:
            error.message,
        },
      });

      return;
    }

    const errorType =
      getBodyParserErrorType(
        error,
      );

    // ==============================================
    // INVALID JSON
    // ==============================================

    if (
      errorType === "entity.parse.failed"
    ) {
      res.status(400).json({
        error: {
          code:
            "INVALID_JSON",

          message:
            "JSON không hợp lệ.",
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
          code:
            "INVALID_REQUEST_BODY",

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
          code:
            "PAYLOAD_TOO_LARGE",

          message:
            "Dữ liệu vượt quá giới hạn cho phép.",
        },
      });

      return;
    }

    // ==============================================
    // UNSUPPORTED ENCODING OR CHARSET
    // ==============================================

    if (
      errorType === "encoding.unsupported" ||

      errorType === "charset.unsupported"
    ) {
      res.status(415).json({
        error: {
          code:
            "UNSUPPORTED_MEDIA_TYPE",

          message:
            "Định dạng mã hóa không được hỗ trợ.",
        },
      });

      return;
    }

    // ==============================================
    // FORWARD TO GLOBAL ERROR HANDLER
    // ==============================================

    next(error);
  };

// ==================================================
// REGISTER ERROR HANDLER
// ==================================================

permissionsRouter.use(
  permissionsErrorHandler,
);