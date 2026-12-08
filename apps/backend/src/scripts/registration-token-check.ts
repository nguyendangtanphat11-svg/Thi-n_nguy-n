
import assert from "node:assert/strict";

import {
  setTimeout as delay,
} from "node:timers/promises";

import {
  getPrismaClient,
  disconnectPrisma,
} from "../config/prisma.js";

import {
  registerUser,
} from "../modules/auth/auth.service.js";

import {
  createVerificationMailer,
} from "../integrations/email/email.service.js";

import {
  hashOpaqueToken,
} from "../utils/crypto.js";

import {
  assertAuthTestEnvironment,
} from "./auth-test.config.js";

import {
  createAuthTestIdentity,
  assertSecretNotExposed,
} from "./auth-test.helpers.js";

import {
  runSecuritySuite,
} from "./auth-security-test.helpers.js";

// ==================================================
// TEST CONFIGURATION
// ==================================================

const MAILPIT_URL =
  "http://127.0.0.1:8025";

const HTTP_TIMEOUT_MS =
  5_000;

const MAIL_WAIT_TIMEOUT_MS =
  30_000;

const POLL_INTERVAL_MS =
  500;

// ==================================================
// MAILPIT RESPONSE TYPES
// ==================================================

interface MailpitSearchResponse {

  messages?: {

    ID: string;

  }[] | null;
}

interface MailpitMessage {

  To: {

    Address: string;

  }[];

  Text: string;
}

// ==================================================
// VALIDATE LOCAL SMTP CONFIGURATION
// ==================================================

function assertLocalMailpit(): void {

  const host =
    process.env.SMTP_HOST?.trim();

  const port =
    Number(process.env.SMTP_PORT);

  const from =
    process.env.SMTP_FROM?.trim();

  assert.ok(

    host === "localhost" ||

    host === "127.0.0.1",

    "Mail tests require local SMTP.",
  );

  assert.equal(

    port,

    1025,

    "Mail tests require Mailpit SMTP port 1025.",
  );

  assert.ok(

    from,

    "SMTP_FROM is required.",
  );
}

// ==================================================
// READ MAILPIT JSON RESPONSE
// ==================================================

async function readMailpitJson<T>(

  path: string,

): Promise<T> {

  const response =
    await fetch(

      `${MAILPIT_URL}${path}`,

      {

        method: "GET",

        redirect: "error",

        signal:
          AbortSignal.timeout(
            HTTP_TIMEOUT_MS,
          ),
      },
    );

  assert.ok(

    response.ok,

    `Mailpit HTTP status: ${response.status}`,
  );

  return (await response.json()) as T;
}

// ==================================================
// CHECK MAILPIT API
// ==================================================

async function checkMailpitApi():
  Promise<void> {

  await readMailpitJson<unknown>(

    "/api/v1/messages?limit=1",

  );
}

// ==================================================
// FIND VERIFICATION EMAIL
// ==================================================

async function findVerificationEmail(

  email: string,

): Promise<MailpitMessage> {

  const deadline =
    Date.now() + MAIL_WAIT_TIMEOUT_MS;

  const query =
    encodeURIComponent(
      `to:${email}`,
    );

  while (Date.now() < deadline) {

    const result =
      await readMailpitJson<
        MailpitSearchResponse
      >(

        `/api/v1/search?query=${query}`,

      );

    const messages =
      result.messages ?? [];

    for (const item of messages) {

      if (

        typeof item.ID !== "string" ||

        item.ID.length === 0

      ) {

        continue;
      }

      const message =
        await readMailpitJson<
          MailpitMessage
        >(

          `/api/v1/message/${
            encodeURIComponent(item.ID)
          }`,

        );

      const recipientMatched =
        message.To?.some(

          recipient =>

            recipient.Address
              .trim()
              .toLowerCase() ===
                email.toLowerCase(),

        );

      if (

        recipientMatched &&

        typeof message.Text === "string" &&

        message.Text.includes("Mã xác minh:")

      ) {

        return message;
      }
    }

    await delay(
      POLL_INTERVAL_MS,
    );
  }

  throw new Error(

    "Verification email was not received before timeout.",

  );
}

// ==================================================
// EXTRACT VERIFICATION TOKEN
// ==================================================

