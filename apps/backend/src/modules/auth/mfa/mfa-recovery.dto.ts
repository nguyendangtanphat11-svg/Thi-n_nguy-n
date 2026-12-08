import type { MfaEnrollmentStartResult } from "./mfa-enrollment.service.js";

export interface MfaRecoveryChallengeResponseDto {
  readonly status: "RECOVERY_REQUIRED";
  readonly challengeToken: string;
  readonly expiresAt: string;
  readonly method: "RECOVERY_CODE";
}

export interface MfaRecoveryEnrollmentResponseDto extends MfaEnrollmentStartResult {
  readonly status: "ENROLLMENT_REQUIRED";
}
