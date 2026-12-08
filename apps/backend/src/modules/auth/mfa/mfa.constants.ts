export const MFA_CONSTANTS = Object.freeze({
  secretBytes: 20,
  nonceBytes: 12,
  tagBytes: 16,
  keyBytes: 32,
  totpDigits: 6,
  totpPeriodSeconds: 30,
  totpWindow: 1,
  challengeBytes: 32,
  recoveryCodeBytes: 16,
  recoveryCodeCount: 10,
  loginChallengeMs: 5 * 60_000,
  enrollmentChallengeMs: 10 * 60_000,
  bootstrapChallengeMs: 15 * 60_000,
  recoveryChallengeMs: 5 * 60_000,
  maxFailedAttempts: 5,
  failureWindowMs: 15 * 60_000,
  lockDurationMs: 15 * 60_000,
  adminSessionMs: 8 * 60 * 60_000,
  maxUnsignedBigInt: 18446744073709551615n,
} as const);

export const MFA_METHOD_STATUS = Object.freeze({
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  REVOKED: "REVOKED",
} as const);

export const MFA_CHALLENGE_KIND = Object.freeze({
  BOOTSTRAP: "BOOTSTRAP",
  ENROLL: "ENROLL",
  LOGIN: "LOGIN",
  RECOVERY: "RECOVERY",
} as const);
