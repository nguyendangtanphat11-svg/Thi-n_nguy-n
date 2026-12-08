import assert from "node:assert/strict";

import {
  randomUUID,
} from "node:crypto";

import {
  AuthError,
} from "../errors/auth.error.js";

import {
  AccountRateLimiter,
  AccountRateLimitError,
  ACCOUNT_RATE_LIMIT_CONFIG,
  withAccountLoginLimit,
} from "../modules/auth/account-rate-limit.service.js";

import {
  runSecuritySuite,
} from "./auth-security-test.helpers.js";

// ==================================================
// RECORD FAILED ATTEMPTS
// ==================================================

function recordFailures(
  limiter: AccountRateLimiter,

  email: string,

  count: number,
): void {

  for (
    let index = 0;
    index < count;
    index++
  ) {

    const complete =
      limiter.reserve(email);

    complete("FAILURE");
  }
}

// ==================================================
// TEST RUNNER
// ==================================================

await runSecuritySuite(
  "ACCOUNT RATE LIMIT SECURITY CHECK",

  async (check) => {

    const maximum =
      ACCOUNT_RATE_LIMIT_CONFIG
        .maxFailedAttempts;

    await check(
      "Account rate limit configuration",

      () => {

        assert.equal(maximum, 5);

        assert.equal(
          ACCOUNT_RATE_LIMIT_CONFIG.windowMs,
          15 * 60 * 1000,
        );
      },
    );

    await check(
      "Allow first login attempt",

      () => {

        const limiter =
          new AccountRateLimiter();

        const complete =
          limiter.reserve("user@example.com");

        complete("SUCCESS");
      },
    );

    await check(
      "Reject account after maximum failures",

      () => {

        const limiter =
          new AccountRateLimiter();

        recordFailures(
          limiter,
          "user@example.com",
          maximum,
        );

        assert.throws(
          () => limiter.reserve(
            "user@example.com",
          ),

          AccountRateLimitError,
        );
      },
    );

    await check(
      "Normalize account email",

      () => {

        const limiter =
          new AccountRateLimiter();

        recordFailures(
          limiter,
          "user@example.com",
          maximum,
        );

        assert.throws(
          () => limiter.reserve(
            " USER@EXAMPLE.COM ",
          ),

          AccountRateLimitError,
        );
      },
    );

    await check(
      "Independent account counters",

      () => {

        const limiter =
          new AccountRateLimiter();

        recordFailures(
          limiter,
          "first@example.com",
          maximum,
        );

        const complete =
          limiter.reserve(
            "second@example.com",
          );

        complete("SUCCESS");
      },
    );

    await check(
      "Successful login resets counter",

      () => {

        const limiter =
          new AccountRateLimiter();

        recordFailures(
          limiter,
          "user@example.com",
          maximum - 1,
        );

        limiter.reserve(
          "user@example.com",
        )("SUCCESS");

        recordFailures(
          limiter,
          "user@example.com",
          maximum - 1,
        );

        limiter.reserve(
          "user@example.com",
        )("SUCCESS");
      },
    );

    await check(
      "Infrastructure errors do not count",

      () => {

        const limiter =
          new AccountRateLimiter();

        for (let index = 0; index < 20; index++) {

          limiter.reserve(
            "user@example.com",
          )("IGNORED");
        }

        limiter.reserve(
          "user@example.com",
        )("SUCCESS");
      },
    );

    await check(
      "Concurrent attempt reservations",

      async () => {

        const limiter =
          new AccountRateLimiter();

        const results =
          await Promise.allSettled(

            Array.from(
              {
                length: maximum + 1,
              },

              async () => {

                return limiter.reserve(
                  "user@example.com",
                );
              },
            ),
          );

        const accepted =
          results.filter(
            (result) =>
              result.status === "fulfilled",
          );

        const rejected =
          results.filter(
            (result) =>
              result.status === "rejected",
          );

        assert.equal(
          accepted.length,
          maximum,
        );

        assert.equal(
          rejected.length,
          1,
        );

        for (const result of results) {

          if (
            result.status === "fulfilled"
          ) {

            result.value("FAILURE");
          }

          if (
            result.status === "rejected"
          ) {

            assert.ok(
              result.reason instanceof
                AccountRateLimitError,
            );
          }
        }
      },
    );

    await check(
      "Completion callback is idempotent",

      () => {

        const limiter =
          new AccountRateLimiter();

        const complete =
          limiter.reserve(
            "user@example.com",
          );

        for (let index = 0; index < 10; index++) {

          complete("FAILURE");
        }

        limiter.reserve(
          "user@example.com",
        )("SUCCESS");
      },
    );

    await check(
      "Retry-After metadata",

      () => {

        const limiter =
          new AccountRateLimiter();

        recordFailures(
          limiter,
          "user@example.com",
          maximum,
        );

        assert.throws(

          () => limiter.reserve(
            "user@example.com",
          ),

          (error: unknown) => {

            assert.ok(
              error instanceof
                AccountRateLimitError,
            );

            assert.equal(
              error.statusCode,
              429,
            );

            assert.equal(
              error.code,
              "RATE_LIMIT_EXCEEDED",
            );

            assert.ok(
              error.retryAfter > 0 &&
              error.retryAfter <= 900,
            );

            return true;
          },
        );
      },
    );

    await check(
      "Cooldown expiration",

      () => {

        const originalNow =
          Date.now;

        let currentTime =
          originalNow();

        Date.now =
          () => currentTime;

        try {

          const limiter =
            new AccountRateLimiter();

          recordFailures(
            limiter,
            "user@example.com",
            maximum,
          );

          currentTime +=
            ACCOUNT_RATE_LIMIT_CONFIG.windowMs;

          limiter.reserve(
            "user@example.com",
          )("SUCCESS");

        } finally {

          Date.now =
            originalNow;
        }
      },
    );

    await check(
      "Authentication failure classification",

      async () => {

        const email =
          `${randomUUID()}@example.com`;

        for (
          let index = 0;
          index < maximum;
          index++
        ) {

          await assert.rejects(

            withAccountLoginLimit(
              email,

              async () => {

                throw new AuthError(
                  "INVALID_CREDENTIALS",
                  401,
                  "Invalid credentials.",
                );
              },
            ),

            AuthError,
          );
        }

        await assert.rejects(

          withAccountLoginLimit(
            email,
            async () => true,
          ),

          AccountRateLimitError,
        );
      },
    );

    await check(
      "Unexpected errors release reservation",

      async () => {

        const email =
          `${randomUUID()}@example.com`;

        for (let index = 0; index < 10; index++) {

          await assert.rejects(

            withAccountLoginLimit(
              email,

              async () => {

                throw new Error(
                  "Simulated database failure.",
                );
              },
            ),
          );
        }

        assert.equal(

          await withAccountLoginLimit(
            email,
            async () => true,
          ),

          true,
        );
      },
    );
  },
);