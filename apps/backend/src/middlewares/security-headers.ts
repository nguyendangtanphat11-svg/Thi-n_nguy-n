import type {
  RequestHandler,
} from "express";

// ==================================================
// HTTP SECURITY HEADERS
// ==================================================

export const securityHeaders:
  RequestHandler = (
    req,
    res,
    next,
  ): void => {

    // ==============================================
    // 1. MIME SNIFFING PROTECTION
    // ==============================================

    res.setHeader(
      "X-Content-Type-Options",

      "nosniff",
    );

    // ==============================================
    // 2. CLICKJACKING PROTECTION
    // ==============================================

    res.setHeader(
      "X-Frame-Options",

      "DENY",
    );

    // ==============================================
    // 3. REFERRER INFORMATION PROTECTION
    // ==============================================

    res.setHeader(
      "Referrer-Policy",

      "no-referrer",
    );

    // ==============================================
    // 4. BROWSER FEATURE RESTRICTIONS
    // ==============================================

    res.setHeader(
      "Permissions-Policy",

      "camera=(), microphone=(), geolocation=()",
    );

    // ==============================================
    // 5. CROSS-DOMAIN POLICY RESTRICTION
    // ==============================================

    res.setHeader(
      "X-Permitted-Cross-Domain-Policies",

      "none",
    );

    // ==============================================
    // 6. CONTENT SECURITY POLICY
    // ==============================================

    // COMMUNITY CONNECT backend is currently
    // designed as a JSON API.

    res.setHeader(
      "Content-Security-Policy",

      "default-src 'none'; " +
      "frame-ancestors 'none'; " +
      "base-uri 'none'; " +
      "form-action 'none'",
    );

    // ==============================================
    // 7. HTTP STRICT TRANSPORT SECURITY
    // ==============================================

    // Apply HSTS only to production HTTPS requests.

    if (
      process.env.NODE_ENV === "production" &&

      req.secure
    ) {

      res.setHeader(
        "Strict-Transport-Security",

        "max-age=31536000",
      );
    }

    // ==============================================
    // 8. CONTINUE REQUEST
    // ==============================================

    next();
  };