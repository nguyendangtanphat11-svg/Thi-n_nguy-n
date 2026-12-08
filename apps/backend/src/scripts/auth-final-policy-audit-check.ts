import assert from "node:assert/strict";
import { getAccessPolicyFailure } from "../modules/auth/access-policy.js";
import { assertLoginRolePolicy, LoginSessionPolicyError } from "../modules/auth/login.repository.js";
import { validatePrincipalAccess } from "../middlewares/authentication.middleware.js";
import { AuthError } from "../errors/auth.error.js";
import { ROLES } from "../constants/roles.js";
import { PERMISSIONS } from "../constants/permissions.js";
import { createSecurityAuditService, SECURITY_AUDIT_CONFIG, SECURITY_AUDIT_ACTIONS } from "../services/security-audit.service.js";
import type { SecurityAuditData, AuthorizationAuditPolicy } from "../services/security-audit.service.js";
import type { SessionPrincipal } from "../modules/auth/session.repository.js";
import type { AccessPolicyFailure } from "../modules/auth/access-policy.js";
import { runSecuritySuite } from "./auth-security-test.helpers.js";

function principal(roles: string[] = [ROLES.USER], permissions: string[] = [PERMISSIONS.PROFILE_READ]): SessionPrincipal {
  return {
    user: { id: "1", email: "test@example.com", roles, status: "ACTIVE", emailVerified: true },
    session: { id: "2", platform: "WEB", deviceName: null, expiresAt: new Date(Date.now() + 60_000).toISOString() },
    permissions,
  };
}

const policy: AuthorizationAuditPolicy = {
  type: "PERMISSION", mode: "ALL", codes: [PERMISSIONS.USER_MANAGE],
};

await runSecuritySuite("FINAL ACCESS POLICY AND AUDIT CHECK", async check => {
  await check("Valid role and permission across login and middleware", () => {
    const p = principal();
    assert.equal(getAccessPolicyFailure(p.user.roles, p.permissions), null);
    assertLoginRolePolicy(p.user.roles, p.permissions);
    validatePrincipalAccess(p);
  });
  await check("Empty permissions allowed without granting permissions", () => {
    const p = principal([ROLES.USER], []);
    assert.equal(getAccessPolicyFailure(p.user.roles, p.permissions), null);
    assertLoginRolePolicy(p.user.roles, p.permissions);
    validatePrincipalAccess(p);
  });
  const invalid: Array<{ label: string; roles: string[]; permissions: string[]; reason: AccessPolicyFailure }> = [
    { label: "No active role", roles: [], permissions: [], reason: "NO_ACTIVE_ROLE" },
    { label: "Unknown role", roles: [ROLES.USER, "UNKNOWN_ROLE"], permissions: [], reason: "INVALID_ROLE_CODE" },
    { label: "Unknown permission", roles: [ROLES.USER], permissions: ["unknown.permission"], reason: "INVALID_PERMISSION_CODE" },
    { label: "ADMIN remains fail closed", roles: [ROLES.USER, ROLES.ADMIN], permissions: [], reason: "MFA_REQUIRED" },
  ];
  for (const item of invalid) {
    await check(item.label, () => {
      assert.equal(getAccessPolicyFailure(item.roles, item.permissions), item.reason);
      assert.throws(() => assertLoginRolePolicy(item.roles, item.permissions), (error: unknown) =>
        error instanceof LoginSessionPolicyError && error.reason === item.reason);
      assert.throws(() => validatePrincipalAccess(principal(item.roles, item.permissions)), (error: unknown) =>
        error instanceof AuthError && error.code === "INVALID_ACCESS_TOKEN" && error.statusCode === 401);
    });
  }
  await check("Reject malformed collections", () => {
    assert.equal(getAccessPolicyFailure(null, []), "INVALID_ROLE_CODE");
    assert.equal(getAccessPolicyFailure([ROLES.USER], null), "INVALID_PERMISSION_CODE");
    assert.equal(getAccessPolicyFailure([ROLES.USER], [undefined]), "INVALID_PERMISSION_CODE");
  });
  await check("Authorization audit write failure does not propagate", async () => {
    let attempts = 0;
    const service = createSecurityAuditService(async () => {
      attempts++;
      throw new Error("Simulated audit database error");
    });
    await service.recordAuthorizationDenied(principal(), policy);
    assert.equal(attempts, 1);
  });
  await check("Rate limit audit write failure does not propagate or retry flood", async () => {
    let attempts = 0;
    const service = createSecurityAuditService(async () => {
      attempts++;
      throw new Error("Simulated audit database error");
    });
    await service.recordRateLimitAudit("IP", "login");
    await service.recordRateLimitAudit("IP", "login");
    assert.equal(attempts, 1);
    await service.recordRateLimitAudit("ACCOUNT", "login");
    assert.equal(attempts, 2);
  });
  await check("Failed writes release concurrency reservations", async () => {
    let attempts = 0;
    const service = createSecurityAuditService(async () => {
      attempts++;
      if (attempts <= 12) throw new Error("Simulated failure");
    });
    for (let index = 0; index < 13; index++) await service.recordAuthorizationDenied(principal(), policy);
    assert.equal(attempts, 13);
  });
  await check("Bound concurrent writes and recover after completion", async () => {
    let attempts = 0;
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const service = createSecurityAuditService(async () => { attempts++; await gate; });
    const limit = SECURITY_AUDIT_CONFIG.maxConcurrentWrites;
    const pending = Array.from({ length: limit + 3 }, () => service.recordAuthorizationDenied(principal(), policy));
    try { assert.equal(attempts, limit); }
    finally { release(); await Promise.all(pending); }
    await service.recordAuthorizationDenied(principal(), policy);
    assert.equal(attempts, limit + 1);
  });
  await check("Audit writer receives only intended metadata", async () => {
    const events: SecurityAuditData[] = [];
    const service = createSecurityAuditService(async data => { events.push(data); });
    await service.recordAuthorizationDenied(principal(), policy);
    assert.deepEqual(events, [{
      actor_id: 1n, entity_id: 2n, entity_type: "USER_SESSION", action: SECURITY_AUDIT_ACTIONS.AUTHORIZATION_DENIED,
      details: { reason: "FORBIDDEN", policyType: "PERMISSION", policyMode: "ALL", requiredCodes: [PERMISSIONS.USER_MANAGE] },
    }]);
  });
});
