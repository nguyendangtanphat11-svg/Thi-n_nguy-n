import { getPrismaClient } from "../config/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { SessionPrincipal } from "../modules/auth/session.repository.js";
import type { RoleCode } from "../constants/roles.js";
import type { PermissionCode } from "../constants/permissions.js";

export const SECURITY_AUDIT_ACTIONS = Object.freeze({
  ACCOUNT_RATE_LIMITED: "AUTH_ACCOUNT_RATE_LIMITED",
  IP_RATE_LIMITED: "AUTH_IP_RATE_LIMITED",
  AUTHORIZATION_DENIED: "AUTHORIZATION_DENIED",
} as const);

export type SecurityAuditAction = typeof SECURITY_AUDIT_ACTIONS[keyof typeof SECURITY_AUDIT_ACTIONS];
export const SECURITY_AUDIT_CONFIG = Object.freeze({
  rateLimitLogIntervalMs: 60 * 1000,
  maxConcurrentWrites: 8,
  warningIntervalMs: 60 * 1000,
});

export type AuthAuditEndpoint = "register" | "verify-email" | "resend-verification" | "login" | "refresh" | "logout" | "me" | "password-resets" | "password-resets/confirm"
  | "sessions" | "sessions/revoke" | "sessions/others";
export type RateLimitScope = "ACCOUNT" | "IP";
type AuthorizationMode = "ALL" | "ANY";
export type AuthorizationAuditPolicy =
  | { type: "ROLE"; mode: AuthorizationMode; codes: readonly RoleCode[] }
  | { type: "PERMISSION"; mode: AuthorizationMode; codes: readonly PermissionCode[] };

export interface SecurityAuditData {
  actor_id: bigint | null;
  action: SecurityAuditAction;
  entity_type: "USER" | "USER_SESSION";
  entity_id: bigint | null;
  details: Prisma.InputJsonObject;
}

export type SecurityAuditWriter = (data: SecurityAuditData) => Promise<void>;

async function persistSecurityAudit(data: SecurityAuditData): Promise<void> {
  await getPrismaClient().audit_logs.create({ data, select: { id: true } });
}

// Isolated instance state allows tests to inject a failing writer without
// modifying the live Prisma client or stopping the database.
export function createSecurityAuditService(writer: SecurityAuditWriter = persistSecurityAudit) {
  const lastRateLimitAudit = new Map<string, number>();
  let activeWrites = 0;
  let lastWarningAt: number | undefined;

  function reportAuditWarning(): void {
    const now = Date.now();
    if (lastWarningAt !== undefined && now - lastWarningAt < SECURITY_AUDIT_CONFIG.warningIntervalMs) return;
    lastWarningAt = now;
    console.warn("[SECURITY_AUDIT] Audit event could not be recorded.");
  }

  async function writeSecurityAudit(data: SecurityAuditData): Promise<void> {
    if (activeWrites >= SECURITY_AUDIT_CONFIG.maxConcurrentWrites) {
      reportAuditWarning();
      return;
    }
    activeWrites += 1;
    try {
      await writer(data);
    } catch {
      // Best-effort denial telemetry must not override an access decision.
      reportAuditWarning();
    } finally {
      activeWrites -= 1;
    }
  }

  async function recordRateLimitAudit(scope: RateLimitScope, endpoint: AuthAuditEndpoint): Promise<void> {
    const now = Date.now();
    const key = `${scope}:${endpoint}`;
    const previous = lastRateLimitAudit.get(key);
    if (previous !== undefined && now - previous < SECURITY_AUDIT_CONFIG.rateLimitLogIntervalMs) return;
    // Sample attempts, even failed writes, to prevent retry floods on DB errors.
    lastRateLimitAudit.set(key, now);
    await writeSecurityAudit({
      actor_id: null,
      action: scope === "ACCOUNT" ? SECURITY_AUDIT_ACTIONS.ACCOUNT_RATE_LIMITED : SECURITY_AUDIT_ACTIONS.IP_RATE_LIMITED,
      entity_type: "USER",
      entity_id: null,
      details: { reason: "RATE_LIMIT_EXCEEDED", scope, endpoint, sampled: true },
    });
  }

  async function recordAuthorizationDenied(principal: SessionPrincipal, policy: AuthorizationAuditPolicy): Promise<void> {
    try {
      await writeSecurityAudit({
        actor_id: BigInt(principal.user.id),
        action: SECURITY_AUDIT_ACTIONS.AUTHORIZATION_DENIED,
        entity_type: "USER_SESSION",
        entity_id: BigInt(principal.session.id),
        details: { reason: "FORBIDDEN", policyType: policy.type, policyMode: policy.mode, requiredCodes: [...policy.codes] },
      });
    } catch {
      reportAuditWarning();
    }
  }

  return { recordRateLimitAudit, recordAuthorizationDenied };
}

// Production callers keep their existing imports and use one instance.
const auditService = createSecurityAuditService();
export const { recordRateLimitAudit, recordAuthorizationDenied } = auditService;
