import type {
  Request,
  Response,
  RequestHandler,
  CookieOptions,
} from "express";

import {
  getAuthConfig,
} from "../../config/auth.js";

import type {
  AuthConfig,
} from "../../config/auth.js";

import {
  getAllowedOrigins,
} from "../../config/allowed-origins.js";

import {
  AuthError,
} from "../../errors/auth.error.js";

// ==================================================
// COOKIE CONFIGURATION
// ==================================================

const COOKIE_PATH =
  "/api/v1/auth";

const MAX_COOKIE_HEADER_LENGTH =
  8192;

const MAX_ACCESS_TOKEN_LENGTH =
  4096;

// ==================================================
// CSRF CONFIGURATION
// ==================================================

export const AUTH_CSRF_HEADER =
  "X-CC-Auth";

export const AUTH_CSRF_HEADER_VALUE =
  "1";

// ==================================================
// REFRESH COOKIE NAME
// ==================================================

export function refreshCookieName(
  config: AuthConfig = getAuthConfig(),
): string {

  return config.cookieSecure

    ? "__Secure-cc_refresh"

    : "cc_refresh";
}

// ==================================================
// REFRESH COOKIE OPTIONS
// ==================================================

function refreshCookieOptions(
  config: AuthConfig,
): CookieOptions {

  return {

    // Prevent direct JavaScript access.

    httpOnly: true,

    // Require HTTPS when enabled.

    secure:
      config.cookieSecure,

    // Restrict cross-site cookie delivery.

    sameSite:
      config.cookieSameSite,

    // Only send cookie to authentication APIs.

    path:
      COOKIE_PATH,

    // No Domain attribute.
    // Keep cookie restricted to the current host.
  };
}

// ==================================================
// SET REFRESH COOKIE
// ==================================================

export function setRefreshCookie(
  res: Response,

  token: string,

  expiresAt: Date,

  config: AuthConfig = getAuthConfig(),
): void {

  res.cookie(
    refreshCookieName(config),

    token,

    {
      ...refreshCookieOptions(config),

      expires:
        expiresAt,
    },
  );
}

// ==================================================
// CLEAR REFRESH COOKIE
// ==================================================

export function clearRefreshCookie(
  res: Response,

  config: AuthConfig = getAuthConfig(),
): void {

  // Use the same name and scope
  // as the original refresh cookie.

  res.clearCookie(
    refreshCookieName(config),

    refreshCookieOptions(config),
  );
}

// ==================================================
// READ REFRESH COOKIE
// ==================================================

export function readRefreshCookie(
  req: Request,

  config: AuthConfig = getAuthConfig(),
): string | null {

  const header =
    req.headers.cookie;

  // ================================================
  // 1. VALIDATE COOKIE HEADER
  // ================================================

  if (
    typeof header !== "string" ||

    header.length >
      MAX_COOKIE_HEADER_LENGTH
  ) {

    return null;
  }

  // ================================================
  // 2. FIND EXPECTED COOKIE
  // ================================================

  const cookieName =
    refreshCookieName(config);

  const values: string[] = [];

  for (
    const item of header.split(";")
  ) {

    const separator =
      item.indexOf("=");

    if (separator < 0) {

      continue;
    }

    const name = item

      .slice(0, separator)

      .trim();

    if (name !== cookieName) {

      continue;
    }

    values.push(

      item
        .slice(separator + 1)
        .trim(),
    );
  }

  // ================================================
  // 3. REJECT DUPLICATE COOKIES
  // ================================================

  if (values.length !== 1) {

    return null;
  }

  // ================================================
  // 4. RETURN COOKIE VALUE
  // ================================================

  return values[0] || null;
}

// ==================================================
// READ BEARER ACCESS TOKEN
// ==================================================

export function readBearerToken(
  req: Request,
): string {

  const authorization =
    req.get("Authorization");

  const match =
    authorization?.match(
      /^Bearer ([^\s,]+)$/i,
    );

  const token =
    match?.[1];

  if (
    !token ||

    token.length >
      MAX_ACCESS_TOKEN_LENGTH
  ) {

    throw new AuthError(
      "INVALID_ACCESS_TOKEN",

      401,

      "Phiên xác thực không hợp lệ hoặc đã hết hạn.",
    );
  }

  return token;
}

// ==================================================
// NO CACHE FOR AUTH RESPONSES
// ==================================================

export const noAuthCache:
  RequestHandler = (
    _req,
    res,
    next,
  ): void => {

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    res.setHeader(
      "Pragma",
      "no-cache",
    );

    next();
  };

// ==================================================
// FORBIDDEN COOKIE REQUEST RESPONSE
// ==================================================

function denyCookieRequest(
  res: Response,
): void {

  res.setHeader(
    "Cache-Control",
    "no-store",
  );

  res.status(403).json({
    error: {
      code:
        "AUTH_REQUEST_FORBIDDEN",

      message:
        "Yêu cầu xác thực không được phép.",
    },
  });
}

// ==================================================
// COOKIE REQUEST CSRF PROTECTION
// ==================================================

export const protectCookieRequest:
  RequestHandler = (
    req,
    res,
    next,
  ): void => {

    try {

      // ============================================
      // 1. READ SECURITY HEADERS
      // ============================================

      const origin =
        req.get("Origin");

      const requestHeader =
        req.get(AUTH_CSRF_HEADER);

      const fetchSite =
        req.get("Sec-Fetch-Site");

      // ============================================
      // 2. REQUIRE CUSTOM CSRF HEADER
      // ============================================

      if (
        requestHeader !==
          AUTH_CSRF_HEADER_VALUE
      ) {

        denyCookieRequest(res);

        return;
      }

      // ============================================
      // 3. LOAD SHARED ORIGIN ALLOWLIST
      // ============================================

      const allowedOrigins =
        getAllowedOrigins();

      const trustedOrigin =

        origin !== undefined &&

        allowedOrigins.has(origin);

      // ============================================
      // 4. REJECT UNTRUSTED ORIGIN
      // ============================================

      if (
        origin !== undefined &&
        !trustedOrigin
      ) {

        denyCookieRequest(res);

        return;
      }

      // ============================================
      // 5. CHECK CROSS-SITE REQUESTS
      // ============================================

      if (
        fetchSite === "cross-site" &&
        !trustedOrigin
      ) {

        denyCookieRequest(res);

        return;
      }

      // ============================================
      // 6. CHECK SAME-SITE BROWSER REQUESTS
      // ============================================

      // Same-site does not necessarily mean
      // same-origin or trusted origin.

      if (
        fetchSite === "same-site" &&
        !trustedOrigin
      ) {

        denyCookieRequest(res);

        return;
      }

      // ============================================
      // 7. CONTINUE VALIDATED REQUEST
      // ============================================

      // Non-browser clients may omit Origin.
      // They must still provide the custom header.

      next();

    } catch (error: unknown) {

      next(error);
    }
  };