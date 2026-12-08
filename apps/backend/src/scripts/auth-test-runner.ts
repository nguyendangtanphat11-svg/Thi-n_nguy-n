
import {
  spawn,
  fork,
} from "node:child_process";

import type {
  ChildProcess,
} from "node:child_process";

import {
  existsSync,
} from "node:fs";

import {
  resolve,
} from "node:path";

import {
  fileURLToPath,
} from "node:url";

import {
  createServer,
} from "node:http";

import {
  once,
} from "node:events";

import {
  performance,
} from "node:perf_hooks";

import {
  AUTH_TEST_CONFIG,
  AuthTestConfigurationError,
  assertAuthTestEnvironment,
  printAuthTestEnvironment,
} from "./auth-test.config.js";

import {
  createAuthTestSummary,
  printAuthTestResult,
  printAuthTestReport,
} from "./auth-test-report.js";

import type {
  AuthTestGroup,
  AuthTestSuite,
  AuthTestSuiteResult,
} from "./auth-test.types.js";

// ==================================================
// RUNNER TYPES
// ==================================================

interface MasterTestSuite extends AuthTestSuite {

  requiresHttpServer: boolean;

  requiresMailpit: boolean;

  requiresManualFixture: boolean;
}

interface SuiteOptions {

  requiresTestData?: boolean;

  requiresHttpServer?: boolean;

  requiresMailpit?: boolean;

  requiresManualFixture?: boolean;

  timeoutMs?: number;
}

interface ProcessExitResult {

  code: number | null;

  signal: NodeJS.Signals | null;
}

// ==================================================
// RUNNER CONSTANTS
// ==================================================

const SCRIPTS_DIRECTORY =
  fileURLToPath(
    new URL("./", import.meta.url),
  );

const BACKEND_DIRECTORY =
  resolve(
    SCRIPTS_DIRECTORY,
    "../..",
  );

const RUNNER_FILE =
  fileURLToPath(import.meta.url);

const HTTP_HOST = "127.0.0.1";

const HTTP_PORT = 3000;

const HTTP_BASE_URL =
  `http://${HTTP_HOST}:${HTTP_PORT}`;

const MAILPIT_URL =
  "http://127.0.0.1:8025";

const HTTP_STARTUP_TIMEOUT_MS =
  30_000;

const HTTP_SHUTDOWN_TIMEOUT_MS =
  20_000;

const INTERNAL_HTTP_MODE =
  "--internal-http-worker";

const MAILPIT_CONFIRM_FLAG =
  "--confirm-local-mailpit";

const REGISTRATION_TOKEN_FLAG =
  "--include-registration-token-check";

const TEST_FLAGS = [

  AUTH_TEST_CONFIG.allowTestDataFlag,

  AUTH_TEST_CONFIG.confirmDatabaseFlag,
];

let interrupted = false;

let activeTestChild:
  ChildProcess | undefined;

// ==================================================
// CREATE TEST SUITE DEFINITION
// ==================================================

function defineSuite(

  id: string,

  name: string,

  group: AuthTestGroup,

  script: `${string}.ts`,

  options: SuiteOptions = {},

): MasterTestSuite {

  return {

    id,

    name,

    group,

    script,

    requiresTestData:
      options.requiresTestData ?? true,

    requiresHttpServer:
      options.requiresHttpServer ?? false,

    requiresMailpit:
      options.requiresMailpit ?? false,

    requiresManualFixture:
      options.requiresManualFixture ?? false,

    timeoutMs:

      options.timeoutMs ??

      AUTH_TEST_CONFIG.defaultTimeoutMs,
  };
}

// ==================================================
// MASTER TEST REGISTRY
// ==================================================

