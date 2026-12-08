import {
  evaluateAidCompletion,
} from "./aid-completion.policy.js";

import type {
  CompletionLine,
  CompletionMode,
} from "./aid-completion.policy.js";

export interface CompletionRoundRow {
  round_no: number;

  agreement_terms_hash: string;

  expected_snapshot: unknown;

  owner_report: unknown;

  applicant_report: unknown;

  owner_reported_at: Date | null;

  applicant_reported_at: Date | null;

  status: string;

  applied_at: Date | null;

  closed_at: Date | null;
}

const MAX_VERSION = 4294967295;

function invalid(): never {
  throw new Error("INVALID_COMPLETION_LEDGER");
}

function object(
  value: unknown,
): value is Record<string, unknown> {
  return !!value &&
    typeof value === "object" &&
    !Array.isArray(value);
}

// ==========================================
// DECIMAL QUANTITIES
// ==========================================

function millis(value: unknown): bigint {
  if (typeof value !== "string") {
    return invalid();
  }

  const match =
    /^(0|[1-9][0-9]{0,8})(?:\.([0-9]{1,3}))?$/
      .exec(value);

  if (!match || !match[1]) {
    return invalid();
  }

  return BigInt(match[1]) * 1000n +
    BigInt(
      (match[2] ?? "").padEnd(3, "0"),
    );
}

function decimal(value: bigint): string {
  if (value < 0n) return invalid();

  return String(value / 1000n) +
    "." +
    String(value % 1000n).padStart(3, "0");
}

function parseLines(
  value: unknown,
  positive: boolean,
): CompletionLine[] {
  if (
    !Array.isArray(value) ||
    value.length < 1 ||
    value.length > 50
  ) {
    return invalid();
  }

  const ids = new Set<string>();

  return value.map(item => {
    if (
      !object(item) ||
      typeof item.itemId !== "string" ||
      !/^[1-9][0-9]{0,19}$/.test(item.itemId) ||
      BigInt(item.itemId) >
        18446744073709551615n ||
      ids.has(item.itemId)
    ) {
      return invalid();
    }

    ids.add(item.itemId);

    const amount = millis(item.quantity);

    if (positive && amount <= 0n) {
      return invalid();
    }

    return {
      itemId: item.itemId,

      quantity: decimal(amount),
    };
  }).sort((a, b) =>
    a.itemId.localeCompare(b.itemId),
  );
}

function sameLines(
  a: CompletionLine[],
  b: CompletionLine[],
): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ==========================================
// REBUILD COMPLETION LEDGER
// ==========================================

export function replayCompletionLedger(
  originalTerms: unknown,
  mode: CompletionMode,
  termsHash: string,
  rounds: readonly CompletionRoundRow[],
) {
  if (
    !/^[a-f0-9]{64}$/.test(termsHash) ||
    rounds.length > 1000 ||
    !["ITEM_LINES", "WHOLE_PACKAGE"].includes(mode)
  ) {
    return invalid();
  }

  const original =
    parseLines(originalTerms, true);

  const outstanding = new Map(
    original.map(line => [
      line.itemId,
      millis(line.quantity),
    ]),
  );

  function remaining(): CompletionLine[] {
    return Array.from(outstanding)
      .filter(([, amount]) => amount > 0n)
      .map(([itemId, amount]) => ({
        itemId,
        quantity: decimal(amount),
      }))
      .sort((a, b) =>
        a.itemId.localeCompare(b.itemId),
      );
  }

  let previousRound = 0;

  let activeRound: number | null = null;

  let appliedRounds = 0;

  for (const round of rounds) {
    if (
      round.round_no !== previousRound + 1 ||
      round.round_no > MAX_VERSION ||
      round.agreement_terms_hash !== termsHash ||
      activeRound !== null
    ) {
      return invalid();
    }

    previousRound = round.round_no;

    const expected =
      parseLines(
        round.expected_snapshot,
        true,
      );

    if (!sameLines(expected, remaining())) {
      return invalid();
    }

    const owner =
      round.owner_report === null
        ? null
        : parseLines(
            round.owner_report,
            false,
          );

    const applicant =
      round.applicant_report === null
        ? null
        : parseLines(
            round.applicant_report,
            false,
          );

    if (
      (owner === null) !==
        (round.owner_reported_at === null) ||
      (applicant === null) !==
        (round.applicant_reported_at === null)
    ) {
      return invalid();
    }

    const evaluation = evaluateAidCompletion({
      agreementActive: true,

      mode,

      expected,

      ownerReport: owner,

      applicantReport: applicant,
    });

    if (evaluation.state === "INVALID") {
      return invalid();
    }

    switch (round.status) {

      case "WAITING":

        if (
          evaluation.state !== "WAITING" ||
          round.applied_at !== null ||
          round.closed_at !== null
        ) return invalid();

        activeRound = round.round_no;

        break;

      case "DISPUTED":

        if (
          evaluation.state !== "DISPUTED" ||
          round.applied_at !== null ||
          round.closed_at !== null
        ) return invalid();

        activeRound = round.round_no;

        break;

      case "NO_RECEIPT":

        if (
          evaluation.state !== "NO_RECEIPT" ||
          round.applied_at !== null ||
          round.closed_at === null
        ) return invalid();

        break;

      case "VOID":

        if (
          round.applied_at !== null ||
          round.closed_at === null
        ) return invalid();

        break;

      case "APPLIED_PARTIAL":
      case "APPLIED_FULL": {

        const requiredState =
          round.status === "APPLIED_FULL"
            ? "MATCHED_FULL"
            : "MATCHED_PARTIAL";

        if (
          evaluation.state !== requiredState ||
          round.applied_at === null ||
          round.closed_at === null
        ) return invalid();

        for (const line of evaluation.items) {

          const current =
            outstanding.get(line.itemId);

          if (current === undefined) {
            return invalid();
          }

          const next =
            current - millis(line.quantity);

          if (next < 0n) {
            return invalid();
          }

          outstanding.set(
            line.itemId,
            next,
          );
        }

        appliedRounds++;

        break;
      }

      default:
        return invalid();
    }
  }

  const items = original.map(line => {
    const total = millis(line.quantity);

    const rest =
      outstanding.get(line.itemId);

    if (rest === undefined) {
      return invalid();
    }

    return {
      itemId: line.itemId,

      agreed: decimal(total),

      received: decimal(total - rest),

      remaining: decimal(rest),
    };
  });

  const left = remaining();

  return {
    items,

    remaining: left,

    appliedRounds,

    activeRound,

    completed: left.length === 0,

    nextRoundNo:
      activeRound === null &&
      left.length > 0 &&
      previousRound < MAX_VERSION
        ? previousRound + 1
        : null,
  };
}