import { Buffer } from "node:buffer";
import { createHmac, timingSafeEqual } from "node:crypto";
import { MFA_CONSTANTS as C } from "./mfa.constants.js";
import { MfaCryptoError } from "./mfa-crypto.service.js";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function encodeMfaSecretBase32(secret: Uint8Array): string {
  if (secret.byteLength !== C.secretBytes) throw new MfaCryptoError();
  let value = 0;
  let bits = 0;
  let output = "";
  for (const byte of secret) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      output += BASE32_ALPHABET.charAt((value >>> bits) & 31);
    }
    value &= (1 << bits) - 1;
  }
  if (bits > 0) output += BASE32_ALPHABET.charAt((value << (5 - bits)) & 31);
  return output;
}

// Server-clock input only. Never accept time or step from an HTTP client.
export function getMfaTotpStep(nowMs = Date.now()): bigint {
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new MfaCryptoError();
  return BigInt(Math.floor(nowMs / (C.totpPeriodSeconds * 1000)));
}

/** RFC 4226 dynamic truncation, RFC 6238 TOTP (SHA-1 for authenticator compatibility). */
export function calculateMfaTotp(secret: Uint8Array, step: bigint): string {
  if (secret.byteLength !== C.secretBytes || typeof step !== "bigint" ||
      step < 0n || step > C.maxUnsignedBigInt) throw new MfaCryptoError();
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(step);
  const mac = createHmac("sha1", secret).update(counter).digest();
  try {
    const offset = mac.readUInt8(mac.length - 1) & 15;
    const value = (mac.readUInt32BE(offset) & 0x7fffffff) % (10 ** C.totpDigits);
    return value.toString().padStart(C.totpDigits, "0");
  } finally { mac.fill(0); }
}

/**
 * Return an accepted time step, not an authorization decision.
 * Repository MUST lock method row, recheck generation/status/attempt limits,
 * and atomically persist the step using last_used_step < acceptedStep (or NULL).
 */
export function matchMfaTotp(
  secret: Uint8Array, code: unknown, lastUsedStep: bigint | null, nowMs = Date.now(),
): bigint | null {
  if (secret.byteLength !== C.secretBytes) throw new MfaCryptoError();
  if (lastUsedStep !== null && (typeof lastUsedStep !== "bigint" ||
      lastUsedStep < 0n || lastUsedStep > C.maxUnsignedBigInt)) throw new MfaCryptoError();
  if (typeof code !== "string" || !/^[0-9]{6}$/.test(code)) return null;
  const current = getMfaTotpStep(nowMs);
  const submitted = Buffer.from(code, "ascii");
  let accepted: bigint | null = null;
  try {
    for (let offset = -C.totpWindow; offset <= C.totpWindow; offset += 1) {
      const step = current + BigInt(offset);
      if (step < 0n || step > C.maxUnsignedBigInt) continue;
      const expected = Buffer.from(calculateMfaTotp(secret, step), "ascii");
      const matches = timingSafeEqual(expected, submitted);
      expected.fill(0);
      if (matches && (lastUsedStep === null || step > lastUsedStep)) accepted = step;
    }
    return accepted;
  } finally { submitted.fill(0); }
}

// Contains the plaintext secret. Only return once to an authorized enrollment flow
// over HTTPS with Cache-Control: no-store. Never send to a third-party QR service.
export function createMfaEnrollmentUri(secret: Uint8Array, issuer: string, account: string): string {
  if (!issuer || issuer.length > 64 || !account || account.length > 255 ||
      issuer.trim() !== issuer || account.trim() !== account ||
      /[:\x00-\x1f\x7f]/u.test(issuer) || /[:\x00-\x1f\x7f]/u.test(account)) {
    throw new MfaCryptoError();
  }
  const query = new URLSearchParams({
    secret: encodeMfaSecretBase32(secret), issuer,
    algorithm: "SHA1", digits: String(C.totpDigits), period: String(C.totpPeriodSeconds),
  });
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?${query.toString()}`;
}
