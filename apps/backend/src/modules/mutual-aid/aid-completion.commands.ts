import {
  evaluateAidCompletion,
} from "./aid-completion.policy.js";

import type {
  CompletionLine,
  CompletionMode,
} from "./aid-completion.policy.js";

export interface ReportCommand {
  mode: CompletionMode;

  role: "OWNER" | "APPLICANT";

  expected: CompletionLine[];

  ownerReport: CompletionLine[] | null;

  applicantReport: CompletionLine[] | null;

  report: CompletionLine[];

  currentVersion: number;

  expectedVersion: number;
}

export function planCompletionReport(
  input: ReportCommand,
) {
  if (
    !Number.isInteger(input.currentVersion) ||
    input.currentVersion < 1 ||
    input.currentVersion >= 4294967295 ||
    input.currentVersion !== input.expectedVersion
  ) {
    throw new Error("STALE_VERSION");
  }

  if (
    input.role !== "OWNER" &&
    input.role !== "APPLICANT"
  ) {
    throw new Error("INVALID_ROLE");
  }

  if (
    input.ownerReport !== null &&
    input.applicantReport !== null
  ) {
    throw new Error("ROUND_CLOSED");
  }

  if (
    (input.role === "OWNER" &&
      input.ownerReport !== null) ||
    (input.role === "APPLICANT" &&
      input.applicantReport !== null)
  ) {
    throw new Error("ALREADY_REPORTED");
  }

  const ownerReport =
    input.role === "OWNER"
      ? input.report
      : input.ownerReport;

  const applicantReport =
    input.role === "APPLICANT"
      ? input.report
      : input.applicantReport;

  const result = evaluateAidCompletion({
    agreementActive: true,

    mode: input.mode,

    expected: input.expected,

    ownerReport,

    applicantReport,
  });

  if (
    result.state === "INVALID" ||
    result.state === "UNAVAILABLE"
  ) {
    throw new Error("INVALID_REPORT");
  }

  return {
    state: result.state,

    version: input.currentVersion + 1,

    ownerReport,

    applicantReport,

    items: result.items,
  };
}