import { z } from "zod";
import { loginSchema } from "../auth.validator.js";

// ADMIN MFA v1 is Web-only. The normal login schema remains unchanged.
export const mfaLoginChallengeSchema = loginSchema.extend({
  platform: z.literal("WEB"),
  rememberMe: z.literal(false).default(false),
  deviceName: loginSchema.shape.deviceName.refine(
    value => value === undefined || !/[\x00-\x1f\x7f]/u.test(value),
    "Tên thiết bị không hợp lệ.",
  ),
}).strict();

// Shared by the future atomic session issuance service (B04.9).
// Parsing a verification request is not authentication.
export const mfaLoginVerificationSchema = z.object({
  challengeToken: z.string().length(43).regex(/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/),
  code: z.string().regex(/^[0-9]{6}$/),
}).strict();

export type MfaLoginChallengeInput = z.infer<typeof mfaLoginChallengeSchema>;
export type MfaLoginVerificationInput = z.infer<typeof mfaLoginVerificationSchema>;

export function validateMfaLoginChallenge(raw: unknown): MfaLoginChallengeInput {
  return mfaLoginChallengeSchema.parse(raw);
}
export function validateMfaLoginVerification(raw: unknown): MfaLoginVerificationInput {
  return mfaLoginVerificationSchema.parse(raw);
}
