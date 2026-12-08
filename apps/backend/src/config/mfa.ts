import { Buffer } from "node:buffer";
import { timingSafeEqual } from "node:crypto";

export class MfaConfigurationError extends Error {
  constructor() {
    super("MFA configuration is missing or invalid.");
    this.name = "MfaConfigurationError";
  }
}

export interface MfaConfig {
  readonly activeKeyId: string;
  readonly issuer: string;
  // Return a defensive copy; keys must never be serialized or logged.
  getKey(keyId: string): Buffer;
}

export function isMfaKeyId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

// Independent opt-in; does NOT authorize any request or bypass existing access policy.
export function isAdminMfaEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const value = env.ADMIN_MFA_ENABLED ?? "false";
  if (value !== "true" && value !== "false") throw new MfaConfigurationError();
  return value === "true";
}

/** Call only after environment loading. No implicit/default secret. */
export function getMfaConfig(env: NodeJS.ProcessEnv = process.env): MfaConfig {
  const activeKeyId = env.MFA_ACTIVE_KEY_ID;
  const raw = env.MFA_KEYS_JSON;
  const issuer = env.MFA_ISSUER ?? "Community Connect";
  if (!isMfaKeyId(activeKeyId) || !raw || raw.length > 8192 ||
      issuer.length === 0 || issuer.length > 64 || issuer.trim() !== issuer ||
      /[:\x00-\x1f\x7f]/u.test(issuer)) {
    throw new MfaConfigurationError();
  }

  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new MfaConfigurationError(); }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new MfaConfigurationError();
  }
  const entries = Object.entries(parsed);
  if (entries.length < 1 || entries.length > 8) throw new MfaConfigurationError();
  const keys = new Map<string, Buffer>();
  for (const [id, value] of entries) {
    if (!isMfaKeyId(id) || typeof value !== "string" || !/^[a-fA-F0-9]{64}$/.test(value)) {
      throw new MfaConfigurationError();
    }
    const key = Buffer.from(value, "hex");
    // Catch obvious zero keys, duplicates and JWT reuse. Entropy is an operator responsibility.
    if (key.every(byte => byte === 0) ||
        [...keys.values()].some(previous => timingSafeEqual(previous, key))) {
      throw new MfaConfigurationError();
    }
    const jwt = env.JWT_SECRET;
    if (jwt && /^(?:[a-fA-F0-9]{2}){32,64}$/.test(jwt)) {
      const jwtKey = Buffer.from(jwt, "hex");
      if (jwtKey.length === key.length && timingSafeEqual(jwtKey, key)) {
        throw new MfaConfigurationError();
      }
    }
    keys.set(id, key);
  }
  if (!keys.has(activeKeyId)) throw new MfaConfigurationError();
  return Object.freeze({
    activeKeyId,
    issuer,
    getKey(keyId: string): Buffer {
      const key = keys.get(keyId);
      if (!key) throw new MfaConfigurationError();
      return Buffer.from(key);
    },
  });
}

export function requireEnabledMfaConfig(env: NodeJS.ProcessEnv = process.env): MfaConfig {
  if (!isAdminMfaEnabled(env)) throw new MfaConfigurationError();
  return getMfaConfig(env);
}