const TEST_SUITES:
  readonly MasterTestSuite[] = [

  // ------------------------------------------------
  // DATABASE
  // ------------------------------------------------

  defineSuite(
    "T01",
    "Database Check",
    "DATABASE",
    "db-check.ts",
    {
      requiresTestData: false,
    },
  ),

  defineSuite(
    "T02",
    "Login Database Check",
    "DATABASE",
    "login-db-check.ts",
    {
      requiresTestData: false,
    },
  ),

  // ------------------------------------------------
  // REGISTRATION
  // ------------------------------------------------

  defineSuite(
    "T03",
    "Registration Check",
    "REGISTRATION",
    "registration-check.ts",
    {
      requiresHttpServer: true,

      requiresMailpit: true,
    },
  ),

  // ------------------------------------------------
  // EMAIL VERIFICATION
  // ------------------------------------------------

  defineSuite(
    "T04",
    "Email Verification",
    "VERIFICATION",
    "verification-check.ts",
    {
      requiresHttpServer: true,

      requiresMailpit: true,

      timeoutMs:
        AUTH_TEST_CONFIG.extendedTimeoutMs,
    },
  ),

  defineSuite(
    "T05",
    "Verification Security",
    "VERIFICATION",
    "verification-security-check.ts",
    {
      requiresHttpServer: true,

      requiresMailpit: true,

      timeoutMs:
        AUTH_TEST_CONFIG.extendedTimeoutMs,
    },
  ),

  // ------------------------------------------------
  // LOGIN
  // ------------------------------------------------

  defineSuite(
    "T06",
    "Login Validation",
    "LOGIN",
    "login-validation-check.ts",
    {
      requiresTestData: false,
    },
  ),

  defineSuite(
    "T07",
    "Login Repository",
    "LOGIN",
    "login-repository-check.ts",
  ),

  defineSuite(
    "T08",
    "Login Service",
    "LOGIN",
    "login-service-check.ts",
  ),

  // ------------------------------------------------
  // SESSION
  // ------------------------------------------------

  defineSuite(
    "T09",
    "Session Management",
    "SESSION",
    "session-management-check.ts",
  ),

  // ------------------------------------------------
  // HTTP
  // ------------------------------------------------

  defineSuite(
    "T10",
    "Authentication HTTP",
    "HTTP",
    "auth-http-check.ts",
    {
      requiresHttpServer: true,
    },
  ),

  // ------------------------------------------------
  // SECURITY
  // ------------------------------------------------

  defineSuite(
    "T11",
    "Authentication Security",
    "SECURITY",
    "auth-security-check.ts",
    {
      requiresTestData: false,
    },
  ),

  defineSuite(
    "T12",
    "Account Rate Limiting",
    "SECURITY",
    "auth-account-rate-limit-check.ts",
  ),

  defineSuite(
    "T13",
    "Authorization",
    "AUTHORIZATION",
    "auth-authorization-check.ts",
  ),

  defineSuite(
    "T14",
    "Authentication Audit",
    "AUDIT",
    "auth-audit-check.ts",
  ),

  defineSuite(
    "T15",
    "Server Security",
    "SECURITY",
    "auth-server-security-check.ts",
  ),

  defineSuite(
    "T16",
    "Final Policy and Audit",
    "AUDIT",
    "auth-final-policy-audit-check.ts",
    {
      requiresTestData: false,
    },
  ),

  defineSuite(
    "T17",
    "Final Session Race",
    "CONCURRENCY",
    "auth-final-session-race-check.ts",
  ),

  // ------------------------------------------------
  // NEW INTEGRATION TESTS
  // ------------------------------------------------

  defineSuite(
    "T18",
    "Authentication Lifecycle",
    "LIFECYCLE",
    "auth-lifecycle-check.ts",
  ),

  defineSuite(
    "T19",
    "Authentication Multi-session",
    "MULTI_SESSION",
    "auth-multi-session-check.ts",
  ),

  defineSuite(
    "T20",
    "Authentication Concurrency",
    "CONCURRENCY",
    "auth-concurrency-check.ts",
  ),

  // ------------------------------------------------
  // LEGACY MAILPIT FIXTURE
  // ------------------------------------------------

  defineSuite(
    "T21",
    "Registration Token Check",
    "REGISTRATION",
    "registration-token-check.ts",
    {
      requiresMailpit: true,

      requiresManualFixture: true,
    },
  ),
];

// ==================================================
// CREATE SAFE TEST RESULT
// ==================================================

function createResult(

  suite: MasterTestSuite,

  status: AuthTestSuiteResult["status"],

  durationMs: number,

  exitCode: number | null,

  reason?: string,

): AuthTestSuiteResult {

  const result: AuthTestSuiteResult = {

    id: suite.id,

    name: suite.name,

    group: suite.group,

    status,

    durationMs:
      Math.round(durationMs),

    exitCode,
  };

  if (reason !== undefined) {

    result.reason = reason;
  }

  return result;
}

