import nodemailer from "nodemailer";

export class EmailConfigurationError extends Error {
  constructor(message = "Email service unavailable.") {
    super(message);
    this.name = "EmailConfigurationError";
  }
}

export interface VerificationEmailData {
  email: string;
  token: string;
  expiresAt: Date;
}
export type EmailVerificationData = VerificationEmailData;
export type PasswordResetEmailData = VerificationEmailData;

type Mailer = (data: VerificationEmailData) => Promise<void>;

function bool(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined) return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new EmailConfigurationError(`Invalid ${name}.`);
}

function emailAddress(value: string): boolean {
  return /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(value);
}

function createSmtp() {
  const host = (process.env.SMTP_HOST ?? "").trim().toLowerCase();
  const rawPort = (process.env.SMTP_PORT ?? "").trim();
  const port = Number(rawPort);
  const from = (process.env.SMTP_FROM ?? "").trim();
  const user = (process.env.SMTP_USER ?? "").trim();
  // SMTP_PASSWORD is canonical; SMTP_PASS is supported for existing local configs.
  const rawPass = process.env.SMTP_PASSWORD ?? process.env.SMTP_PASS ?? "";
  const gmail = host === "smtp.gmail.com";
  const local = ["127.0.0.1", "localhost", "::1"].includes(host);
  const secure = bool("SMTP_SECURE", port === 465);
  const requireTLS = bool("SMTP_REQUIRE_TLS", gmail && port === 587);
  const pass = gmail ? rawPass.replace(/\s+/g, "") : rawPass;
  const fromAddress = (from.match(/^[^<>\r\n]*<([^<>]+)>$/)?.[1] ?? from).trim();

  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1 || port > 65535 ||
      /[\r\n]/.test(from) || !emailAddress(fromAddress)) {
    throw new EmailConfigurationError("Invalid SMTP configuration.");
  }
  if (gmail) {
    if (!emailAddress(user) || !/^[A-Za-z0-9]{16}$/.test(pass) ||
        fromAddress.toLowerCase() !== user.toLowerCase() ||
        !((port === 587 && !secure && requireTLS) || (port === 465 && secure))) {
      throw new EmailConfigurationError("Invalid Gmail SMTP configuration.");
    }
  } else if (!local || !["development", "test"].includes(process.env.NODE_ENV ?? "") ||
             (port !== 1025 && !(process.env.NODE_ENV === "test" && host === "127.0.0.1" && port === 3319)) || secure || requireTLS || user || pass) {
    throw new EmailConfigurationError("Unsupported SMTP configuration.");
  }

  const transporter = nodemailer.createTransport({
    host, port, secure, requireTLS: secure ? false : requireTLS,
    ...(gmail ? { auth: { user, pass }, tls: { minVersion: "TLSv1.2" as const, rejectUnauthorized: true } } : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
  });
  return { transporter, from };
}


function createGmailApiTransport() {
  const clientId = (process.env.GMAIL_CLIENT_ID ?? "").trim();
  const clientSecret = (process.env.GMAIL_CLIENT_SECRET ?? "").trim();
  const refreshToken = (process.env.GMAIL_REFRESH_TOKEN ?? "").trim();
  const sender = (process.env.GMAIL_SENDER_EMAIL ?? "").trim();
  const senderName = (process.env.GMAIL_SENDER_NAME ?? "Community Connect").trim();

  if (!clientId || !clientSecret || !refreshToken ||
      !emailAddress(sender) || /[\r\n]/.test(senderName)) {
    throw new EmailConfigurationError("Invalid Gmail API configuration.");
  }

  async function getAccessToken(): Promise<string> {
    const response = await fetch(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token"
        }),
        signal: AbortSignal.timeout(15000),
        redirect: "error"
      }
    );

    if (!response.ok) {
      console.error("[GMAIL_API] OAuth HTTP", response.status);
      throw new EmailConfigurationError("Gmail OAuth failed.");
    }

    const data = await response.json() as {
      access_token?: string;
      scope?: string;
    };

    if (typeof data.access_token !== "string" || !data.access_token) {
      throw new EmailConfigurationError("Missing Gmail access token.");
    }

    if (data.scope && !data.scope.split(/\s+/).includes(
      "https://www.googleapis.com/auth/gmail.send"
    )) {
      throw new EmailConfigurationError("Missing Gmail send scope.");
    }

    return data.access_token;
  }

  const composer = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    newline: "windows"
  });

  const transporter = {
    async sendMail(input: {
      from: string;
      to: string;
      subject: string;
      text: string;
    }) {
      if (!emailAddress(input.to)) {
        throw new EmailConfigurationError("Invalid recipient.");
      }

      const message = await composer.sendMail({
        from: {
          name: senderName,
          address: sender
        },
        to: { address: input.to, name: "" },
        subject: input.subject,
        text: input.text,
        disableFileAccess: true,
        disableUrlAccess: true
      });

      if (!Buffer.isBuffer(message.message)) {
        throw new Error("Invalid MIME message.");
      }

      const accessToken = await getAccessToken();

      const response = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            raw: message.message.toString("base64url")
          }),
          signal: AbortSignal.timeout(20000),
          redirect: "error"
        }
      );

      if (!response.ok) {
        console.error("[GMAIL_API] Send HTTP", response.status);
        throw new EmailConfigurationError("Gmail API delivery failed.");
      }

      return {
        accepted: [input.to],
        rejected: [] as string[]
      };
    },

    async verify() {
      await getAccessToken();
      return true;
    },

    close() {
      composer.close();
    }
  };

  return { transporter, from: sender };
}

