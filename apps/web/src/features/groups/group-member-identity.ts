import { isId } from '../community/workspace-api';
import type { GroupMemberIdentity } from './group.types';

// Validate identity against the enclosing, already authorized row. A missing
// identity is compatible with legacy responses and unchanged write endpoints.
export function isGroupMemberIdentity(
  value: unknown,
  expectedUserId: unknown,
): value is GroupMemberIdentity | null | undefined {
  if (!isId(expectedUserId)) return false;
  if (value === null || value === undefined) return true;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Object.keys(row).length === 3 &&
    Object.hasOwn(row, 'userId') && Object.hasOwn(row, 'displayName') &&
    Object.hasOwn(row, 'canViewProfile') &&
    row.userId === expectedUserId && row.canViewProfile === true &&
    (row.displayName === null || typeof row.displayName === 'string');
}
