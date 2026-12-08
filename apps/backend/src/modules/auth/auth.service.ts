
import { getAuthConfig } from "../../config/auth.js";

import { AuthError } from "../../errors/auth.error.js";

import {
  createOpaqueToken,
  hashOpaqueToken,
} from "../../utils/crypto.js";

import { hashPassword } from "./password.service.js";

import {
  validateRegisterInput,
  validateVerifyEmailInput,
  validateResendVerificationInput,
} from "./auth.validator.js";

import {
  registrationEmailExists,
  createRegistration,
  verifyEmailByTokenHash,
  createResendVerification,
} from "./auth.repository.js";

import type {
  RegisterResponseDto,
  VerifyEmailResponseDto,
  ResendVerificationResponseDto,
} from "./auth.dto.js";

// ==================================================
// EMAIL VERIFICATION DATA
// ==================================================

export interface EmailVerificationData {
  email: string;
  token: string;
  expiresAt: Date;
}

// ==================================================
// REGISTRATION RESULT
// ==================================================

export interface RegistrationResult {
  response: RegisterResponseDto;
  verification: EmailVerificationData;
}

// ==================================================
// RESEND VERIFICATION RESULT
// ==================================================

export interface ResendVerificationResult {
  response: ResendVerificationResponseDto;
  verification: EmailVerificationData | null;
}

const RESEND_RESPONSE_MESSAGE =
  "Nếu tài khoản đủ điều kiện, email xác minh sẽ được gửi.";

// ==================================================
// REGISTER USER
// ==================================================

export async function registerUser(
  input: unknown
): Promise<RegistrationResult> {

  // 1. Validate input

  const data = validateRegisterInput(input);

  // 2. Check duplicate email

  const emailExists = await registrationEmailExists(
    data.email
  );

  if (emailExists) {
    throw new AuthError(
      "EMAIL_ALREADY_REGISTERED",
      409,
      "Email đã được đăng ký."
    );
  }

  // 3. Load authentication configuration

  const config = getAuthConfig();

  // 4. Hash password

  const passwordHash = await hashPassword(
    data.password
  );

  // 5. Generate opaque token

  const {
    token,
    tokenHash,
  } = createOpaqueToken();

  // 6. Calculate expiration

  const expiresAt = new Date(
    Date.now() +
      config.emailVerificationTtlMinutes * 60 * 1000
  );

  // 7. Create registration

  const registration = await createRegistration({
    email: data.email,
    passwordHash,
    fullName: data.fullName,
    tokenHash,
    tokenExpiresAt: expiresAt,
  });

  // 8. Handle concurrent duplicate registration

  if (!registration) {
    throw new AuthError(
      "EMAIL_ALREADY_REGISTERED",
      409,
      "Email đã được đăng ký."
    );
  }

  // 9. Return registration result

  return {
    response: registration,
    verification: {
      email: data.email,
      token,
      expiresAt,
    },
  };
}

// ==================================================
// VERIFY EMAIL
// ==================================================

export async function verifyEmail(
  input: unknown
): Promise<VerifyEmailResponseDto> {

  // 1. Validate input

  const data = validateVerifyEmailInput(input);

  // 2. Hash verification token

  const tokenHash = hashOpaqueToken(
    data.token
  );

  // 3. Verify token and activate user

  const verification = await verifyEmailByTokenHash(
    tokenHash
  );

  // 4. Handle invalid verification token

  if (!verification) {
    throw new AuthError(
      "INVALID_EMAIL_VERIFICATION_TOKEN",
      400,
      "Token xác minh không hợp lệ hoặc đã hết hạn."
    );
  }

  // 5. Return safe response

  return verification;
}

// ==================================================
// RESEND EMAIL VERIFICATION
// ==================================================

export async function resendVerification(
  input: unknown
): Promise<ResendVerificationResult> {

  // 1. Validate email input

  const data = validateResendVerificationInput(
    input
  );

  // 2. Load authentication configuration

  const config = getAuthConfig();

  // 3. Generate a new opaque token

  const {
    token,
    tokenHash,
  } = createOpaqueToken();

  // 4. Create replacement verification token

  const result = await createResendVerification({
    email: data.email,
    tokenHash,
    ttlMinutes: config.emailVerificationTtlMinutes,
  });

  // 5. Return generic response for ineligible accounts

  if (!result) {
    return {
      response: {
        message: RESEND_RESPONSE_MESSAGE,
      },
      verification: null,
    };
  }

  // 6. Return internal email delivery data

  return {
    response: {
      message: RESEND_RESPONSE_MESSAGE,
    },
    verification: {
      email: result.email,
      token,
      expiresAt: result.expiresAt,
    },
  };
}
