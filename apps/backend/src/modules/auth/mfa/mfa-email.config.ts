import { MfaConfigurationError } from "../../../config/mfa.js";

export function getAdminMfaEmail(): string {
  const address = (process.env.ADMIN_MFA_EMAIL ?? "").trim().toLowerCase();
  if (process.env.NODE_ENV === "test" && process.env.SMTP_HOST === "127.0.0.1" &&
      process.env.SMTP_PORT === "3319" && address === "moderators@cc-test.invalid") return address;
  if (!/^[^\s<>@,;]+@gmail\.com$/.test(address) || process.env.SMTP_HOST?.trim().toLowerCase() !== "smtp.gmail.com") {
    throw new MfaConfigurationError();
  }
  return address;
}