// ==================================================
// EXECUTE OPERATION WITH DEADLINE
// ==================================================

async function withDeadline<T>(

  operation: Promise<T>,

  timeoutMs: number,

): Promise<T> {

  let timer:
    ReturnType<typeof setTimeout> | undefined;

  try {

    return await Promise.race([

      operation,

      new Promise<never>(
        (_resolve, reject) => {

          timer = setTimeout(

            () => reject(
              new Error("Operation timeout."),
            ),

            timeoutMs,
          );
        },
      ),
    ]);

  } finally {

    if (timer !== undefined) {

      clearTimeout(timer);
    }
  }
}

// ==================================================
// VALIDATE TEST FILE INVENTORY
// ==================================================

function validateTestInventory(): void {

  const ids =
    new Set<string>();

  const scripts =
    new Set<string>();

  for (const suite of TEST_SUITES) {

    if (
      ids.has(suite.id) ||
      scripts.has(suite.script)
    ) {

      throw new AuthTestConfigurationError(
        "Duplicate test suite registration.",
      );
    }

    ids.add(suite.id);

    scripts.add(suite.script);

    if (
      !/^[a-z0-9-]+\.ts$/.test(
        suite.script,
      )
    ) {

      throw new AuthTestConfigurationError(
        "Invalid test script path.",
      );
    }

    const scriptPath =
      resolve(
        SCRIPTS_DIRECTORY,
        suite.script,
      );

    if (!existsSync(scriptPath)) {

      throw new AuthTestConfigurationError(

        `Missing test script: ${suite.script}`,

      );
    }
  }
}

// ==================================================
// VALIDATE LOCAL MAILPIT ENVIRONMENT
// ==================================================

async function validateMailpit():
  Promise<void> {

  if (
    !process.argv.includes(
      MAILPIT_CONFIRM_FLAG,
    )
  ) {

    throw new AuthTestConfigurationError(

      "Missing --confirm-local-mailpit flag.",

    );
  }

  const smtpHost =
    process.env.SMTP_HOST?.trim().toLowerCase();

  const smtpPort =
    process.env.SMTP_PORT?.trim();

  if (

    !smtpHost ||

    ![
      "localhost",
      "127.0.0.1",
      "::1",
      "[::1]",
    ].includes(smtpHost) ||

    smtpPort !== "1025"

  ) {

    throw new AuthTestConfigurationError(

      "Mail tests require confirmed local SMTP on port 1025.",

    );
  }

  try {

    const response =
      await fetch(

        `${MAILPIT_URL}/api/v1/messages?limit=1`,

        {

          method: "GET",

          redirect: "error",

          signal:
            AbortSignal.timeout(5_000),
        },
      );

    const successful =
      response.ok;

    await response.body?.cancel();

    if (!successful) {

      throw new Error(
        "Mailpit unavailable.",
      );
    }

  } catch {

    throw new AuthTestConfigurationError(

      "Local Mailpit API is unavailable.",

    );
  }

  console.info(
    "[PREFLIGHT] Local Mailpit: PASS",
  );
}

// ==================================================
// WATCH CHILD PROCESS EXIT
// ==================================================

function watchProcessExit(

  child: ChildProcess,

): Promise<ProcessExitResult> {

  return new Promise(

    resolveExit => {

      child.once(

        "close",

        (code, signal) => {

          resolveExit({

            code,

            signal,
          });
        },
      );

      child.once(

        "error",

        () => {

          resolveExit({

            code: null,

            signal: null,
          });
        },
      );
    },
  );
}

// ==================================================
// RUN ISOLATED HTTP WORKER
// ==================================================

