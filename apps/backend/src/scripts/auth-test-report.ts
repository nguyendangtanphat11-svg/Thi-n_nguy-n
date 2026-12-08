
import {
  AUTH_TEST_CONFIG,
} from "./auth-test.config.js";

import type {
  AuthTestSummary,
  AuthTestSuiteResult,
} from "./auth-test.types.js";

// ==================================================
// FORMAT TEST DURATION
// ==================================================

export function formatTestDuration(
  durationMs: number,
): string {

  if (durationMs < 1_000) {

    return `${Math.round(durationMs)} ms`;
  }

  if (durationMs < 60_000) {

    return `${(durationMs / 1_000).toFixed(2)} s`;
  }

  const minutes =
    Math.floor(durationMs / 60_000);

  const seconds =
    (durationMs % 60_000) / 1_000;

  return `${minutes}m ${seconds.toFixed(2)}s`;
}

// ==================================================
// CREATE TEST SUMMARY
// ==================================================

export function createAuthTestSummary(

  startedAt: Date,

  finishedAt: Date,

  results: readonly AuthTestSuiteResult[],

): AuthTestSummary {

  const passedSuites =
    results.filter(
      result => result.status === "PASS",
    ).length;

  const failedSuites =
    results.filter(
      result => result.status === "FAIL",
    ).length;

  const skippedSuites =
    results.filter(
      result => result.status === "SKIP",
    ).length;

  const totalSuites =
    results.length;

  const finalStatus =
    totalSuites > 0 &&
    passedSuites === totalSuites &&
    failedSuites === 0 &&
    skippedSuites === 0

      ? "PASS"

      : "FAIL";

  return {

    startedAt:
      startedAt.toISOString(),

    finishedAt:
      finishedAt.toISOString(),

    durationMs:
      Math.max(
        0,
        finishedAt.getTime() -
          startedAt.getTime(),
      ),

    totalSuites,

    passedSuites,

    failedSuites,

    skippedSuites,

    finalStatus,

    results: [...results],
  };
}

// ==================================================
// PRINT INDIVIDUAL TEST RESULT
// ==================================================

export function printAuthTestResult(

  result: AuthTestSuiteResult,

): void {

  console.info(

    `[${result.status}] ` +

    `${result.id} - ` +

    `${result.name} ` +

    `(${formatTestDuration(result.durationMs)})`,

  );

  if (result.reason) {

    console.info(

      `  Reason: ${result.reason}`,

    );
  }
}

// ==================================================
// PRINT FINAL TEST REPORT
// ==================================================

export function printAuthTestReport(

  summary: AuthTestSummary,

): void {

  console.log(
    "\n==========================================",
  );

  console.log(
    AUTH_TEST_CONFIG.projectName,
  );

  console.log(
    "AUTHENTICATION MASTER TEST REPORT",
  );

  console.log(
    "==========================================",
  );

  console.table(

    summary.results.map(
      result => ({

        ID: result.id,

        Group: result.group,

        Suite: result.name,

        Status: result.status,

        Duration:
          formatTestDuration(
            result.durationMs,
          ),

        ExitCode:
          result.exitCode ?? "-",

        Reason:
          result.reason ?? "-",
      }),
    ),
  );

  console.log(
    "==========================================",
  );

  console.log(
    `STARTED     : ${summary.startedAt}`,
  );

  console.log(
    `FINISHED    : ${summary.finishedAt}`,
  );

  console.log(
    `TOTAL       : ${summary.totalSuites}`,
  );

  console.log(
    `PASSED      : ${summary.passedSuites}`,
  );

  console.log(
    `FAILED      : ${summary.failedSuites}`,
  );

  console.log(
    `SKIPPED     : ${summary.skippedSuites}`,
  );

  console.log(

    `DURATION    : ${
      formatTestDuration(summary.durationMs)
    }`,

  );

  console.log(
    "==========================================",
  );

  console.log(
    `FINAL RESULT: ${summary.finalStatus}`,
  );

  console.log(
    "==========================================",
  );
}
