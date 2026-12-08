import { searchPath } from './search-state';

export type Suggestion = { key: string; label: string; detail: string; href: string; userId?: string };
export const HISTORY_LIMIT = 6;
export const SUGGESTION_LIMIT = 4;
export function suggestionQuery(value: string): string | null {
  const query = value.trim();
  const length = Array.from(query).length;
  return length >= 2 && length <= 200 ? query : null;
}
export function addSearchHistory(history: readonly string[], value: string): string[] {
  const query = value.trim();
  if (!query || Array.from(query).length > 200) return [...history];
  return [query, ...history.filter(item => item.toLocaleLowerCase('vi') !== query.toLocaleLowerCase('vi'))].slice(0, HISTORY_LIMIT);
}
export function recentSuggestions(history: readonly string[]): Suggestion[] {
  return history.slice(0, HISTORY_LIMIT).map((query, i) => ({ key: `recent:${i}`, label: query, detail: 'Tìm kiếm gần đây', href: searchPath(query, 'POST') }));
}
export function uniqueSuggestions(rows: readonly Suggestion[]): Suggestion[] {
  return [...new Map(rows.map(row => [row.key, row])).values()];
}
export function moveSelection(index: number, direction: 1 | -1, length: number): number {
  if (length <= 0) return -1;
  if (index < 0 || index >= length) return direction === 1 ? 0 : length - 1;
  return (index + direction + length) % length;
}