async function runHttpWorker():
  Promise<void> {

  assertAuthTestEnvironment();

  if (
    !process.connected ||
    !process.send
  ) {

    throw new Error(
      "HTTP worker requires an IPC parent.",
    );
  }

  // Import application modules only after
  // validating the test environment.

  const { app } =
    await import("../app.js");

  const { getAuthConfig } =
    await import("../config/auth.js");

  const { validateAllowedOrigins } =
    await import(
      "../config/allowed-origins.js"
    );

  const { getTrustedProxySetting } =
    await import(
      "../config/trusted-proxy.js"
    );

  const { initializeLoginService } =
    await import(
      "../modules/auth/login.service.js"
    );

  const { disconnectPrisma } =
    await import(
      "../config/prisma.js"
    );

  const server =
    createServer(app);

  let stopping = false;

  // ================================================
  // HTTP WORKER SHUTDOWN
  // ================================================

  async function stopWorker():
    Promise<void> {

    if (stopping) {

      return;
    }

    stopping = true;

    try {

      if (server.listening) {

        await new Promise<void>(

          (resolveClose, rejectClose) => {

            server.close(

              error => {

                if (error) {

                  rejectClose(error);

                } else {

                  resolveClose();
                }
              },
            );

            server.closeAllConnections();
          },
        );
      }

    } catch {

      process.exitCode = 1;

    } finally {

      try {

        await disconnectPrisma();

      } catch {

        process.exitCode = 1;

      } finally {

        if (process.connected) {

          process.disconnect?.();
        }
      }
    }
  }

  process.on(

    "message",

    message => {

      if (message === "STOP") {

        void stopWorker();
      }
    },
  );

  process.once(

    "disconnect",

    () => {

      void stopWorker();
    },
  );

  try {

    getAuthConfig();

    validateAllowedOrigins();

    app.set(

      "trust proxy",

      getTrustedProxySetting(),
    );

    await initializeLoginService();

    if (stopping || !process.connected) {

      await stopWorker();

      return;
    }

    const listening =
      once(server, "listening");

    server.listen(

      HTTP_PORT,

      HTTP_HOST,
    );

    await listening;

    if (stopping || !process.connected) {

      await stopWorker();

      return;
    }

    process.send?.("READY");

  } catch {

    process.exitCode = 1;

    await stopWorker();
  }
}

// ==================================================
// RUN SUITE WITH DEDICATED HTTP SERVER
// ==================================================

async function withDedicatedHttpServer<T>(

  operation: () => Promise<T>,

): Promise<T> {

  const worker =
    fork(

      RUNNER_FILE,

      [

        INTERNAL_HTTP_MODE,

        ...TEST_FLAGS,
      ],

      {

        cwd:
          BACKEND_DIRECTORY,

        execArgv: [
          "--import=tsx",
        ],

        env: {

          ...process.env,

          HOST: HTTP_HOST,

          PORT: String(HTTP_PORT),
        },

        stdio: [
          "ignore",
          "ignore",
          "ignore",
          "ipc",
        ],

        windowsHide: true,
      },
    );

  const exited =
    watchProcessExit(worker);

  let ready = false;

  const readyPromise =
    new Promise<void>(

      resolveReady => {

        worker.on(

          "message",

          message => {

            if (message === "READY") {

              ready = true;

              resolveReady();
            }
          },
        );
      },
    );

  try {

    await withDeadline(

      Promise.race([

        readyPromise,

        exited.then(

          () => {

            throw new Error(
              "HTTP worker exited before readiness.",
            );
          },
        ),
      ]),

      HTTP_STARTUP_TIMEOUT_MS,
    );

    if (
      !ready ||
      worker.exitCode !== null ||
      worker.signalCode !== null
    ) {

      throw new Error(
        "HTTP worker is not available.",
      );
    }

    if (interrupted) {

      throw new Error(
        "Test execution interrupted.",
      );
    }

    const result =
      await operation();

    if (

      worker.exitCode !== null ||

      worker.signalCode !== null

    ) {

      throw new Error(
        "HTTP worker exited unexpectedly.",
      );
    }

    return result;

  } finally {

    if (worker.connected) {

      worker.send(
        "STOP",
        () => {},
      );
    }

    let exitResult:
      ProcessExitResult;

    try {

      exitResult =
        await withDeadline(

          exited,

          HTTP_SHUTDOWN_TIMEOUT_MS,
        );

    } catch {

      worker.kill();

      await withDeadline(
        exited,
        5_000,
      );

      throw new Error(
        "HTTP worker shutdown timeout.",
      );
    }

    if (
      exitResult.code !== 0 ||
      exitResult.signal !== null
    ) {

      throw new Error(
        "HTTP worker shutdown failed.",
      );
    }
  }
}

