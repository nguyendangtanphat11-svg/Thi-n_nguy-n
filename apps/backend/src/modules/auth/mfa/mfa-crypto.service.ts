import { Buffer } from "node:buffer";
import {
  createCipheriv, createDecipheriv, createHash, createHmac,
  hkdfSync, randomBytes, timingSafeEqual,
} from "node:crypto";
import type { MfaConfig } from "../../../config/mfa.js";
import { isMfaKeyId } from "../../../config/mfa.js";
import { MFA_CONSTANTS as C } from "./mfa.constants.js";
import type {
  EncryptedMfaSecret, MfaCredentialIdentity, MfaOpaqueToken,
  MfaRecoveryCode, MfaSecretIdentity,
} from "./mfa.types.js";

export class MfaCryptoError extends Error {
  constructor() {
    super("Invalid MFA cryptographic material.");
    this.name = "MfaCryptoError";
  }
}

function validId(value: bigint): boolean {
  return typeof value === "bigint" && value >= 1n && value <= C.maxUnsignedBigInt;
}

function assertIdentity(identity: MfaSecretIdentity): void {
  if (!validId(identity.userId) || !validId(identity.generation)) throw new MfaCryptoError();
}

function deriveKey(config: MfaConfig, keyId: string, purpose: "secret" | "credential"): Buffer {
  if (!isMfaKeyId(keyId)) throw new MfaCryptoError();
  const master = config.getKey(keyId);
  try {
    if (master.length !== C.keyBytes) throw new MfaCryptoError();
    return Buffer.from(hkdfSync("sha256", master, "community-connect/mfa/v1",
      `community-connect/mfa/${purpose}/v1`, C.keyBytes));
  } finally { master.fill(0); }
}

function associatedData(identity: MfaSecretIdentity, keyId: string): Buffer {
  assertIdentity(identity);
  if (!isMfaKeyId(keyId)) throw new MfaCryptoError();
  return Buffer.from(JSON.stringify([
    "community-connect/mfa/totp/v1", identity.userId.toString(),
    identity.generation.toString(), keyId,
  ]), "utf8");
}

export function generateMfaSecret(): Buffer {
  return randomBytes(C.secretBytes);
}

export function encryptMfaSecret(
  config: MfaConfig, identity: MfaSecretIdentity, secret: Uint8Array,
): EncryptedMfaSecret {
  if (secret.byteLength !== C.secretBytes) throw new MfaCryptoError();
  const keyId = config.activeKeyId;
  const aad = associatedData(identity, keyId);
  const key = deriveKey(config, keyId, "secret");
  try {
    const nonce = randomBytes(C.nonceBytes);
    const cipher = createCipheriv("aes-256-gcm", key, nonce, { authTagLength: C.tagBytes });
    cipher.setAAD(aad);
    const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
    return {
      secret_ciphertext: ciphertext, secret_nonce: nonce,
      secret_tag: cipher.getAuthTag(), key_id: keyId,
    };
  } finally { key.fill(0); }
}

export function decryptMfaSecret(
  config: MfaConfig, identity: MfaSecretIdentity, encrypted: EncryptedMfaSecret,
): Buffer {
  if (encrypted.secret_ciphertext.byteLength !== C.secretBytes ||
      encrypted.secret_nonce.byteLength !== C.nonceBytes ||
      encrypted.secret_tag.byteLength !== C.tagBytes) throw new MfaCryptoError();
  const aad = associatedData(identity, encrypted.key_id);
  const key = deriveKey(config, encrypted.key_id, "secret");
  let partial: Buffer | undefined;
  let final: Buffer | undefined;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, encrypted.secret_nonce,
      { authTagLength: C.tagBytes });
    decipher.setAAD(aad);
    decipher.setAuthTag(encrypted.secret_tag);
    partial = decipher.update(encrypted.secret_ciphertext);
    final = decipher.final(); // never return unauthenticated bytes
    const secret = Buffer.concat([partial, final]);
    if (secret.length !== C.secretBytes) {
      secret.fill(0);
      throw new MfaCryptoError();
    }
    return secret;
  } catch {
    throw new MfaCryptoError();
  } finally {
    partial?.fill(0);
    final?.fill(0);
    key.fill(0);
  }
}

function canonicalToken(value: unknown, bytes: number): string | null {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value) ||
      value.length !== Math.ceil(bytes * 8 / 6)) return null;
  const decoded = Buffer.from(value, "base64url");
  try {
    return decoded.length === bytes && decoded.toString("base64url") === value ? value : null;
  } finally { decoded.fill(0); }
}

function hashToken(value: unknown, bytes: number, domain: string): Buffer | null {
  const token = canonicalToken(value, bytes);
  if (token === null) return null;
  return createHash("sha256").update(domain).update("\0").update(token, "ascii").digest();
}

export function hashMfaChallengeToken(token: unknown): Buffer | null {
  return hashToken(token, C.challengeBytes, "community-connect/mfa/challenge/v1");
}

export function createMfaChallengeToken(): MfaOpaqueToken {
  const token = randomBytes(C.challengeBytes).toString("base64url");
  const tokenHash = hashMfaChallengeToken(token);
  if (!tokenHash) throw new MfaCryptoError();
  return { token, tokenHash };
}

export function hashMfaRecoveryCode(code: unknown, methodId: bigint, generation: bigint): Buffer | null {
  if (!validId(methodId) || !validId(generation)) throw new MfaCryptoError();
  return hashToken(code, C.recoveryCodeBytes,
    `community-connect/mfa/recovery/v1/${methodId}/${generation}`);
}

export function createMfaRecoveryCodes(methodId: bigint, generation: bigint): MfaRecoveryCode[] {
  if (!validId(methodId) || !validId(generation)) throw new MfaCryptoError();
  const codes: MfaRecoveryCode[] = [];
  const seen = new Set<string>();
  while (codes.length < C.recoveryCodeCount) {
    const code = randomBytes(C.recoveryCodeBytes).toString("base64url");
    if (seen.has(code)) continue;
    const codeHash = hashMfaRecoveryCode(code, methodId, generation);
    if (!codeHash) throw new MfaCryptoError();
    seen.add(code);
    codes.push({ code, codeHash });
  }
  return codes;
}

export function createMfaCredentialBinding(
  config: MfaConfig, identity: MfaCredentialIdentity, keyId = config.activeKeyId,
): Buffer {
  assertIdentity(identity);
  if (!validId(identity.methodId) ||
      !["ENROLL", "LOGIN", "RECOVERY"].includes(identity.kind) ||
      typeof identity.email !== "string" || !identity.email ||
      typeof identity.passwordHash !== "string" || !identity.passwordHash.startsWith("$argon2id$")) {
    throw new MfaCryptoError();
  }
  const key = deriveKey(config, keyId, "credential");
  try {
    return createHmac("sha256", key).update(JSON.stringify([
      "community-connect/mfa/credential/v1", keyId,
      identity.kind, identity.userId.toString(), identity.methodId.toString(),
      identity.generation.toString(), identity.email, identity.passwordHash,
    ]), "utf8").digest();
  } finally { key.fill(0); }
}

export function verifyMfaCredentialBinding(
  config: MfaConfig, identity: MfaCredentialIdentity, keyId: string, expected: Uint8Array,
): boolean {
  if (expected.byteLength !== 32) return false;
  const actual = createMfaCredentialBinding(config, identity, keyId);
  try { return timingSafeEqual(actual, expected); }
  finally { actual.fill(0); }
}