function createEmailTransport() {
  const provider = (process.env.EMAIL_PROVIDER ?? "SMTP")
    .trim().toUpperCase();

  if (provider === "GMAIL_API") {
    return createGmailApiTransport();
  }

  if (provider !== "SMTP") {
    throw new EmailConfigurationError("Unsupported email provider.");
  }

  return createSmtp();
}

function makeMailer(kind: "VERIFY" | "RESET"): Mailer {
  const { transporter, from } = createEmailTransport();
  return async ({ email, token, expiresAt }) => {
    if (!emailAddress(email) || typeof token !== "string" || !token ||
        /[\r\n]/.test(token) || !(expiresAt instanceof Date) ||
        !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
      throw new Error("Invalid email delivery data.");
    }
    const verification = kind === "VERIFY";
    const subject = verification ? "Xác minh tài khoản Community Connect" : "Đặt lại mật khẩu Community Connect";
    const text = [
      "Xin chào,",
      verification ? "Cảm ơn bạn đã đăng ký Community Connect." : "Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu.",
      verification ? "Sao chép mã xác minh bên dưới và nhập vào trang xác minh email." : "Nhập mã 6 chữ số bên dưới vào màn hình Quên mật khẩu.",
      "", token, "",
      `Hết hạn: ${expiresAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} (giờ Việt Nam).`,
      "Không chia sẻ mã này với người khác. Nếu bạn không yêu cầu, hãy bỏ qua email.",
      "Community Connect",
    ].join("\n");
    const result = await transporter.sendMail({ from, to: email, subject, text });
    if (!Array.isArray(result.accepted) || result.accepted.length !== 1 || result.rejected.length !== 0) {
      throw new Error("SMTP recipient not accepted.");
    }
  };
}

// Sync factory remains compatible with both awaited and direct callers.
export function createVerificationMailer(): Mailer {
  return makeMailer("VERIFY");
}

// Existing password reset service calls the factory synchronously.
export function createPasswordResetMailer(): Mailer {
  return makeMailer("RESET");
}

// Verifies connection, TLS and authentication only. No message or DB write.
export async function verifyEmailTransport(): Promise<void> {
  const { transporter } = createEmailTransport();
  try { await transporter.verify(); }
  finally { transporter.close(); }
}

/** Server-only owner approval message, distinct from password reset. */
export async function sendAdminLoginCode(recipient: string, accountEmail: string, code: string, expiresAt: Date): Promise<void> {
  if (!emailAddress(recipient) || !emailAddress(accountEmail) || !/^[0-9]{6}$/.test(code) ||
      !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) throw new EmailConfigurationError();
  const { transporter, from } = createEmailTransport();
  try {
    const result = await transporter.sendMail({ from, to: recipient, subject: "Community Connect — Xác nhận đăng nhập ADMIN",
      text: ["Yêu cầu đăng nhập quản trị", `Tài khoản: ${accountEmail}`, "Mã xác nhận:", code,
        `Hết hạn: ${expiresAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`,
        "Chỉ xác nhận yêu cầu do bạn cho phép. Không gửi mã cho người lạ. Nếu không yêu cầu, hãy bỏ qua email."].join("\n") });
    if (result.accepted.length !== 1 || result.rejected.length !== 0) throw new EmailConfigurationError();
  } finally { transporter.close(); }
}
