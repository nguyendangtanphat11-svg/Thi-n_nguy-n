// ==================================================
// AUTH ERROR CODE
// ==================================================

export type AuthErrorCode =
  | "INVALID_ACCESS_TOKEN"
  | "INVALID_PASSWORD_LENGTH"
  | "EMAIL_ALREADY_REGISTERED"
  | "INVALID_EMAIL_VERIFICATION_TOKEN"
  | "INVALID_PASSWORD_RESET_TOKEN"
  | "INVALID_CREDENTIALS"
  | "MFA_REQUIRED"
  | "INVALID_REFRESH_TOKEN"
  | "FORBIDDEN"
  | "CURRENT_SESSION_LOGOUT_REQUIRED";

// ==================================================
// AUTH ERROR STATUS CODE
// ==================================================

export type AuthErrorStatusCode =
  | 400
  | 401
  | 403
  | 409;

// ==================================================
// AUTH ERROR CLASS
// ==================================================

export class AuthError extends Error {

  constructor(

    public readonly code:
      AuthErrorCode,

    public readonly statusCode:
      AuthErrorStatusCode,

    message: string,

  ) {

    super(message);

    this.name = "AuthError";
  }
}
