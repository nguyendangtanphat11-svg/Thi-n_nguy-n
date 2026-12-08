// Proposed MFA-specific response. Not yet mounted as a public API.
// A challenge is NOT a logged-in session or a JWT.
export interface MfaLoginChallengeResponseDto {
  readonly status: "MFA_REQUIRED";
  readonly challengeToken: string;
  readonly expiresAt: string;
  readonly method: "EMAIL_OTP";
}

export interface MfaLoginVerificationRequestDto {
  readonly challengeToken: string;
  readonly code: string;
}
