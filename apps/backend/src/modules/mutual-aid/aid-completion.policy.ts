export type CompletionMode =
  | "ITEM_LINES"
  | "WHOLE_PACKAGE";

export type CompletionState =
  | "WAITING"
  | "MATCHED_PARTIAL"
  | "MATCHED_FULL"
  | "NO_RECEIPT"
  | "DISPUTED"
  | "INVALID"
  | "UNAVAILABLE";

export interface CompletionLine {
  itemId: string;
  quantity: string;
}

export interface CompletionInput {
  agreementActive: boolean;

  mode: CompletionMode;

  // Outstanding quantities for this agreement.
  expected: readonly CompletionLine[];

  // Independent reports for the same round.
  ownerReport: readonly CompletionLine[] | null;

  applicantReport: readonly CompletionLine[] | null;
}

export interface CompletionResult {
  state: CompletionState;

  items: CompletionLine[];
}

function result(
  state: CompletionState,
  items: CompletionLine[] = [],
): CompletionResult {
  return { state, items };
}

// ==========================================
// DECIMAL(12,3) QUANTITY
// ==========================================

function toMillis(value: string): bigint {
  if (
    typeof value !== "string" ||
    value.trim() !== value
  ) {
    throw new Error("INVALID_QUANTITY");
  }

  const match =
    /^(0|[1-9][0-9]{0,8})(?:\.([0-9]{1,3}))?$/
      .exec(value);

  if (!match || !match[1]) {
    throw new Error("INVALID_QUANTITY");
  }

  return BigInt(match[1]) * 1000n +
    BigInt(
      (match[2] ?? "").padEnd(3, "0"),
    );
}

function fromMillis(value: bigint): string {
  return String(value / 1000n) +
    "." +
    String(value % 1000n).padStart(3, "0");
}

// ==========================================
// VALIDATE ITEM REPORT
// ==========================================

function parseLines(
  lines: readonly CompletionLine[],
  positive: boolean,
): Map<string, bigint> {

  if (
    !Array.isArray(lines) ||
    lines.length < 1 ||
    lines.length > 50
  ) {
    throw new Error("INVALID_ITEMS");
  }

  const values = new Map<string, bigint>();

  for (const line of lines) {
    if (
      !line ||
      typeof line.itemId !== "string" ||
      line.itemId.trim() !== line.itemId ||
      !/^[1-9][0-9]{0,19}$/.test(line.itemId) ||
      BigInt(line.itemId) >
        18446744073709551615n ||
      values.has(line.itemId)
    ) {
      throw new Error("INVALID_ITEM_ID");
    }

    const amount = toMillis(line.quantity);

    if (positive && amount <= 0n) {
      throw new Error("INVALID_EXPECTED_QUANTITY");
    }

    values.set(line.itemId, amount);
  }

  return values;
}

function validateReport(
  expected: Map<string, bigint>,
  report: Map<string, bigint>,
): void {

  if (expected.size !== report.size) {
    throw new Error("ITEM_COUNT_MISMATCH");
  }

  for (const [id, amount] of report) {
    const maximum = expected.get(id);

    if (
      maximum === undefined ||
      amount < 0n ||
      amount > maximum
    ) {
      throw new Error("QUANTITY_OUT_OF_RANGE");
    }
  }
}

// ==========================================
// RECONCILIATION POLICY
// ==========================================

export function evaluateAidCompletion(
  input: CompletionInput,
): CompletionResult {

  if (input.agreementActive !== true) {
    return result("UNAVAILABLE");
  }

  if (
    input.mode !== "ITEM_LINES" &&
    input.mode !== "WHOLE_PACKAGE"
  ) {
    return result("INVALID");
  }

  try {
    const expected =
      parseLines(input.expected, true);

    const owner =
      input.ownerReport === null
        ? null
        : parseLines(input.ownerReport, false);

    const applicant =
      input.applicantReport === null
        ? null
        : parseLines(
            input.applicantReport,
            false,
          );

    if (owner) {
      validateReport(expected, owner);
    }

    if (applicant) {
      validateReport(expected, applicant);
    }

    // No inventory change until both sides
    // independently submit their reports.

    if (!owner || !applicant) {
      return result("WAITING");
    }

    for (const [id, quantity] of owner) {
      if (applicant.get(id) !== quantity) {
        return result("DISPUTED");
      }
    }

    let complete = true;

    let hasReceipt = false;

    const items: CompletionLine[] = [];

    for (const [id, maximum] of expected) {
      const actual = owner.get(id);

      if (actual === undefined) {
        return result("INVALID");
      }

      if (actual > 0n) {
        hasReceipt = true;
      }

      if (actual !== maximum) {
        complete = false;
      }

      items.push({
        itemId: id,

        quantity: fromMillis(actual),
      });
    }

    if (!hasReceipt) {
      return result("NO_RECEIPT");
    }

    // A whole-package resource cannot be
    // split automatically into parent units.

    if (
      input.mode === "WHOLE_PACKAGE" &&
      !complete
    ) {
      return result("DISPUTED");
    }

    return result(
      complete
        ? "MATCHED_FULL"
        : "MATCHED_PARTIAL",
      items,
    );

  } catch {
    return result("INVALID");
  }
}