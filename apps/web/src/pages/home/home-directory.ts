import {validId} from '../../routes/paths';

type PublicEntry = Record<string, unknown> & {id: string; isTest: boolean};

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid public directory response');
  }
  return value as Record<string, unknown>;
}

export async function loadHomeDirectory(
  loadPage: (cursor: string | null) => Promise<unknown>,
  limit: number,
): Promise<{items: PublicEntry[]}> {
  const items = new Map<string, PublicEntry>();
  let cursor: string | null = null;

  do {
    const page = record(await loadPage(cursor));
    if (!Array.isArray(page.items)) throw new Error('Invalid public directory items');

    for (const value of page.items) {
      const item = record(value);
      if (typeof item.id !== 'string' || !validId(item.id)) {
        throw new Error('Invalid public directory ID');
      }
      if ((item.isTest !== false && !(item.isTest === true && (import.meta.env?.DEV === true && typeof window !== 'undefined' && ['localhost','127.0.0.1','[::1]','::1'].includes(window.location.hostname)))) || items.has(item.id)) continue;
      items.set(item.id, {...item, id: item.id, isTest: item.isTest === true});
      if (items.size === limit) return {items: [...items.values()]};
    }

    const next = page.nextCursor;
    if (next === null) break;
    if (typeof next !== 'string' || !validId(next) || (cursor !== null && BigInt(next) >= BigInt(cursor))) {
      throw new Error('Invalid public directory cursor');
    }
    cursor = next;
  } while (cursor !== null);

  return {items: [...items.values()]};
}
