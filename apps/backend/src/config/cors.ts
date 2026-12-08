import type {
  CorsOptions,
} from "cors";

import {
  isAllowedOrigin,
} from "./allowed-origins.js";

// ==================================================
// CORS CONFIGURATION
// ==================================================

export const corsOptions: CorsOptions = {

  // ================================================
  // 1. ORIGIN VALIDATION
  // ================================================

  origin: (
    origin,
    callback,
  ): void => {

    try {

      // Requests without Origin may come from
      // native clients or server-to-server clients.
      //
      // Do not add CORS headers for these requests.

      if (origin === undefined) {

        callback(
          null,
          false,
        );

        return;
      }

      // Only exact configured origins are allowed.

      callback(
        null,

        isAllowedOrigin(origin),
      );

    } catch (error: unknown) {

      callback(
        error instanceof Error

          ? error

          : new Error(
              "Invalid CORS configuration.",
            ),
      );
    }
  },

  // ================================================
  // 2. ALLOW CREDENTIALS
  // ================================================

  credentials: true,

  // ================================================
  // 3. ALLOWED HTTP METHODS
  // ================================================

  methods: [
    "GET",
    "HEAD",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  // ================================================
  // 4. ALLOWED REQUEST HEADERS
  // ================================================

  allowedHeaders: [

    "Accept",

    "Content-Type",

    "Authorization",

    "X-CC-Auth",
  ],

  // ================================================
  // 5. EXPOSED RESPONSE HEADERS
  // ================================================

  exposedHeaders: [

    "Retry-After",

    "RateLimit",

    "RateLimit-Policy",
  ],

  // ================================================
  // 6. PREFLIGHT CONFIGURATION
  // ================================================

  preflightContinue: false,

  optionsSuccessStatus: 204,

  // Cache successful preflight requests
  // for a maximum of 10 minutes.

  maxAge: 600,
};