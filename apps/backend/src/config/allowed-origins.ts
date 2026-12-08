// ==================================================
// COMMUNITY CONNECT V1.2
// ALLOWED ORIGINS CONFIGURATION
// ==================================================

// ==================================================
// PARSE ALLOWED ORIGINS
// ==================================================

export function getAllowedOrigins(
  env: NodeJS.ProcessEnv = process.env,
): ReadonlySet<string> {

  const origins = new Set<string>();

  const configured =
    env.AUTH_ALLOWED_ORIGINS ?? "";

  const isProduction =
    env.NODE_ENV === "production";

  // ================================================
  // PARSE CONFIGURED ORIGINS
  // ================================================

  for (
    const entry of configured.split(",")
  ) {

    const value =
      entry.trim();

    if (!value) {

      continue;
    }

    // ==============================================
    // REJECT WILDCARD AND OPAQUE ORIGINS
    // ==============================================

    if (
      value.includes("*") ||
      value === "null"
    ) {

      throw new Error(
        "Invalid AUTH_ALLOWED_ORIGINS configuration.",
      );
    }

    // ==============================================
    // PARSE ORIGIN URL
    // ==============================================

    let parsed: URL;

    try {

      parsed = new URL(value);

    } catch {

      throw new Error(
        "Invalid AUTH_ALLOWED_ORIGINS configuration.",
      );
    }

    // ==============================================
    // VALIDATE ORIGIN STRUCTURE
    // ==============================================

    if (
      (
        parsed.protocol !== "http:" &&
        parsed.protocol !== "https:"
      ) ||

      parsed.username !== "" ||

      parsed.password !== "" ||

      parsed.origin !== value
    ) {

      throw new Error(
        "Invalid AUTH_ALLOWED_ORIGINS configuration.",
      );
    }

    // ==============================================
    // PRODUCTION REQUIRES HTTPS ORIGINS
    // ==============================================

    if (
      isProduction &&
      parsed.protocol !== "https:"
    ) {

      throw new Error(
        "Production requires HTTPS origins.",
      );
    }

    origins.add(
      parsed.origin,
    );
  }

  return origins;
}

// ==================================================
// CHECK SINGLE ALLOWED ORIGIN
// ==================================================

export function isAllowedOrigin(
  origin: unknown,

  env: NodeJS.ProcessEnv = process.env,
): boolean {

  if (
    typeof origin !== "string" ||
    origin.length === 0 ||
    origin === "null"
  ) {

    return false;
  }

  return getAllowedOrigins(env)
    .has(origin);
}

// ==================================================
// STARTUP VALIDATION
// ==================================================

export function validateAllowedOrigins(
  env: NodeJS.ProcessEnv = process.env,
): void {

  getAllowedOrigins(env);
}