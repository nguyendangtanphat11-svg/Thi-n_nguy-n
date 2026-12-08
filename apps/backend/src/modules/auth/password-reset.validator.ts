import { z } from "zod";
import { registerSchema } from "./auth.validator.js";
import type { PasswordResetRequestDto, PasswordResetConfirmRequestDto } from "./auth.dto.js";

export const passwordResetRequestSchema = z.object({
  email: registerSchema.shape.email,
}).strict();

export const passwordResetConfirmSchema = z.object({
  token: z.string().length(43).regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/, "Token không hợp lệ"),
  newPassword: registerSchema.shape.password,
}).strict();

export function validatePasswordResetRequest(input: unknown): PasswordResetRequestDto {
  return passwordResetRequestSchema.parse(input);
}

export function validatePasswordResetConfirm(input: unknown): PasswordResetConfirmRequestDto {
  return passwordResetConfirmSchema.parse(input);
}

export const passwordResetOtpSchema = z.object({
  email: registerSchema.shape.email,
  challenge: passwordResetConfirmSchema.shape.token,
  code: z.string().regex(/^[0-9]{6}$/, "Mã xác nhận phải có 6 chữ số"),
}).strict();
export function validatePasswordResetOtp(input: unknown) {
  return passwordResetOtpSchema.parse(input);
}
