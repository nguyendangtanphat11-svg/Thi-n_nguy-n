import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { z } from "zod";

import {
  getAuthConfig,
} from "../../config/auth.js";

import {
  AuthError,
} from "../../errors/auth.error.js";

import {
  getAuthenticatedPrincipal,
} from "../../middlewares/authentication.middleware.js";

import {
  recordRateLimitAudit,
} from "../../services/security-audit.service.js";

import {
  AccountRateLimitError,
} from "./account-rate-limit.service.js";

import {
  loginUser,
} from "./login.service.js";

import {
  refreshSession,
  logoutSessionByRefreshToken,
} from "./session.service.js";

import {
  setRefreshCookie,
  clearRefreshCookie,
  readRefreshCookie,
} from "./session-http.middleware.js";

// ==================================================
// EMPTY REQUEST BODY SCHEMA
// ==================================================

const emptyBodySchema =
  z.object({}).strict();

// ==================================================
// ACCOUNT RATE LIMIT ERROR HANDLER
// ==================================================

async function handleAccountRateLimitError(
  error: unknown,

  res: Response,
): Promise<boolean> {

  if (
    !(error instanceof AccountRateLimitError)
  ) {
    return false;
  }

  // Record sampled security audit event.

  await recordRateLimitAudit(
    "ACCOUNT",
    "login",
  );

  res.setHeader(
    "Retry-After",
    String(error.retryAfter),
  );

  res.setHeader(
    "Cache-Control",
    "no-store",
  );

  res.status(error.statusCode).json({
    error: {
      code: error.code,

      message: error.message,
    },
  });

  return true;
}

// ==================================================
// LOGIN CONTROLLER
// ==================================================

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {

  try {

    const config =
      getAuthConfig();

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    const result = await loginUser(
      req.body,
      {
        allowAdminMfaChallenge: true,
        ipAddress:
          req.ip ?? null,

        userAgent:
          req.get("User-Agent") ?? null,
      },
    );

    // Deliver refresh token using HttpOnly cookie.

    setRefreshCookie(
      res,
      result.refreshToken,
      result.refreshExpiresAt,
      config,
    );

    // Never serialize internal LoginResult.

    res.status(200).json(
      result.response,
    );

  } catch (error: unknown) {

    try {

      if (
        await handleAccountRateLimitError(
          error,
          res,
        )
      ) {
        return;
      }

    } catch (handlerError: unknown) {

      next(handlerError);

      return;
    }

    next(error);
  }
}

// ==================================================
// REFRESH CONTROLLER
// ==================================================

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {

  try {

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    emptyBodySchema.parse(req.body);

    const config =
      getAuthConfig();

    const token =
      readRefreshCookie(
        req,
        config,
      );

    try {

      const result =
        await refreshSession(token);

      setRefreshCookie(
        res,
        result.refreshToken,
        result.refreshExpiresAt,
        config,
      );

      res.status(200).json(
        result.response,
      );

    } catch (error: unknown) {

      if (
        error instanceof AuthError &&
        error.code === "INVALID_REFRESH_TOKEN"
      ) {

        clearRefreshCookie(
          res,
          config,
        );
      }

      throw error;
    }

  } catch (error: unknown) {

    next(error);
  }
}

// ==================================================
// LOGOUT CONTROLLER
// ==================================================

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {

  try {

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    emptyBodySchema.parse(req.body);

    const config =
      getAuthConfig();

    const token =
      readRefreshCookie(
        req,
        config,
      );

    await logoutSessionByRefreshToken(
      token,
    );

    clearRefreshCookie(
      res,
      config,
    );

    res.status(204).end();

  } catch (error: unknown) {

    next(error);
  }
}

// ==================================================
// CURRENT AUTHENTICATED USER
// ==================================================

export async function meController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {

  try {

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    const principal =
      getAuthenticatedPrincipal(req);

    res.status(200).json({
      user: principal.user,

      session: principal.session,

      permissions: principal.permissions,
    });

  } catch (error: unknown) {

    next(error);
  }
}
