import express, {
  Router,
} from "express";
import { requestPasswordResetController, confirmPasswordResetController, verifyPasswordResetOtpController } from "./password-reset.controller.js";
import { mfaRouter } from "./mfa/mfa.routes.js";

import type {
  RequestHandler,
  ErrorRequestHandler,
} from "express";

import {
  rateLimit,
} from "express-rate-limit";

import {
  ZodError,
} from "zod";

import {
  AuthError,
} from "../../errors/auth.error.js";

import {
  EmailConfigurationError,
} from "../../integrations/email/email.service.js";

import {
  requireAuthentication,
} from "../../middlewares/authentication.middleware.js";

import {
  recordRateLimitAudit,
} from "../../services/security-audit.service.js";

import type {
  AuthAuditEndpoint,
} from "../../services/security-audit.service.js";

import {
  registerController,
  verifyEmailController,
  resendVerificationController,
} from "./auth.controller.js";

import {
  loginController,
  refreshController,
  logoutController,
  meController,
} from "./session.controller.js";

import {
  listSessionsController,
  revokeSessionController,
  revokeOtherSessionsController,
} from "./session-management.controller.js";

import {
  noAuthCache,
  protectCookieRequest,
} from "./session-http.middleware.js";

// ==================================================
// AUTH ROUTER
// ==================================================

export const authRouter =
  Router();

// ==================================================
// IP RATE LIMIT CONFIGURATION
// ==================================================

const RATE_LIMIT_WINDOW_MS =
  15 * 60 * 1000;

export const AUTH_IP_RATE_LIMIT_CONFIG =
  Object.freeze({
    windowMs: RATE_LIMIT_WINDOW_MS,

    register: 30,

    verifyEmail: 20,

    resendVerification: 5,

    login: 20,

    refresh: 30,

    logout: 30,

    me: 120,
    passwordResets: 5,
    passwordResetConfirm: 20,
    sessions: 120,
    revokeSession: 30,
    revokeOtherSessions: 10,
  });

// ==================================================
// CREATE IP RATE LIMITER
// ==================================================

function createAuthLimiter(
  endpoint: AuthAuditEndpoint,

  limit: number,

  message: string,
): RequestHandler {

  return rateLimit({

    windowMs:
      AUTH_IP_RATE_LIMIT_CONFIG.windowMs,

    limit,

    statusCode: 429,

    standardHeaders: "draft-8",

    legacyHeaders: false,

    skipSuccessfulRequests: false,

    skipFailedRequests: false,

    passOnStoreError: false,

    validate: true,

    handler: async (
      _req,
      res,
      next,
    ): Promise<void> => {

      try {

        // Record sampled rate limit audit.

        await recordRateLimitAudit(
          "IP",
          endpoint,
        );

        res.setHeader(
          "Cache-Control",
          "no-store",
        );

        res.status(429).json({
          error: {
            code: "RATE_LIMIT_EXCEEDED",

            message,
          },
        });

      } catch (error: unknown) {

        next(error);
      }
    },
  });
}

// ==================================================
// AUTH RATE LIMITERS
// ==================================================

const registerLimiter =
  createAuthLimiter(

    "register",

    AUTH_IP_RATE_LIMIT_CONFIG.register,

    "Quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau.",
  );

const verifyEmailLimiter =
  createAuthLimiter(

    "verify-email",

    AUTH_IP_RATE_LIMIT_CONFIG.verifyEmail,

    "Quá nhiều yêu cầu xác minh email. Vui lòng thử lại sau.",
  );

const resendVerificationLimiter =
  createAuthLimiter(

    "resend-verification",

    AUTH_IP_RATE_LIMIT_CONFIG.resendVerification,

    "Quá nhiều yêu cầu gửi lại email. Vui lòng thử lại sau.",
  );

const loginLimiter =
  createAuthLimiter(

    "login",

    AUTH_IP_RATE_LIMIT_CONFIG.login,

    "Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau.",
  );

const refreshLimiter =
  createAuthLimiter(

    "refresh",

    AUTH_IP_RATE_LIMIT_CONFIG.refresh,

    "Quá nhiều yêu cầu làm mới phiên. Vui lòng thử lại sau.",
  );

const logoutLimiter =
  createAuthLimiter(

    "logout",

    AUTH_IP_RATE_LIMIT_CONFIG.logout,

    "Quá nhiều yêu cầu đăng xuất. Vui lòng thử lại sau.",
  );