// ==================================================
// DETECT EXPLICIT TEST FAILURE
// ==================================================

function createFailureDetector() {

  let failed = false;

  let pending = "";

  function inspectLine(
    line: string,
  ): void {

    if (

      /^\s*\[FAIL(?:\s+\d+)?\]/i.test(line) ||

      /^\s*(?:FINAL\s+)?RESULT\s*:\s*FAIL\b/i.test(
        line,
      )

    ) {

      failed = true;
    }
  }

  function consume(
    chunk: string,
  ): void {

    pending += chunk;

    const lines =
      pending.split(/\r?\n/);

    pending =
      lines.pop() ?? "";

    for (const line of lines) {

      inspectLine(line);
    }

    // Do not retain unbounded process output.

    if (pending.length > 8_192) {

      inspectLine(pending);

      pending = "";
    }
  }

  function hasFailed(): boolean {

    inspectLine(pending);

    return failed;
  }

  return {

    consume,

    hasFailed,
  };
}

// ==================================================
// EXECUTE SINGLE TEST SCRIPT
// ==================================================

async function executeTestScript(

  suite: MasterTestSuite,

): Promise<AuthTestSuiteResult> {

  const startedAt =
    performance.now();

  const scriptPath =
    resolve(

      SCRIPTS_DIRECTORY,

      suite.script,
    );

  const stdoutDetector =
    createFailureDetector();

  const stderrDetector =
    createFailureDetector();

  let timedOut = false;

  let spawnFailed = false;

  const child =
    spawn(

      process.execPath,

      [

        "--dns-result-order=ipv4first",

        "--import=tsx",

        scriptPath,

        ...TEST_FLAGS,
      ],

      {

        cwd:
          BACKEND_DIRECTORY,

        env: {

          ...process.env,

          AUTH_TEST_BASE_URL:
            HTTP_BASE_URL,
        },

        shell: false,

        stdio: [
          "ignore",
          "pipe",
          "pipe",
        ],

        windowsHide: true,
      },
    );

  activeTestChild =
    child;

  const exited =
    watchProcessExit(child);

  // ================================================
  // CONSUME OUTPUT WITHOUT LOGGING RAW CONTENT
  // ================================================

  child.stdout?.setEncoding("utf8");

  child.stderr?.setEncoding("utf8");

  child.stdout?.on(

    "data",

    (chunk: string) => {

      stdoutDetector.consume(chunk);
    },
  );

  child.stderr?.on(

    "data",

    (chunk: string) => {

      stderrDetector.consume(chunk);
    },
  );

  child.once(

    "error",

    () => {

      spawnFailed = true;
    },
  );

  // ================================================
  // TEST PROCESS DEADLINE
  // ================================================

  const timer =
    setTimeout(

      () => {

        timedOut = true;

        child.kill();
      },

      suite.timeoutMs,
    );

  try {

    const exitResult =
      await exited;

    const durationMs =
      performance.now() - startedAt;

    if (timedOut) {

      return createResult(

        suite,

        "FAIL",

        durationMs,

        exitResult.code,

        "TEST_TIMEOUT",
      );
    }

    if (interrupted) {

      return createResult(

        suite,

        "FAIL",

        durationMs,

        exitResult.code,

        "TEST_INTERRUPTED",
      );
    }

    if (spawnFailed) {

      return createResult(

        suite,

        "FAIL",

        durationMs,

        exitResult.code,

        "PROCESS_START_FAILED",
      );
    }

    if (

      exitResult.code !== 0 ||

      exitResult.signal !== null

    ) {

      return createResult(

        suite,

        "FAIL",

        durationMs,

        exitResult.code,

        "NON_ZERO_EXIT_OR_SIGNAL",
      );
    }

    if (

      stdoutDetector.hasFailed() ||

      stderrDetector.hasFailed()

    ) {

      return createResult(

        suite,

        "FAIL",

        durationMs,

        exitResult.code,

        "EXPLICIT_TEST_FAILURE",
      );
    }

    return createResult(

      suite,

      "PASS",

      durationMs,

      0,
    );

  } finally {

    clearTimeout(timer);

    if (activeTestChild === child) {

      activeTestChild = undefined;
    }
  }
}

