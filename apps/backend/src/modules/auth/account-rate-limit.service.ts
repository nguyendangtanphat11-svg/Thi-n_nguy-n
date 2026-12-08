import {
  createHmac,
  randomBytes,
} from "node:crypto";

import {
  AuthError,
} from "../../errors/auth.error.js";

// ==================================================
// CONFIGURATION
// ==================================================

export const ACCOUNT_RATE_LIMIT_CONFIG = Object.freeze({
  maxFailedAttempts: 5,

  windowMs: 15 * 60 * 1000,

  cleanupIntervalMs: 60 * 1000,

  maxTrackedAccounts: 10_000,
});

// ==================================================
// TYPES
// ==================================================

interface AccountRateLimitState {
  failedAttempts: number;
  inFlightAttempts: number;
  resetAt: number;
}

type LoginAttemptOutcome =
  | "SUCCESS"
  | "FAILURE"
  | "IGNORED";

type CompleteLoginAttempt = (
  outcome: LoginAttemptOutcome,
) => void;

// ==================================================
// RATE LIMIT ERROR
// ==================================================

export class AccountRateLimitError extends Error {
  public readonly code = "RATE_LIMIT_EXCEEDED";

  public readonly statusCode = 429;

  public readonly retryAfter: number;

  constructor(retryAfter: number) {
    super(
      "Có quá nhiều lần đăng nhập. Vui lòng thử lại sau.",
    );

    this.name = "AccountRateLimitError";

    this.retryAfter = Math.max(
      1,
      Math.ceil(retryAfter),
    );
  }
}

// ==================================================
// ACCOUNT RATE LIMITER
// ==================================================

export class AccountRateLimiter {
  private readonly accounts = new Map<
    string,
    AccountRateLimitState
  >();

  private readonly keySecret = randomBytes(32);

  private lastCleanupAt = 0;

  // ================================================
  // ACCOUNT IDENTIFIER
  // ================================================

  private getAccountKey(email: string): string {
    const normalizedEmail = email
      .trim()
      .toLowerCase();

    return createHmac("sha256", this.keySecret)
      .update(normalizedEmail)
      .digest("hex");
  }

  // ================================================
  // RESET EXPIRED STATE
  // ================================================

  private resetExpiredState(
    state: AccountRateLimitState,
    now: number,
  ): void {
    if (
      state.resetAt > 0 &&
      state.resetAt <= now
    ) {
      state.failedAttempts = 0;
      state.resetAt = 0;
    }
  }

  // ================================================
  // CLEANUP EXPIRED ACCOUNTS
  // ================================================

  private cleanup(now: number): void {
    if (
      now - this.lastCleanupAt <
      ACCOUNT_RATE_LIMIT_CONFIG.cleanupIntervalMs
    ) {
      return;
    }

    this.lastCleanupAt = now;

    for (const [key, state] of this.accounts) {
      this.resetExpiredState(state, now);

      if (
        state.inFlightAttempts === 0 &&
        state.failedAttempts === 0
      ) {
        this.accounts.delete(key);
      }
    }
  }

  // ================================================
  // RETRY AFTER
  // ================================================

  private getRetryAfter(
    state: AccountRateLimitState,
    now: number,
  ): number {
    if (
      state.failedAttempts >=
      ACCOUNT_RATE_LIMIT_CONFIG.maxFailedAttempts
    ) {
      return Math.max(
        1,
        Math.ceil(
          (state.resetAt - now) / 1000,
        ),
      );
    }

    // Requests are still being processed.

    return 1;
  }

  // ================================================
  // RESERVE LOGIN ATTEMPT
  // ================================================

  public reserve(
    email: string,
  ): CompleteLoginAttempt {
    const now = Date.now();

    this.cleanup(now);

    const key = this.getAccountKey(email);

    let state = this.accounts.get(key);

    if (!state) {
      // Prevent unbounded memory consumption.

      if (
        this.accounts.size >=
        ACCOUNT_RATE_LIMIT_CONFIG.maxTrackedAccounts
      ) {
        throw new AccountRateLimitError(60);
      }

      state = {
        failedAttempts: 0,
        inFlightAttempts: 0,
        resetAt: 0,
      };

      this.accounts.set(key, state);
    }

    this.resetExpiredState(state, now);

    const totalAttempts =
      state.failedAttempts +
      state.inFlightAttempts;

    if (
      totalAttempts >=
      ACCOUNT_RATE_LIMIT_CONFIG.maxFailedAttempts
    ) {
      throw new AccountRateLimitError(
        this.getRetryAfter(state, now),
      );
    }

    // Reserve before asynchronous password verification.

    state.inFlightAttempts += 1;

    const reservedState = state;

    let completed = false;

    return (
      outcome: LoginAttemptOutcome,
    ): void => {
      if (completed) {
        return;
      }

      completed = true;

      this.complete(
        key,
        reservedState,
        outcome,
      );
    };
  }

  // ================================================
  // COMPLETE LOGIN ATTEMPT
  // ================================================

  private complete(
    key: string,
    state: AccountRateLimitState,
    outcome: LoginAttemptOutcome,
  ): void {
    const now = Date.now();

    this.resetExpiredState(state, now);

    state.inFlightAttempts = Math.max(
      0,
      state.inFlightAttempts - 1,
    );

    switch (outcome) {
      case "SUCCESS": {
        state.failedAttempts = 0;
        state.resetAt = 0;

        break;
      }

      case "FAILURE": {
        if (state.resetAt === 0) {
          state.resetAt =
            now +
            ACCOUNT_RATE_LIMIT_CONFIG.windowMs;
        }

        state.failedAttempts += 1;

        break;
      }

      case "IGNORED": {
        // Infrastructure or unexpected errors
        // must not count as invalid credentials.

        break;
      }
    }

    if (
      state.failedAttempts === 0 &&
      state.inFlightAttempts === 0
    ) {
      this.accounts.delete(key);
    }
  }
}

// ==================================================
// SINGLETON
// ==================================================

const accountRateLimiter =
  new AccountRateLimiter();

// ==================================================
// AUTHENTICATION FAILURE DETECTION
// ==================================================

const AUTHENTICATION_FAILURE_CODES =
  new Set<string>([
    "INVALID_CREDENTIALS",
    "ACCOUNT_NOT_ACTIVE",
    "ACCOUNT_DELETED",
    "EMAIL_NOT_VERIFIED",
  ]);

function isAuthenticationFailure(
  error: unknown,
): boolean {
  return (
    error instanceof AuthError &&
    AUTHENTICATION_FAILURE_CODES.has(error.code)
  );
}

// ==================================================
// LOGIN SECURITY WRAPPER
// ==================================================

export async function withAccountLoginLimit<T>(
  email: string,
  operation: () => Promise<T>,
): Promise<T> {
  const complete =
    accountRateLimiter.reserve(email);

  try {
    const result = await operation();

    complete("SUCCESS");

    return result;
  } catch (error: unknown) {
    if (isAuthenticationFailure(error)) {
      complete("FAILURE");
    } else {
      complete("IGNORED");
    }

    throw error;
  }
}