export type SearchKind = 'POST' | 'USER';
export function readSearch(address: string): { q: string; kind: SearchKind } {
  const params = new URLSearchParams(address.split('?')[1] ?? '');
  return { q: (params.get('q') ?? '').trim(), kind: params.get('kind') === 'USER' ? 'USER' : 'POST' };
}
export function searchPath(q: string, kind: SearchKind): string {
  const params = new URLSearchParams({ kind });
  if (q.trim()) params.set('q', q.trim());
  return `/search?${params.toString()}`;
}
export function mergeSearchPage<T>(previous: readonly T[], incoming: readonly T[], key: (item: T) => string): T[] {
  const rows = new Map<string, T>();
  for (const row of previous) rows.set(key(row), row);
  for (const row of incoming) rows.set(key(row), row);
  return [...rows.values()];
}
export function validSearchCursor(previous: string | null, next: string | null): boolean {
  // Existing community pagination uses strictly descending unsigned BIGINT IDs.
  const valid = (s: string) => /^[1-9][0-9]{0,19}$/.test(s) && BigInt(s) <= 18446744073709551615n;
  return next === null || (valid(next) && (previous === null || (valid(previous) && BigInt(next) < BigInt(previous))));
}
