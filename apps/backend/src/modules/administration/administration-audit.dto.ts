import { canReadOwnAdminAudit, isAdminId, isAdminTimestamp, type AdminSessionFacts, type OwnAuditGroup } from './administration.policy.js';
// Explicit action/entity pairs from task-12.1-source-review.txt. Unknown actions fail closed.
const ACTIONS = Object.freeze({
  ADMIN_ACCOUNT_EDIT_NAME: ['ACCOUNT','USER'], ADMIN_ACCOUNT_SUSPEND: ['ACCOUNT','USER'],
  ADMIN_ACCOUNT_RESTORE: ['ACCOUNT','USER'], ADMIN_ACCOUNT_REVOKE_SESSIONS: ['ACCOUNT','USER'],
  ADMIN_ACCOUNT_SOFT_DELETE: ['ACCOUNT','USER'], ADMIN_ACCOUNT_INVITED: ['ACCOUNT','USER'],
  USER_ROLE_ASSIGNED: ['ROLE','USER'], USER_ROLE_REVOKED: ['ACCOUNT','USER'], ROLE_PERMISSIONS_UPDATED: ['PERMISSION','ROLE'],
  COMMUNITY_ADMIN_POST_EDIT: ['MODERATION','POST'], COMMUNITY_ADMIN_POST_HIDE: ['MODERATION','POST'],
  COMMUNITY_ADMIN_POST_DELETE: ['MODERATION','POST'], COMMUNITY_ADMIN_POST_REQUEUE: ['MODERATION','POST'],
  COMMUNITY_ADMIN_COMMENT_EDIT: ['MODERATION','COMMENT'], COMMUNITY_ADMIN_COMMENT_HIDE: ['MODERATION','COMMENT'],
  COMMUNITY_ADMIN_COMMENT_DELETE: ['MODERATION','COMMENT'], COMMUNITY_ADMIN_COMMENT_REQUEUE: ['MODERATION','COMMENT'],
  COMMUNITY_ADMIN_MEDIA_HIDE: ['MODERATION','MEDIA_FILE'], COMMUNITY_ADMIN_MEDIA_DELETE: ['MODERATION','MEDIA_FILE'],
  COMMUNITY_ADMIN_MEDIA_REQUEUE: ['MODERATION','MEDIA_FILE'], COMMUNITY_REPORT_RESOLVED: ['MODERATION','REPORT'],
  COMMUNITY_REPORT_DISMISSED: ['MODERATION','REPORT'],
} as const satisfies Record<string, readonly [OwnAuditGroup, string]>);
export type AdminAuditAction = keyof typeof ACTIONS;
export interface OwnAdminAuditRecord {
  readonly id: bigint;
  readonly actor_id: bigint | null;
  readonly action: string;
  readonly entity_type: string;
  readonly entity_id: bigint | null;
  readonly created_at: Date;
}
export interface OwnAdminAuditDto { id: string; action: AdminAuditAction; group: OwnAuditGroup; targetType: string; targetId: string; createdAt: string; }
export function isAdminAuditAction(value: unknown): value is AdminAuditAction {
  return typeof value === 'string' && Object.hasOwn(ACTIONS, value);
}
export function toOwnAdminAuditDto(row: OwnAdminAuditRecord, facts: AdminSessionFacts, now: Date): OwnAdminAuditDto | null {
  if (!isAdminAuditAction(row.action) || typeof row.actor_id !== 'bigint' || row.actor_id.toString() !== facts.userId ||
    typeof row.id !== 'bigint' || !isAdminId(row.id.toString()) || typeof row.entity_id !== 'bigint' || !isAdminId(row.entity_id.toString()) ||
    !(row.created_at instanceof Date) || !Number.isFinite(row.created_at.getTime()) || row.created_at > now) return null;
  const [group, targetType] = ACTIONS[row.action];
  if (targetType !== row.entity_type || !canReadOwnAdminAudit(facts, group, now)) return null;
  return {id: row.id.toString(), action: row.action, group, targetType, targetId: row.entity_id.toString(), createdAt: row.created_at.toISOString()};
}
export interface OwnAdminAuditQuery { cursor: string | null; limit: number; action: AdminAuditAction | null; from: string; until: string; }
// Proposed query contract only. No raw input passed to a database.
export function parseOwnAdminAuditQuery(raw: unknown, now: Date): OwnAdminAuditQuery {
  const bad = (): never => { throw new TypeError('Invalid administrative audit query'); };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) || !Number.isFinite(now.getTime())) return bad();
  const q = raw as Record<string, unknown>;
  if (Reflect.ownKeys(q).some(k => typeof k !== 'string' || !['cursor','limit','action','from','until'].includes(k))) return bad();
  const cursor = q.cursor === undefined ? null : q.cursor;
  if (cursor !== null && !isAdminId(cursor)) return bad();
  const limit = q.limit === undefined ? '20' : q.limit;
  if (typeof limit !== 'string' || !/^(?:[1-9]|[12][0-9]|30)$/.test(limit)) return bad();
  const action = q.action === undefined ? null : q.action;
  if (action !== null && !isAdminAuditAction(action)) return bad();
  const until = q.until === undefined ? now.toISOString() : q.until;
  if (!isAdminTimestamp(until) || Date.parse(until) > now.getTime()) return bad();
  const from = q.from === undefined ? new Date(Date.parse(until)-7*86400000).toISOString() : q.from;
  if (!isAdminTimestamp(from) || Date.parse(from) >= Date.parse(until) || Date.parse(until)-Date.parse(from)>31*86400000) return bad();
  return {cursor,limit:Number(limit),action,from,until};
}

// Shared allowlist for query construction; returns fresh pairs, never exposes raw details.
export function ownAdminAuditPairs(facts: AdminSessionFacts, now: Date): {action: AdminAuditAction; targetType: string}[] {
  return (Object.keys(ACTIONS) as AdminAuditAction[]).filter(action => canReadOwnAdminAudit(facts, ACTIONS[action][0], now)).map(action => ({action, targetType: ACTIONS[action][1]}));
}