function extractVerificationToken(

  message: MailpitMessage,

): string {

  const match =
    message.Text.match(

      /Mã xác minh:\s*([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/u,

    );

  const token =
    match?.[1];

  assert.ok(

    token,

    "Verification token not found.",
  );

  assert.equal(

    token.length,

    43,
  );

  return token;
}

// ==================================================
// REGISTRATION TOKEN TEST SUITE
// ==================================================

await runSecuritySuite(

  "REGISTRATION TOKEN VERIFICATION CHECK",

  async (check) => {

    // ==============================================
    // ENVIRONMENT SAFETY
    // ==============================================

    assertAuthTestEnvironment();

    assertLocalMailpit();

    const prisma =
      getPrismaClient();

    const identity =
      createAuthTestIdentity();

    let registration!:
      Awaited<ReturnType<typeof registerUser>>;

    let message!: MailpitMessage;

    let userId!: bigint;

    let token!: string;

    let calculatedHash!: string;

    try {

      // ============================================
      // RT01: MAILPIT CONNECTION
      // ============================================

      await check(

        "RT01 - Local Mailpit API available",

        async () => {

          await checkMailpitApi();
        },
      );

      // ============================================
      // RT02: REGISTER ISOLATED ACCOUNT
      // ============================================

      await check(

        "RT02 - Register isolated test account",

        async () => {

          registration =
            await registerUser({

              email: identity.email,

              password: identity.password,

              fullName:
                "Registration Token Test",
            });

          userId =
            BigInt(
              registration.response.user.id,
            );

          assert.equal(

            registration.response.user.email,

            identity.email,
          );

          assert.equal(

            registration.response.user.status,

            "PENDING",
          );

          assert.equal(

            registration.response.user.emailVerified,

            false,
          );

          assert.equal(

            registration.response
              .emailVerificationRequired,

            true,
          );
        },
      );

      // ============================================
      // RT03: SEND VERIFICATION EMAIL
      // ============================================

      await check(

        "RT03 - Send verification email to Mailpit",

        async () => {

          const mailer =
            await createVerificationMailer();

          await mailer(
            registration.verification,
          );
        },
      );

      // ============================================
      // RT04: FIND CORRECT EMAIL
      // ============================================

      await check(

        "RT04 - Find verification email by recipient",

        async () => {

          message =
            await findVerificationEmail(

              identity.email,

            );

          assert.ok(

            message.To.some(

              recipient =>

                recipient.Address
                  .trim()
                  .toLowerCase() ===
                    identity.email.toLowerCase(),

            ),

            "Email recipient mismatch.",
          );
        },
      );

      // ============================================
      // RT05: VERIFY ORIGINAL TOKEN
      // ============================================

      await check(

        "RT05 - Extract original verification token",

        () => {

          token =
            extractVerificationToken(
              message,
            );

          // Avoid exposing token values
          // in assertion failure messages.

          assert.ok(

            token ===
              registration.verification.token,

            "Verification token mismatch.",
          );

          calculatedHash =
            hashOpaqueToken(token);

          assert.equal(

            calculatedHash.length,

            64,
          );

          assert.ok(

            /^[a-f0-9]{64}$/.test(
              calculatedHash,
            ),

            "Invalid verification token hash.",
          );
        },
      );

      // ============================================
      // RT06: VERIFY DATABASE TOKEN
      // ============================================

      await check(

        "RT06 - Verification token database consistency",

        async () => {

          const user =
            await prisma.users.findUnique({

              where: {

                id: userId,
              },

              select: {

                id: true,

                email: true,

                status: true,

                email_verified_at: true,
              },
            });

          assert.ok(user);

          assert.equal(

            user.email,

            identity.email,
          );

          assert.equal(

            user.status,

            "PENDING",
          );

          assert.equal(

            user.email_verified_at,

            null,
          );

          const records =
            await prisma.auth_tokens.findMany({

              where: {

                user_id: userId,

                token_type: "VERIFY_EMAIL",
              },

              select: {

                token_hash: true,

                expires_at: true,

                used_at: true,

                revoked_at: true,
              },
            });

          assert.equal(

            records.length,

            1,
          );

          const record =
            records[0];

          assert.ok(record);

          assert.ok(

            record.token_hash ===
              calculatedHash,

            "Stored token hash mismatch.",
          );

          assert.ok(

            record.token_hash !== token,

            "Plain-text token stored in database.",
          );

          assert.equal(

            record.used_at,

            null,
          );

          assert.equal(

            record.revoked_at,

            null,
          );

          assert.ok(

            record.expires_at.getTime() >
              Date.now(),

            "Verification token already expired.",
          );
        },
      );

      // ============================================
      // RT07: SAFE RESPONSE AND SESSION STATE
      // ============================================

      await check(

        "RT07 - No sensitive response data or login session",

        async () => {

          assertSecretNotExposed(

            registration.response,

            token,
          );

          assertSecretNotExposed(

            registration.response,

            calculatedHash,
          );

          assertSecretNotExposed(

            registration.response,

            identity.password,
          );

          const sessionCount =
            await prisma.user_sessions.count({

              where: {

                user_id: userId,
              },
            });

          assert.equal(

            sessionCount,

            0,
          );
        },
      );

      console.info(

        "[INFO] Isolated test account retained.",

      );

    } finally {

      // ============================================
      // DISCONNECT DATABASE
      // ============================================

      await disconnectPrisma();
    }
  },
);
