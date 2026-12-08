export interface LiveCompletionItem {
  itemId: string;
  name: string;
  unit: string;
  quantity: string;
}

export function matchesCompletionSnapshot(
  snapshot: unknown,
  live: readonly LiveCompletionItem[],
): boolean {

  if (
    !Array.isArray(snapshot) ||
    snapshot.length !== live.length ||
    live.length < 1 ||
    live.length > 50
  ) {
    return false;
  }

  const seen = new Set<string>();

  for (const line of live) {

    if (
      seen.has(line.itemId) ||
      !/^[1-9][0-9]{0,19}$/.test(line.itemId) ||
      !/^(0|[1-9][0-9]{0,8})\.[0-9]{3}$/
        .test(line.quantity) ||
      line.quantity === "0.000"
    ) {
      return false;
    }

    seen.add(line.itemId);

    const matches = snapshot.filter(value => {

      if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value)
      ) return false;

      const item =
        value as Record<string, unknown>;

      return item.itemId === line.itemId &&
        item.name === line.name &&
        item.unit === line.unit &&
        item.quantity === line.quantity;
    });

    if (matches.length !== 1) {
      return false;
    }
  }

  return true;
}