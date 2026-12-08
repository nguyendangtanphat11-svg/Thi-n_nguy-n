// B03.9 — opaque, short-lived, one-use review capability. Not authentication.
// Single Node process only. Restart/worker change invalidates outstanding tokens.
import { createHash, randomBytes } from "node:crypto";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import type { ModerationRepositorySnapshot } from "./moderation.repository.js";
import type { ModerationDecision, ModerationTargetKind } from "./moderation.types.js";
const TTL_MS = 5 * 60 * 1000;
const MAX_RECORDS = 1000;
const MAX_PER_SESSION = 10;
interface Entry {
  readonly userId: string;
  readonly sessionId: string;
  readonly snapshot: ModerationRepositorySnapshot;
  readonly allowed: readonly ModerationDecision[];
  readonly expiresAt: number;
}
const records = new Map<string, Entry>();
const digest = (token: string): string => createHash("sha256").update(token, "ascii").digest("hex");
function identity(actor: CommunityActor): { userId: string; sessionId: string } {
  if (actor.kind !== "AUTHENTICATED") throw new CommunityError("FORBIDDEN");
  return { userId: actor.principal.user.id, sessionId: actor.principal.session.id };
}
function prune(now: number): void {
  for (const [key, entry] of records) if (entry.expiresAt <= now) records.delete(key);
}
// Internal: only call after authorized review projection was loaded.
export function issueModerationSnapshotToken(actor: CommunityActor, snapshot: ModerationRepositorySnapshot, allowed: readonly ModerationDecision[]): { snapshotToken: string; expiresAt: string } {
  const principal = identity(actor);
  const now = Date.now();
  prune(now);
  const sessionExpiry = actor.kind === "AUTHENTICATED" ? Date.parse(actor.principal.session.expiresAt) : NaN;
  const expiresAt = Math.min(now + TTL_MS, sessionExpiry);
  if (!Number.isFinite(expiresAt) || expiresAt <= now || allowed.length === 0 || snapshot.deletedAt !== null) throw new CommunityError("FORBIDDEN");
  let count = 0;
  for (const entry of records.values()) if (entry.userId === principal.userId && entry.sessionId === principal.sessionId) count++;
  if (count >= MAX_PER_SESSION || records.size >= MAX_RECORDS) throw new CommunityError("RATE_LIMIT_EXCEEDED");
  const token = randomBytes(32).toString("hex");
  const key = digest(token);
  if (records.has(key)) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  records.set(key, Object.freeze({ ...principal, snapshot: Object.freeze({ ...snapshot }), allowed: Object.freeze([...allowed]), expiresAt }));
  return { snapshotToken: token, expiresAt: new Date(expiresAt).toISOString() };
}
// Synchronous validation + deletion before awaiting a DB mutation: at most
// one submission per token in this process. Errors require a new review.
export function consumeModerationSnapshotToken(actor: CommunityActor, token: string, kind: ModerationTargetKind, id: bigint, decision: ModerationDecision): ModerationRepositorySnapshot {
  const principal = identity(actor);
  if (typeof token !== "string" || token.length !== 64 || !/^[0-9a-f]{64}$/.test(token)) throw new CommunityError("CONFLICT");
  const now = Date.now();
  prune(now);
  const key = digest(token);
  const entry = records.get(key);
  if (entry === undefined || entry.expiresAt <= now || entry.userId !== principal.userId || entry.sessionId !== principal.sessionId ||
      entry.snapshot.kind !== kind || entry.snapshot.id !== id || !entry.allowed.includes(decision)) throw new CommunityError("CONFLICT");
  records.delete(key);
  return entry.snapshot;
}
