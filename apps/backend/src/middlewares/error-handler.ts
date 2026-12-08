import type {
  ErrorRequestHandler,
} from "express";

import {
  HttpError,
} from "../errors/http-error.js";

import {
  AuthError,
} from "../errors/auth.error.js";

import {
  AccountRateLimitError,
} from "../modules/auth/account-rate-limit.service.js";

// ==================================================
// GLOBAL ERROR HANDLER
// ==================================================

// Numeric database diagnostics only. Never log adapter message, SQL, or parameters.
function safeDatabaseCodes(error:unknown):Record<string,string>{
 const result:Record<string,string>={};
 const visit=(value:unknown,depth:number)=>{
  if(depth>5||typeof value!=='object'||value===null)return;
  const row=value as Record<string,unknown>;
  for(const key of ['originalCode','errno','sqlState','sqlstate','code']){
   const x=row[key];if((typeof x==='number'||typeof x==='string')&&/^(?:[0-9]{3,5}|[0-9A-Z]{5}|ER_[A-Z0-9_]{1,60})$/.test(String(x)))result[key]=String(x);
  }
  for(const key of ['meta','driverAdapterError','cause'])visit(row[key],depth+1);
 };
 visit(error,0);return result;
}

export const errorHandler:
  ErrorRequestHandler = (
    error: unknown,
    _request,
    response,
    next,
  ): void => {

    // ==============================================
    // 1. RESPONSE ALREADY SENT
    // ==============================================

    if (response.headersSent) {

      next(error);

      return;
    }

    // ==============================================
    // 2. PREVENT ERROR RESPONSE CACHING
    // ==============================================

    response.setHeader(
      "Cache-Control",

      "no-store",
    );

    // ==============================================
    // 3. ACCOUNT RATE LIMIT ERRORS
    // ==============================================

    if (
      error instanceof AccountRateLimitError
    ) {

      response.setHeader(
        "Retry-After",

        String(error.retryAfter),
      );

      response.status(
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

    // ==============================================
    // 4. AUTHENTICATION AND AUTHORIZATION ERRORS
    // ==============================================

    if (
      error instanceof AuthError
    ) {

      response.status(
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

    // ==============================================
    // 5. EXISTING HTTP ERRORS
    // ==============================================

    if (
      error instanceof HttpError
    ) {

      response.status(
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

    // ==============================================
    // 6. UNEXPECTED SERVER ERRORS
    // ==============================================

    // Never log raw error objects, passwords,
    // database credentials, cookies or tokens.

   console.error(
  "[BACKEND] Unexpected server error.",
);

    // PROD-02.1B: sanitized production diagnostics.
    if (process.env.NODE_ENV === "production") {
      try {
        const codes: Record<string, string> = {};

        const inspect = (
          value: unknown,
          depth = 0
        ): void => {
          if (
            depth > 5 ||
            typeof value !== "object" ||
            value === null
          ) return;

          const row = value as Record<string, unknown>;

          for (const key of [
            "code", "errorCode", "originalCode",
            "errno", "sqlState", "sqlstate"
          ]) {
            const item = row[key];

            if (
              (typeof item === "string" ||
               typeof item === "number") &&
              /^(?:P[0-9]{4}|[0-9]{3,5}|[0-9A-Z]{5}|ER_[A-Z0-9_]{1,60})$/.test(String(item))
            ) {
              codes[`${depth}.${key}`] = String(item);
            }
          }

          for (const key of [
            "meta", "cause", "driverAdapterError"
          ]) {
            inspect(row[key], depth + 1);
          }
        };

        inspect(error);

        const knownNames = [
          "Error",
          "TypeError",
          "RangeError",
          "SyntaxError",
          "ReferenceError",
          "DriverAdapterError",
          "PrismaClientKnownRequestError",
          "PrismaClientUnknownRequestError",
          "PrismaClientValidationError",
          "PrismaClientInitializationError"
        ];

        const name =
          error instanceof Error &&
          knownNames.includes(error.name)
            ? error.name
            : "UnknownError";

        const route: unknown = _request.route?.path;

        const safeRoute =
          typeof route === "string" &&
          /^\/[A-Za-z0-9_/:.-]{0,180}$/.test(route)
            ? route
            : "unresolved";

        const frames =
          error instanceof Error
            ? (error.stack ?? "")
                .split("\n")
                .filter(line => /^\s+at\s/.test(line))
                .map(line =>
                  line.match(
                    /\/(?:dist|src)\/((?:modules|middlewares|config|routes)\/[A-Za-z0-9_./-]+\.(?:js|ts):[0-9]+:[0-9]+)\)?$/
                  )?.[1]
                )
                .filter(Boolean)
                .slice(0, 5)
            : [];

        console.error(
          "[PROD-ERROR]",
          JSON.stringify({
            method: _request.method,
            route: safeRoute,
            name,
            databaseCodes: codes,
            location: frames
          })
        );
      } catch {
        console.error("[PROD-ERROR] Diagnostic unavailable.");
      }
    }


if (process.env.NODE_ENV === "development") {
  console.error("[DEBUG]", {
    method: _request.method,
    path: _request.path,
    name: error instanceof Error
      ? error.name
      : "UnknownError",

    code:
      typeof error === "object" &&
      error !== null &&
      "code" in error
        ? error.code
        : undefined,

    databaseCodes: safeDatabaseCodes(error),

    location:
      error instanceof Error
        ? error.stack
            ?.split("\n")
            .filter(line => /^\s+at\s/.test(line))
            .slice(0, 8)
        : undefined,
  });
}

    response.status(500).json({

      error: {

        code:
          "INTERNAL_SERVER_ERROR",

        message:
          "Máy chủ gặp lỗi.",
      },
    });
  };
