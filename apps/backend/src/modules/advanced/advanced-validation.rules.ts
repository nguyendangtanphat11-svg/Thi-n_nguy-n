// 11.2.3 — Pure input predicates. Not authentication or resource authorization.
import { ADVANCED_ID_LIMITS, ADVANCED_PAGINATION } from './advanced.constants.js';

export function isAdvancedApiId(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value) && !/[\r\n]/.test(value) && BigInt(value) <= ADVANCED_ID_LIMITS.MAX;
}
export function isAdvancedLimit(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,2}$/.test(value) && !/[\r\n]/.test(value) && Number(value) <= ADVANCED_PAGINATION.MAX_LIMIT;
}
// Only canonical UTC timestamps with millisecond precision. Reject normalized invalid dates.
export function isAdvancedTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.length !== 24 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  if (value < '1000-01-01T00:00:00.000Z') return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}
// Exact decimal strings for verified PUBLIC institution proposals only.
export function isPublicCoordinate(value: unknown, axis: 'latitude' | 'longitude'): value is string {
  if (typeof value !== 'string' || value.length > 11 || !/^-?(?:0|[1-9][0-9]{0,2})(?:\.[0-9]{1,6})?$/.test(value) || /[\r\n]/.test(value)) return false;
  const [whole = '', fraction = ''] = value.replace(/^-/, '').split('.');
  const scaled = BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
  return scaled <= (axis === 'latitude' ? 90n : 180n) * 1000000n;
}
// Preserve normal Unicode and line breaks, reject hidden controls and unpaired UTF-16 surrogates.
export function isAdvancedText(value: unknown, max: number, multiline = true): value is string {
  if (typeof value !== 'string' || value.length > max || !value.trim()) return false;
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value)) return false;
  if (!multiline && /[\r\n\t\u2028\u2029]/u.test(value)) return false;
  for (const char of value) { const code = char.codePointAt(0)!; if (code >= 0xd800 && code <= 0xdfff) return false; }
  return true;
}