// ==================================================
// RUN ONE TEST SUITE
// ==================================================

async function runTestSuite(

  suite: MasterTestSuite,

): Promise<AuthTestSuiteResult> {

  const startedAt =
    performance.now();

  if (

    suite.requiresManualFixture &&

    !process.argv.includes(
      REGISTRATION_TOKEN_FLAG,
    )

  ) {

    return createResult(

      suite,

      "SKIP",

      0,

      null,

      "MANUAL_MAILPIT_FIXTURE_NOT_CONFIRMED",
    );
  }

  console.info(

    `\n[RUN] ${suite.id} - ${suite.name}`,

  );

  try {

    if (suite.requiresHttpServer) {

      return await withDedicatedHttpServer(

        () => executeTestScript(suite),
      );
    }

    return await executeTestScript(suite);

  } catch {

    return createResult(

      suite,

      "FAIL",

      performance.now() - startedAt,

      null,

      "TEST_INFRASTRUCTURE_FAILED",
    );
  }
}

// ==================================================
// HANDLE USER INTERRUPTION
// ==================================================

function requestInterruption():
  void {

  interrupted = true;

  if (activeTestChild) {

    activeTestChild.kill();
  }
}

// ==================================================
// MASTER TEST EXECUTION
// ==================================================

async function runMasterTests():
  Promise<void> {

  const startedAt =
    new Date();

  const results:
    AuthTestSuiteResult[] = [];

  let stopRemainingSuites = false;

  process.on(

    "SIGINT",

    requestInterruption,
  );

  process.on(

    "SIGTERM",

    requestInterruption,
  );

  try {

    // ==============================================
    // ENVIRONMENT PREFLIGHT
    // ==============================================

    try {

      const environment =
        assertAuthTestEnvironment();

      if (
        environment.nodeEnv !== "development"
      ) {

        throw new AuthTestConfigurationError(

          "Full regression requires NODE_ENV=development.",

        );
      }

      printAuthTestEnvironment(
        environment,
      );

      validateTestInventory();

      if (
        TEST_SUITES.some(
          suite => suite.requiresMailpit,
        )
      ) {

        await validateMailpit();
      }

      console.info(

        `[PREFLIGHT] Test inventory: ${
          TEST_SUITES.length
        } suites.`,

      );

    } catch (error: unknown) {

      stopRemainingSuites = true;

      console.error(

        error instanceof
          AuthTestConfigurationError

          ? `[PREFLIGHT] ${error.message}`

          : "[PREFLIGHT] Environment validation failed.",

      );
    }

    // ==============================================
    // EXECUTE ALL TEST SUITES SEQUENTIALLY
    // ==============================================

    for (const suite of TEST_SUITES) {

      let result: AuthTestSuiteResult;

      if (
        stopRemainingSuites ||
        interrupted
      ) {

        result = createResult(

          suite,

          "SKIP",

          0,

          null,

          interrupted

            ? "EXECUTION_INTERRUPTED"

            : "PREVIOUS_FAILURE_OR_PREFLIGHT",

        );

      } else {

        result =
          await runTestSuite(suite);
      }

      results.push(result);

      printAuthTestResult(result);

      // Stop after any failed suite to avoid
      // continuing with an inconsistent state.

      if (result.status === "FAIL") {

        stopRemainingSuites = true;
      }
    }

    // ==============================================
    // CREATE FINAL TEST REPORT
    // ==============================================

    const summary =
      createAuthTestSummary(

        startedAt,

        new Date(),

        results,
      );

    printAuthTestReport(summary);

    if (

      summary.finalStatus !== "PASS" ||

      interrupted

    ) {

      process.exitCode = 1;
    }

  } finally {

    process.off(

      "SIGINT",

      requestInterruption,
    );

    process.off(

      "SIGTERM",

      requestInterruption,
    );
  }
}

// ==================================================
// APPLICATION ENTRY POINT
// ==================================================

try {

  if (

    process.argv.includes(
      INTERNAL_HTTP_MODE,
    )

  ) {

    await runHttpWorker();

  } else {

    await runMasterTests();
  }

} catch {

  console.error(

    "[FAIL] Authentication test runner failed.",

  );

  process.exitCode = 1;

  if (process.connected) {

    process.disconnect?.();
  }
}
