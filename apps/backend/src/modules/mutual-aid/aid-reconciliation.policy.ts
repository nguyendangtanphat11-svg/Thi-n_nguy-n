export function aidMillis(value: string): bigint {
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

export function aidDecimal(value: bigint): string {
  if (
    value < 0n ||
    value > 999999999999n
  ) {
    throw new Error("QUANTITY_OUT_OF_RANGE");
  }

  return String(value / 1000n) +
    "." +
    String(value % 1000n).padStart(3, "0");
}

export function reconcileAidQuantity(
  input: {
    total: string;

    reserved: string;

    received: string;

    outstanding: string;

    actual: string;
  },
) {
  const total = aidMillis(input.total);

  const reserved = aidMillis(input.reserved);

  const received = aidMillis(input.received);

  const outstanding =
    aidMillis(input.outstanding);

  const actual = aidMillis(input.actual);

  if (
    total <= 0n ||
    reserved + received > total ||
    outstanding > reserved ||
    actual > outstanding ||
    actual > reserved
  ) {
    throw new Error("INVALID_QUANTITY_LEDGER");
  }

  const nextReserved =
    reserved - actual;

  const nextReceived =
    received + actual;

  if (
    nextReserved < 0n ||
    nextReceived > total ||
    nextReserved + nextReceived > total
  ) {
    throw new Error("INVALID_RECONCILIATION");
  }

  return {
    reserved: aidDecimal(nextReserved),

    received: aidDecimal(nextReceived),

    outstanding:
      aidDecimal(outstanding - actual),

    changed: actual > 0n,
  };
}