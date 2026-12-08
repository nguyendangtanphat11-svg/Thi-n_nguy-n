export const AUTH_CONSTANTS = Object.freeze({
  passwordMinLength: 15,
  passwordMaxLength: 128,
  argon2MemoryCost: 19456, // KiB
  argon2TimeCost: 2,
  argon2Parallelism: 1,
  refreshTokenBytes: 32,
  jwtAlgorithm: 'HS256' as const,
  maxUnsignedBigInt: 18446744073709551615n,
});
