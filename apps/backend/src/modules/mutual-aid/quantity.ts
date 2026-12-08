import { QUANTITY_MAX_MILLIS, QUANTITY_SCALE } from './constants.js';

export const quantityPattern = /^(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,3})?$/u;

// Exact DECIMAL(12,3) arithmetic. Never pass a JS Number from Prisma.
export function quantityToMillis(value: string): bigint {
  if (!quantityPattern.test(value) || value.trim() !== value) throw new RangeError('Invalid quantity');
  const [whole = '', fraction = ''] = value.split('.');
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(QUANTITY_SCALE, '0'));
}
export function millisToQuantity(value: bigint): string {
  if (value < 0n || value > QUANTITY_MAX_MILLIS) throw new RangeError('Quantity out of range');
  return (value / 1000n).toString() + '.' + (value % 1000n).toString().padStart(QUANTITY_SCALE,'0');
}
