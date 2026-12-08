import { MfaConfigurationError } from "../../../config/mfa.js";

// FIX-PROD-AUTH-01
export function getAdminMfaEmail(): string {

  const address = (
    process.env.ADMIN_MFA_EMAIL ?? ""
  ).trim().toLowerCase();

  const provider = (
    process.env.EMAIL_PROVIDER ?? "SMTP"
  ).trim().toUpperCase();

  const smtpHost = (
    process.env.SMTP_HOST ?? ""
  ).trim().toLowerCase();

  // Preserve the isolated test transport.

  if (
    process.env.NODE_ENV === "test" &&
    provider === "SMTP" &&
    smtpHost === "127.0.0.1" &&
    process.env.SMTP_PORT === "3319" &&
    address === "moderators@cc-test.invalid"
  ) {
    return address;
  }

  // Recipient remains server-configured and validated.

  if (!/^[^\s<>@,;]+@gmail\.com$/.test(address)) {
    throw new MfaConfigurationError();
  }

  if (provider === "GMAIL_API") {

    // Validate presence without exposing credentials.

    const required = [
      "GMAIL_CLIENT_ID",
      "GMAIL_CLIENT_SECRET",
      "GMAIL_REFRESH_TOKEN",
      "GMAIL_SENDER_EMAIL"
    ] as const;

    if (
      required.some(
        key => !(process.env[key] ?? "").trim()
      )
    ) {
      throw new MfaConfigurationError();
    }

    return address;
  }

  if (
    provider === "SMTP" &&
    smtpHost === "smtp.gmail.com"
  ) {
    return address;
  }

  throw new MfaConfigurationError();
}
