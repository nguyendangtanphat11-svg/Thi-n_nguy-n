
 // ==================================================
 // AUTHENTICATION TEST STATUS
 // ==================================================

export type AuthTestStatus =
  | "PASS"
  | "FAIL"
  | "SKIP";

// ==================================================
// TEST ENVIRONMENT
// ==================================================

export type AuthTestNodeEnvironment =
  | "development"
  | "test";

export interface AuthTestEnvironment {

  nodeEnv: AuthTestNodeEnvironment;

  databaseName: string;

  databaseHost: string;

  databasePort: number;

  allowTestData: true;
}

// ==================================================
// TEST GROUP
// ==================================================

export type AuthTestGroup =
  | "DATABASE"
  | "REGISTRATION"
  | "VERIFICATION"
  | "LOGIN"
  | "SESSION"
  | "HTTP"
  | "SECURITY"
  | "AUTHORIZATION"
  | "AUDIT"
  | "LIFECYCLE"
  | "MULTI_SESSION"
  | "CONCURRENCY";

// ==================================================
// TEST SUITE DEFINITION
// ==================================================

export interface AuthTestSuite {

  id: string;

  name: string;

  group: AuthTestGroup;

  script: `${string}.ts`;

  requiresTestData: boolean;

  timeoutMs: number;
}

// ==================================================
// TEST SUITE RESULT
// ==================================================

export interface AuthTestSuiteResult {

  id: string;

  name: string;

  group: AuthTestGroup;

  status: AuthTestStatus;

  durationMs: number;

  exitCode: number | null;

  reason?: string;
}

// ==================================================
// MASTER TEST SUMMARY
// ==================================================

export interface AuthTestSummary {

  startedAt: string;

  finishedAt: string;

  durationMs: number;

  totalSuites: number;

  passedSuites: number;

  failedSuites: number;

  skippedSuites: number;

  finalStatus: "PASS" | "FAIL";

  results: AuthTestSuiteResult[];
}
