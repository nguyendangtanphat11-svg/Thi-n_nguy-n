
import { z } from "zod";

import {
  validatePasswordLength,
} from "./password.service.js";

import {
  AUTH_CONSTANTS,
} from "./auth.constants.js";

import type {
  RegisterRequestDto,
  VerifyEmailRequestDto,
  ResendVerificationRequestDto,
  LoginRequestDto,
} from "./auth.dto.js";

// ==================================================
// REGISTRATION VALIDATION
// ==================================================

export const registerSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "Email không được để trống")
      .max(255, "Email quá dài")
      .email("Email không hợp lệ"),

    password: z
      .string()
      .min(1, "Mật khẩu không được để trống")
      .superRefine((password, ctx) => {
        try {
          validatePasswordLength(password);
        } catch {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Độ dài mật khẩu không hợp lệ",
          });
        }
      }),

    fullName: z
      .string()
      .trim()
      .min(2, "Họ tên phải có ít nhất 2 ký tự")
      .max(150, "Họ tên không được vượt quá 150 ký tự"),
  })
  .strict();

export function validateRegisterInput(
  input: unknown,
): RegisterRequestDto {
  return registerSchema.parse(input);
}

// ==================================================
// EMAIL VERIFICATION VALIDATION
// ==================================================

export const verifyEmailSchema = z
  .object({
    token: z
      .string()
      .length(
        43,
        "Token xác minh không hợp lệ",
      )
      .regex(
        /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/,
        "Định dạng token xác minh không hợp lệ",
      ),
  })
  .strict();

export function validateVerifyEmailInput(
  input: unknown,
): VerifyEmailRequestDto {
  return verifyEmailSchema.parse(input);
}

// ==================================================
// RESEND VERIFICATION VALIDATION
// ==================================================

export const resendVerificationSchema = z
  .object({
    email: registerSchema.shape.email,
  })
  .strict();

export function validateResendVerificationInput(
  input: unknown,
): ResendVerificationRequestDto {
  return resendVerificationSchema.parse(input);
}

// ==================================================
// LOGIN VALIDATION
// ==================================================

export const loginSchema = z
  .object({
    email: registerSchema.shape.email,

    password: z
      .string()
      .min(1, "Mật khẩu không được để trống")
      .superRefine((password, ctx) => {
        const length = Array.from(password).length;

        if (
          length > AUTH_CONSTANTS.passwordMaxLength
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Mật khẩu quá dài",
          });
        }
      }),

    platform: z.enum([
      "WEB",
      "ANDROID",
      "IOS",
    ]),

    deviceName: z
      .string()
      .trim()
      .min(1, "Tên thiết bị không được để trống")
      .max(150, "Tên thiết bị quá dài")
      .optional(),

    rememberMe: z
      .boolean()
      .default(false),
  })
  .strict();

// ==================================================
// VALIDATE LOGIN INPUT
// ==================================================

export function validateLoginInput(
  input: unknown,
): LoginRequestDto {
  return loginSchema.parse(input);
}
