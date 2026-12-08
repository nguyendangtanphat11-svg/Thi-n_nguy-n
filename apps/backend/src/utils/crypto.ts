import { Buffer } from 'node:buffer';
import { createHash, randomBytes } from 'node:crypto';
import { AUTH_CONSTANTS } from '../modules/auth/auth.constants.js';
import type { OpaqueToken } from '../modules/auth/auth.types.js';

/** Accept a token exactly as issued, not a trimmed or normalized version. */
export function hashOpaqueToken(token: string): string {
  if (token.length !== 43 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('Invalid opaque token format.');
  }
  const bytes = Buffer.from(token, 'base64url');
  if (bytes.length !== AUTH_CONSTANTS.refreshTokenBytes || bytes.toString('base64url') !== token) {
    throw new Error('Invalid opaque token format.');
  }
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Suitable for refresh, email verification and password-reset tokens. */
export function createOpaqueToken(): OpaqueToken {
  const token = randomBytes(AUTH_CONSTANTS.refreshTokenBytes).toString('base64url');
  return { token, tokenHash: hashOpaqueToken(token) };
}
