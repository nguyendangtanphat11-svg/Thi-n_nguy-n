import { ROLES, isValidRoleCode } from '../../constants/roles.js';
import { PERMISSIONS } from '../../constants/permissions.js';
import { hasAdminSession, isAdminId, type AdminSessionFacts } from '../administration/administration.policy.js';

// Internal, trusted facts only. Never construct these from HTTP body fields.
export const REVOCABLE_ROLES = Object.freeze([ROLES.COORDINATOR, ROLES.SPONSOR, ROLES.VOLUNTEER] as const);
export type RevocableRole = typeof REVOCABLE_ROLES[number];
export type RevocationErrorCode = 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT' | 'INVALID_REQUEST_BODY';
export class RoleRevocationError extends Error {
  constructor(readonly code: RevocationErrorCode) { super(code); this.name = 'RoleRevocationError'; }
}
const fail = (code: RevocationErrorCode): never => { throw new RoleRevocationError(code); };
const isRevocable = (code: unknown): code is RevocableRole => REVOCABLE_ROLES.some(r => r === code);
export interface AssignmentFacts { readonly id: string; readonly code: string; readonly active: boolean; }
export interface TargetFacts { readonly id: string; readonly status: string; readonly deleted: boolean; readonly assignments: readonly AssignmentFacts[]; }
export interface RevokeInput { readonly assignmentId: string; readonly roleCode: RevocableRole; }
export function parseRoleRevocation(raw: unknown): RevokeInput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return fail('INVALID_REQUEST_BODY');
  const keys = Reflect.ownKeys(raw);
  if (keys.length !== 2 || !keys.includes('assignmentId') || !keys.includes('roleCode')) return fail('INVALID_REQUEST_BODY');
  const input = raw as Record<string,unknown>;
  if (!isAdminId(input.assignmentId) || !isRevocable(input.roleCode)) return fail('INVALID_REQUEST_BODY');
  return Object.freeze({assignmentId: input.assignmentId, roleCode: input.roleCode});
}
export function requireRoleRevocationAccess(actor: AdminSessionFacts, targetId: string, now: Date): void {
  if (!isAdminId(targetId)) fail('INVALID_REQUEST_BODY');
  if (!hasAdminSession(actor, now) || actor.userId === targetId ||
    !actor.permissions.includes(PERMISSIONS.ROLE_MANAGE) || !actor.permissions.includes(PERMISSIONS.COMMUNITY_MODERATE)) fail('FORBIDDEN');
}
function requireTarget(target: TargetFacts | null, id: string): TargetFacts {
  if (!target || target.id !== id || target.deleted !== false) return fail('NOT_FOUND');
  if (!Array.isArray(target.assignments) || target.assignments.length > 5 || target.assignments.some(a => !isAdminId(a.id) || !isValidRoleCode(a.code) || typeof a.active !== 'boolean') ||
    new Set(target.assignments.map(a => a.id)).size !== target.assignments.length || new Set(target.assignments.map(a => a.code)).size !== target.assignments.length) return fail('CONFLICT');
  // Even an inactive ADMIN assignment is protected. Keep an active USER baseline.
  if (target.assignments.some(a => a.code === ROLES.ADMIN)) return fail('FORBIDDEN');
  if (!['PENDING','ACTIVE','SUSPENDED','LOCKED'].includes(target.status) || !target.assignments.some(a => a.code === ROLES.USER && a.active)) return fail('CONFLICT');
  return target;
}
export interface RevocationCandidateDto { assignmentId: string; roleCode: RevocableRole; active: boolean; }
export function listRevocationCandidates(actor: AdminSessionFacts, targetId: string, target: TargetFacts | null, now: Date): RevocationCandidateDto[] {
  requireRoleRevocationAccess(actor, targetId, now);
  return requireTarget(target,targetId).assignments.flatMap(a => isRevocable(a.code) ? [{assignmentId:a.id,roleCode:a.code,active:a.active}] : []);
}
export interface RevocationTx {
  revalidate(): Promise<AdminSessionFacts>;
  lockTarget(id: string): Promise<TargetFacts | null>;
  removeAssignment(targetId: string, assignmentId: string, roleCode: RevocableRole): Promise<number>;
  revokeSessions(targetId: string, now: Date): Promise<number>;
  audit(actorId: string, targetId: string, input: RevokeInput, sessionsRevoked: number): Promise<void>;
}
export type RevocationRunner = <T>(fn: (tx: RevocationTx) => Promise<T>) => Promise<T>;
export interface RevocationResult { userId: string; assignmentId: string; roleCode: RevocableRole; sessionsRevoked: number; }
// Runner MUST use a single Serializable transaction, locking actor then target.
// No retries: a stale assignment must be reviewed again. Audit failure rolls back.
export async function revokeRole(run: RevocationRunner, targetId: string, raw: unknown, clock: () => Date = () => new Date()): Promise<RevocationResult> {
  const input = parseRoleRevocation(raw);
  if (!isAdminId(targetId)) return fail('INVALID_REQUEST_BODY');
  return run(async tx => {
    const actor = await tx.revalidate();
    requireRoleRevocationAccess(actor,targetId,clock());
    const target = await tx.lockTarget(targetId);
    const candidates = listRevocationCandidates(actor,targetId,target,clock());
    if (!candidates.some(a => a.assignmentId === input.assignmentId && a.roleCode === input.roleCode)) return fail('CONFLICT');
    if (await tx.removeAssignment(targetId,input.assignmentId,input.roleCode) !== 1) return fail('CONFLICT');
    const sessionsRevoked = await tx.revokeSessions(targetId,clock());
    if (!Number.isSafeInteger(sessionsRevoked) || sessionsRevoked < 0) return fail('CONFLICT');
    await tx.audit(actor.userId,targetId,input,sessionsRevoked);
    const fresh = await tx.revalidate();
    requireRoleRevocationAccess(fresh,targetId,clock());
    if (fresh.userId !== actor.userId || fresh.sessionId !== actor.sessionId || fresh.mfaVerifiedAt !== actor.mfaVerifiedAt) return fail('FORBIDDEN');
    return {userId:targetId,assignmentId:input.assignmentId,roleCode:input.roleCode,sessionsRevoked};
  });
}
