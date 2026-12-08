
import {
  env,
} from "../config/env.js";

import {
  expectedDatabaseName,
} from "../config/prisma.js";

import type {
  AuthTestEnvironment,
  AuthTestNodeEnvironment,
} from "./auth-test.types.js";

// ==================================================
// AUTH TEST CONFIGURATION
// ==================================================

export const AUTH_TEST_CONFIG = Object.freeze({

  projectName: "COMMUNITY CONNECT V1.2",

  suiteName: "AUTHENTICATION MASTER TEST",

  databaseName: expectedDatabaseName,

  defaultTimeoutMs: 180_000,

  extendedTimeoutMs: 300_000,

  allowTestDataFlag: "--allow-test-data",

  confirmDatabaseFlag:
    "--confirm-local-development-db",

  allowedHosts: Object.freeze([
    "localhost",
    "127.0.0.1",
    "[::1]",
  ]),

});

// ==================================================
// TEST CONFIGURATION ERROR
// ==================================================

export class AuthTestConfigurationError
  extends Error {

  constructor(message: string) {

    super(message);

    this.name = "AuthTestConfigurationError";
  }
}

// ==================================================
// VALIDATE NODE ENVIRONMENT
// ==================================================

function validateNodeEnvironment():
  AuthTestNodeEnvironment {

  const nodeEnv = process.env.NODE_ENV;

  if (
    nodeEnv !== "development" &&
    nodeEnv !== "test"
  ) {

    throw new AuthTestConfigurationError(
      "Authentication tests require NODE_ENV=development or test.",
    );
  }

  return nodeEnv;
}

// ==================================================
// VALIDATE TEST AUTHORIZATION
// ==================================================

function validateTestAuthorization(
  args: readonly string[],
): void {

  if (
    !args.includes(
      AUTH_TEST_CONFIG.allowTestDataFlag,
    )
  ) {

    throw new AuthTestConfigurationError(
      "Missing --allow-test-data flag.",
    );
  }

  if (
    !args.includes(
      AUTH_TEST_CONFIG.confirmDatabaseFlag,
    )
  ) {

    throw new AuthTestConfigurationError(
      "Missing --confirm-local-development-db flag.",
    );
  }
}

// ==================================================
// READ DATABASE URL
// ==================================================

function readDatabaseUrl(): URL {

  const databaseUrl =
    process.env.DATABASE_URL;

  if (
    typeof databaseUrl !== "string" ||
    databaseUrl.trim().length === 0
  ) {

    throw new AuthTestConfigurationError(
      "DATABASE_URL is not configured.",
    );
  }

  // Ensure the environment checked by the test runner
  // matches the actual configuration used by Prisma.

  if (
    databaseUrl !== env.DATABASE_URL
  ) {

    throw new AuthTestConfigurationError(
      "Database environment configuration mismatch.",
    );
  }

  try {

    return new URL(databaseUrl);

  } catch {

    // Do not expose the raw DATABASE_URL.

    throw new AuthTestConfigurationError(
      "DATABASE_URL is invalid.",
    );
  }
}

// ==================================================
// VALIDATE DATABASE CONNECTION
// ==================================================

function validateDatabaseConnection(
  url: URL,
): {

  databaseName: string;

  databaseHost: string;

  databasePort: number;

} {

  // ================================================
  // DATABASE PROTOCOL
  // ================================================

  if (url.protocol !== "mysql:") {

    throw new AuthTestConfigurationError(
      "Authentication tests require MySQL.",
    );
  }

  // ================================================
  // DATABASE HOST
  // ================================================

  const databaseHost =
    url.hostname.toLowerCase();

  if (
    !AUTH_TEST_CONFIG.allowedHosts.includes(
      databaseHost,
    )
  ) {

    throw new AuthTestConfigurationError(
      "Authentication tests require a local database.",
    );
  }

  // ================================================
  // CONNECTION OPTIONS
  // ================================================

  if (!url.username || url.hash) {

    throw new AuthTestConfigurationError(
      "Invalid database connection configuration.",
    );
  }

  for (const key of url.searchParams.keys()) {

    if (key.toLowerCase() === "socket") {

      throw new AuthTestConfigurationError(
        "Database socket overrides are not allowed.",
      );
    }
  }

  // ================================================
  // DATABASE NAME
  // ================================================

  let databaseName: string;

  try {

    databaseName = decodeURIComponent(
      url.pathname.slice(1),
    );

  } catch {

    throw new AuthTestConfigurationError(
      "Invalid database name encoding.",
    );
  }

  if (
    databaseName !==
    AUTH_TEST_CONFIG.databaseName
  ) {

    throw new AuthTestConfigurationError(
      "Unexpected database name.",
    );
  }

  // ================================================
  // DATABASE PORT
  // ================================================

  const databasePort =
    Number(url.port || "3306");

  if (
    !Number.isSafeInteger(databasePort) ||
    databasePort < 1 ||
    databasePort > 65_535
  ) {

    throw new AuthTestConfigurationError(
      "Invalid database port.",
    );
  }

  return {

    databaseName,

    databaseHost,

    databasePort,
  };
}

// ==================================================
// ASSERT AUTH TEST ENVIRONMENT
// ==================================================

export function assertAuthTestEnvironment(

  args: readonly string[] =
    process.argv.slice(2),

): AuthTestEnvironment {

  const nodeEnv =
    validateNodeEnvironment();

  validateTestAuthorization(args);

  const databaseUrl =
    readDatabaseUrl();

  const database =
    validateDatabaseConnection(databaseUrl);

  return {

    nodeEnv,

    databaseName:
      database.databaseName,

    databaseHost:
      database.databaseHost,

    databasePort:
      database.databasePort,

    allowTestData: true,
  };
}

// ==================================================
// PRINT SAFE TEST ENVIRONMENT
// ==================================================

export function printAuthTestEnvironment(

  environment: AuthTestEnvironment,

): void {

  console.log(
    "==========================================",
  );

  console.log(
    AUTH_TEST_CONFIG.projectName,
  );

  console.log(
    "AUTHENTICATION TEST ENVIRONMENT",
  );

  console.log(
    "==========================================",
  );

  console.log(
    "Node environment:",
    environment.nodeEnv,
  );

  console.log(
    "Database:",
    environment.databaseName,
  );

  console.log(
    "Database host:",
    environment.databaseHost,
  );

  console.log(
    "Database port:",
    environment.databasePort,
  );

  console.log(
    "Allow test data:",
    environment.allowTestData,
  );

  console.log(
    "Environment validation: PASS",
  );

  console.log(
    "==========================================",
  );
}
