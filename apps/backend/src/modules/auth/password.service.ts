import { argon2id, hash, verify } from 'argon2';
import { AuthError } from '../../errors/auth.error.js';
import { AUTH_CONSTANTS } from './auth.constants.js';

export function validatePasswordLength(password: string): void {
  const length = Array.from(password).length;

  if (
    length < AUTH_CONSTANTS.passwordMinLength ||
    length > AUTH_CONSTANTS.passwordMaxLength
  ) {
    throw new AuthError(
      'INVALID_PASSWORD_LENGTH',
      400,
      'Mật khẩu phải có từ 15 đến 128 ký tự.'
    );
  }
}

export async function hashPassword(
  password: string
): Promise<string> {
  validatePasswordLength(password);

  return hash(password, {
    type: argon2id,
    memoryCost: AUTH_CONSTANTS.argon2MemoryCost,
    timeCost: AUTH_CONSTANTS.argon2TimeCost,
    parallelism: AUTH_CONSTANTS.argon2Parallelism,
  });
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  if (
    Array.from(password).length >
    AUTH_CONSTANTS.passwordMaxLength
  ) {
    return false;
  }

  if (!passwordHash.startsWith('$argon2id$')) {
    return false;
  }

  return verify(passwordHash, password);
}