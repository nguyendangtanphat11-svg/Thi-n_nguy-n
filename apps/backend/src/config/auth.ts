import { Buffer } from 'node:buffer';

export interface AuthConfig {
  jwtKey: Buffer;
  issuer: string;
  audience: string;
  accessTtlSeconds: number;
  refreshTtlDays: number;
  rememberTtlDays: number;
  emailVerificationTtlMinutes: number;
  passwordResetTtlMinutes: number;
  cookieSecure: boolean;
  cookieSameSite: 'lax' | 'strict';
}

function integer(env: NodeJS.ProcessEnv, name: string, fallback: number, max: number): number {
  const raw = env[name] ?? String(fallback);
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new Error(`Invalid authentication configuration: ${name}`);
  }
  return value;
}

/** Call after the existing environment loader. No implicit secret or logging. */
export function getAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const secret = env.JWT_SECRET ?? '';
  if (!/^(?:[0-9a-fA-F]{2}){32,64}$/.test(secret)) {
    throw new Error('JWT_SECRET must be a random hexadecimal key (32–64 bytes).');
  }
  const issuer = env.JWT_ISSUER ?? 'community-connect';
  const audience = env.JWT_AUDIENCE ?? 'community-connect-api';
  if (!issuer.trim() || !audience.trim()) throw new Error('Invalid JWT issuer or audience.');

  const secure = env.COOKIE_SECURE ?? (env.NODE_ENV === 'production' ? 'true' : 'false');
  const sameSite = env.COOKIE_SAME_SITE ?? 'lax';
  if (secure !== 'true' && secure !== 'false') throw new Error('Invalid COOKIE_SECURE.');
  if (sameSite !== 'lax' && sameSite !== 'strict') throw new Error('Invalid COOKIE_SAME_SITE.');
  if (env.NODE_ENV === 'production' && secure !== 'true') {
    throw new Error('Production requires secure cookies.');
  }
  const refreshTtlDays = integer(env, 'REFRESH_TOKEN_TTL_DAYS', 7, 30);
  const rememberTtlDays = integer(env, 'REFRESH_TOKEN_REMEMBER_TTL_DAYS', 30, 30);
  if (rememberTtlDays < refreshTtlDays) throw new Error('Invalid refresh session lifetimes.');

  return {
    jwtKey: Buffer.from(secret, 'hex'),
    issuer, audience,
    accessTtlSeconds: integer(env, 'JWT_ACCESS_TTL_SECONDS', 900, 900),
    refreshTtlDays, rememberTtlDays,
    emailVerificationTtlMinutes: integer(env, 'EMAIL_VERIFICATION_TTL_MINUTES', 30, 30),
    passwordResetTtlMinutes: integer(env, 'PASSWORD_RESET_TTL_MINUTES', 15, 15),
    cookieSecure: secure === 'true',
    cookieSameSite: sameSite,
  };
}