const meLimiter =
  createAuthLimiter(

    "me",

    AUTH_IP_RATE_LIMIT_CONFIG.me,

    "Quá nhiều yêu cầu. Vui lòng thử lại sau.",
  );

// ==================================================
// SESSION MANAGEMENT LIMITERS
// ==================================================

const sessionsLimiter = createAuthLimiter(
  "sessions", AUTH_IP_RATE_LIMIT_CONFIG.sessions,
  "Quá nhiều yêu cầu xem phiên. Vui lòng thử lại sau.",
);

const revokeSessionLimiter = createAuthLimiter(
  "sessions/revoke", AUTH_IP_RATE_LIMIT_CONFIG.revokeSession,
  "Quá nhiều yêu cầu thu hồi phiên. Vui lòng thử lại sau.",
);

const revokeOtherSessionsLimiter = createAuthLimiter(
  "sessions/others", AUTH_IP_RATE_LIMIT_CONFIG.revokeOtherSessions,
  "Quá nhiều yêu cầu thu hồi phiên. Vui lòng thử lại sau.",
);

// These Bearer-only endpoints do not consume request bodies or cookies.
const requireBodylessSessionRequest: RequestHandler = (req, res, next): void => {
  const length = req.get("Content-Length");
  if (
    req.get("Transfer-Encoding") !== undefined ||
    (length !== undefined && length !== "0")
  ) {
    res.status(400).json({
      error: {
        code: "INVALID_REQUEST_BODY",
        message: "API quản lý phiên không nhận request body.",
      },
    });
    return;
  }
  next();
};

// ==================================================
// REQUIRE JSON CONTENT TYPE
// ==================================================

const requireJson: RequestHandler = (
  req,
  res,
  next,
): void => {

  if (!req.is("application/json")) {

    res.status(415).json({
      error: {
        code: "UNSUPPORTED_MEDIA_TYPE",

        message:
          "Content-Type phải là application/json.",
      },
    });

    return;
  }

  next();
};

// ==================================================
// AUTH JSON BODY PARSER
// ==================================================

const authJsonParser =
  express.json({
    limit: "16kb",

    strict: true,

    inflate: false,
  });

authRouter.post("/password-resets", noAuthCache,
  createAuthLimiter("password-resets", AUTH_IP_RATE_LIMIT_CONFIG.passwordResets, "Quá nhiều yêu cầu. Vui lòng thử lại sau."),
  requireJson, authJsonParser, requestPasswordResetController);

authRouter.post("/password-resets/verify", noAuthCache,
  createAuthLimiter("password-resets/confirm", AUTH_IP_RATE_LIMIT_CONFIG.passwordResetConfirm, "Quá nhiều yêu cầu. Vui lòng thử lại sau."),
  requireJson, authJsonParser, verifyPasswordResetOtpController);

authRouter.post("/password-resets/confirm", noAuthCache,
  createAuthLimiter("password-resets/confirm", AUTH_IP_RATE_LIMIT_CONFIG.passwordResetConfirm, "Quá nhiều yêu cầu. Vui lòng thử lại sau."),
  requireJson, authJsonParser, confirmPasswordResetController);

// ==================================================
// REGISTER ROUTE
// ==================================================

authRouter.post(
  "/register",

  noAuthCache,

  registerLimiter,

  requireJson,

  authJsonParser,

  registerController,
);

// ==================================================
// VERIFY EMAIL ROUTE
// ==================================================

authRouter.post(
  "/verify-email",

  noAuthCache,

  verifyEmailLimiter,

  requireJson,

  authJsonParser,

  verifyEmailController,
);

// ==================================================
// RESEND VERIFICATION ROUTE
// ==================================================

authRouter.post(
  "/resend-verification",

  noAuthCache,

  resendVerificationLimiter,

  requireJson,

  authJsonParser,

  resendVerificationController,
);

// ==================================================
// LOGIN ROUTE
// ==================================================

authRouter.post(
  "/login",

  noAuthCache,

  loginLimiter,

  protectCookieRequest,

  requireJson,

  authJsonParser,

  loginController,
);

// ==================================================
// REFRESH ROUTE
// ==================================================

authRouter.post(
  "/refresh",

  noAuthCache,

  refreshLimiter,

  protectCookieRequest,

  requireJson,

  authJsonParser,

  refreshController,
);

// ==================================================
// LOGOUT ROUTE
// ==================================================

