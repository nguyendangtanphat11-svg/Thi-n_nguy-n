import { z } from "zod";
import { loginSchema } from "../auth.validator.js";

export const mfaRecoveryStartSchema = z.object({
  email: loginSchema.shape.email,
  password: loginSchema.shape.password,
}).strict();

export const mfaRecoveryConfirmSchema = z.object({
  challengeToken: z.string().length(43).regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/),
  // 16 random bytes, canonical unpadded base64url (case-sensitive).
  recoveryCode: z.string().length(22).regex(/^[A-Za-z0-9_-]{21}[AQgw]$/),
}).strict();

export type MfaRecoveryStartInput = z.infer<typeof mfaRecoveryStartSchema>;
export type MfaRecoveryConfirmInput = z.infer<typeof mfaRecoveryConfirmSchema>;

export function validateMfaRecoveryStart(raw: unknown): MfaRecoveryStartInput {
  return mfaRecoveryStartSchema.parse(raw);
}

export function validateMfaRecoveryConfirm(raw: unknown): MfaRecoveryConfirmInput {
  return mfaRecoveryConfirmSchema.parse(raw);
}
