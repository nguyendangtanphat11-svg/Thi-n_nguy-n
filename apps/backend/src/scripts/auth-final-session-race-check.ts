import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { getPrismaClient, disconnectPrisma } from "../config/prisma.js";
import { createRegistration, verifyEmailByTokenHash } from "../modules/auth/auth.repository.js";
import { createLoginSession } from "../modules/auth/login.repository.js";
import { findActiveSession, revokeLoginSession, rotateRefreshToken } from "../modules/auth/session.repository.js";
import { revokeSessionByRefreshHash } from "../modules/auth/session-logout.repository.js";
import { generateRefreshToken } from "../modules/auth/token.service.js";
import { hashPassword } from "../modules/auth/password.service.js";
import { createOpaqueToken } from "../utils/crypto.js";
import { requireLocalTestDatabase, runSecuritySuite } from "./auth-security-test.helpers.js";

await runSecuritySuite("FINAL SESSION RACE CHECK", async check => {
  requireLocalTestDatabase();
  const prisma = getPrismaClient();
  let userId: bigint | null = null;
  try {
    const email = `auth-final-${randomUUID()}@example.com`;
    const passwordHash = await hashPassword(randomBytes(24).toString("hex"));
    const verification = createOpaqueToken();
    const registration = await createRegistration({
      email, passwordHash, fullName: "Final Session Race Test",
      tokenHash: verification.tokenHash, tokenExpiresAt: new Date(Date.now() + 30 * 60_000),
    });
    assert.ok(registration);
    const id = BigInt(registration.user.id);
    userId = id;
    assert.ok(await verifyEmailByTokenHash(verification.tokenHash));

    async function newSession() {
      const first = generateRefreshToken();
      const result = await createLoginSession({
        userId: id, email, expectedPasswordHash: passwordHash, refreshTokenHash: first.tokenHash,
        platform: "WEB", deviceName: "Final Session Race Test", ipAddress: null, userAgent: null, ttlDays: 7,
      });
      assert.ok(result);
      return { sid: BigInt(result.session.id), first, next: generateRefreshToken() };
    }
    async function assertRevoked(sid: bigint) {
      assert.equal(await findActiveSession(id, sid), null);
      const activeTokens = await prisma.session_refresh_tokens.count({ where: { session_id: sid, revoked_at: null } });
      assert.equal(activeTokens, 0);
    }
    await check("Logout first prevents refresh", async () => {
      const { sid, first, next } = await newSession();
      await revokeSessionByRefreshHash(first.tokenHash);
      const result = await rotateRefreshToken(first.tokenHash, next.tokenHash, p => p.session.id);
      assert.equal(result.status, "INVALID");
      await assertRevoked(sid);
    });
    await check("Refresh first rejects stale logout token under lock", async () => {
      const { sid, first, next } = await newSession();
      const result = await rotateRefreshToken(first.tokenHash, next.tokenHash, p => p.session.id);
      assert.equal(result.status, "SUCCESS");
      // Simulate the candidate having been read before rotation acquired its lock.
      await revokeLoginSession(id, sid, first.tokenHash);
      assert.ok(await findActiveSession(id, sid));
      await revokeSessionByRefreshHash(first.tokenHash);
      assert.ok(await findActiveSession(id, sid));
      await revokeSessionByRefreshHash(next.tokenHash);
      await assertRevoked(sid);
    });
    await check("Concurrent refresh and cookie logout remain consistent", async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const { sid, first, next } = await newSession();
        const [rotation] = await Promise.all([
          rotateRefreshToken(first.tokenHash, next.tokenHash, p => p.session.id),
          revokeSessionByRefreshHash(first.tokenHash),
        ]);
        if (rotation.status === "SUCCESS") {
          assert.ok(await findActiveSession(id, sid));
          const current = await prisma.user_sessions.findUnique({ where: { id: sid }, select: { refresh_token_hash: true } });
          assert.equal(current?.refresh_token_hash, next.tokenHash);
          const usable = await prisma.session_refresh_tokens.count({
            where: { session_id: sid, revoked_at: null, used_at: null, replaced_by_id: null },
          });
          assert.equal(usable, 1);
          await revokeSessionByRefreshHash(next.tokenHash);
        } else {
          assert.equal(rotation.status, "INVALID");
        }
        await assertRevoked(sid);
      }
    });
    await check("Access-token/internal revocation ignores current refresh hash", async () => {
      const { sid, first, next } = await newSession();
      assert.equal((await rotateRefreshToken(first.tokenHash, next.tokenHash, p => p.session.id)).status, "SUCCESS");
      await revokeLoginSession(id, sid);
      await assertRevoked(sid);
    });
    await check("Repeated logout remains idempotent", async () => {
      const { sid, first } = await newSession();
      await revokeSessionByRefreshHash(first.tokenHash);
      await revokeSessionByRefreshHash(first.tokenHash);
      await assertRevoked(sid);
      const count = await prisma.audit_logs.count({ where: { action: "USER_SESSION_REVOKED", entity_type: "USER_SESSION", entity_id: sid } });
      assert.equal(count, 1);
    });
  } finally {
    try {
      if (userId !== null) {
        const id = userId;
        const sessions = await prisma.user_sessions.findMany({ where: { user_id: id, revoked_at: null }, select: { id: true } });
        for (const session of sessions) await revokeLoginSession(id, session.id);
        console.info("[INFO] Test sessions revoked; test account retained.");
      }
    } finally { await disconnectPrisma(); }
  }
});