authRouter.post(
  "/logout",

  noAuthCache,

  logoutLimiter,

  protectCookieRequest,

  requireJson,

  authJsonParser,

  logoutController,
);

// ==================================================
// CURRENT USER ROUTE
// ==================================================

authRouter.get(
  "/me",

  noAuthCache,

  meLimiter,

  requireAuthentication,

  meController,
);

// ==================================================
// ADVANCED SESSION MANAGEMENT ROUTES
// ==================================================

authRouter.get(
  "/sessions",
  noAuthCache,
  sessionsLimiter,
  requireAuthentication,
  requireBodylessSessionRequest,
  listSessionsController,
);

// Register the fixed path before the parameterized path.
authRouter.delete(
  "/sessions/others",
  noAuthCache,
  revokeOtherSessionsLimiter,
  requireAuthentication,
  requireBodylessSessionRequest,
  revokeOtherSessionsController,
);

authRouter.delete(
  "/sessions/:sessionId",
  noAuthCache,
  revokeSessionLimiter,
  requireAuthentication,
  requireBodylessSessionRequest,
  revokeSessionController,
);

// ==================================================
// BODY PARSER ERROR TYPE
// ==================================================

function getErrorType(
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
// AUTH ERROR HANDLER
// ==================================================

const authErrorHandler:
  ErrorRequestHandler = (
    error,
    _req,
    res,
    next,
  ): void => {

    // ==============================================
    // 1. RESPONSE ALREADY SENT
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
    // 2. ZOD VALIDATION ERRORS
    // ==============================================

    if (error instanceof ZodError) {

      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",

          message:
            "Dữ liệu đầu vào không hợp lệ.",

          details: error.issues.map(
            (issue) => ({
              field: issue.path
                .map(String)
                .join("."),

              message: issue.message,
            }),
          ),
        },
      });

      return;
    }

    // ==============================================
    // 3. AUTHENTICATION / AUTHORIZATION ERRORS
    // ==============================================

    if (error instanceof AuthError) {

      res.status(error.statusCode).json({
        error: {
          code: error.code,

          message: error.message,
        },
      });

      return;
    }

    // ==============================================
    // 4. EMAIL CONFIGURATION ERRORS
    // ==============================================

    if (
      error instanceof EmailConfigurationError
    ) {

      res.status(503).json({
        error: {
          code: "EMAIL_SERVICE_UNAVAILABLE",

          message:
            "Dịch vụ email tạm thời không khả dụng.",
        },
      });

      return;
    }

    const errorType =
      getErrorType(error);

    // ==============================================
    // 5. INVALID JSON
    // ==============================================

    if (
      errorType === "entity.parse.failed"
    ) {

      res.status(400).json({
        error: {
          code: "INVALID_JSON",

          message:
            "JSON không hợp lệ.",
        },
      });

      return;
    }

    // ==============================================
    // 6. INVALID REQUEST BODY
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
    // 7. PAYLOAD TOO LARGE
    // ==============================================

    if (
      errorType === "entity.too.large"
    ) {

      res.status(413).json({
        error: {
          code: "PAYLOAD_TOO_LARGE",

          message:
            "Dữ liệu gửi lên vượt quá giới hạn cho phép.",
        },
      });

      return;
    }

    // ==============================================
    // 8. UNSUPPORTED ENCODING OR CHARSET
    // ==============================================

    if (
      errorType === "encoding.unsupported" ||
      errorType === "charset.unsupported"
    ) {

      res.status(415).json({
        error: {
          code: "UNSUPPORTED_MEDIA_TYPE",

          message:
            "Định dạng mã hóa dữ liệu không được hỗ trợ.",
        },
      });

      return;
    }

    // ==============================================
    // 9. UNEXPECTED SERVER ERROR
    // ==============================================

    // Never log passwords, tokens,
    // cookies or request bodies.

    if (
      process.env.NODE_ENV === "development"
    ) {

      console.error(
        "[AUTH] Unexpected error:",

        error instanceof Error
          ? error.name
          : "UnknownError",
      );
    }

    res.status(500).json({
      error: {
        code: "INTERNAL_SERVER_ERROR",

        message:
          "Đã xảy ra lỗi máy chủ.",
      },
    });
  };

// ==================================================
// REGISTER AUTH ERROR HANDLER
// ==================================================

// B04.11 — dedicated Web-only MFA router; independent fail-closed flag.
authRouter.use("/mfa", mfaRouter);

authRouter.use(
  authErrorHandler,
);
