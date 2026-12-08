
// ==================================================
// COMMUNITY CONNECT V1.2
// AUTHENTICATION DTO
// TASK 7.8.2
// ==================================================

// Authentication contracts are shared between
// Backend, Web and future Mobile applications.

// ==================================================
// REGISTRATION
// ==================================================

export type {
  RegisterRequestDto,
  RegisterUserDto,
  RegisterResponseDto,
} from "@community-connect/api-contracts";

// ==================================================
// EMAIL VERIFICATION
// ==================================================

export type {
  VerifyEmailRequestDto,
  VerifyEmailResponseDto,
  ResendVerificationRequestDto,
  ResendVerificationResponseDto,
} from "@community-connect/api-contracts";

// ==================================================
// LOGIN
// ==================================================

export type {
  LoginPlatform,
  LoginRequestDto,
  LoginUserDto,
  LoginSessionDto,
  LoginResponseDto,
  WebLoginRequestDto,
  WebLoginResponseDto,
} from "@community-connect/api-contracts";

// ==================================================
// SESSION AUTHENTICATION
// ==================================================

export type {
  RefreshRequestDto,
  RefreshResponseDto,
  LogoutRequestDto,
  LogoutResponseDto,
  MeResponseDto,
} from "@community-connect/api-contracts";

// ==================================================
// PASSWORD RECOVERY
// ==================================================

export type {
  PasswordResetRequestDto,
  PasswordResetResponseDto,
  PasswordResetConfirmRequestDto,
  PasswordResetConfirmResponseDto,
} from "@community-connect/api-contracts";
