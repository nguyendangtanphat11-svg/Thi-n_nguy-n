import assert from "node:assert/strict";

import {
  randomBytes,
  createHash,
} from "node:crypto";

import jwt from "jsonwebtoken";

import {
  getAuthConfig,
} from "../config/auth.js";

import {
  AuthError,
} from "../errors/auth.error.js";

import {
  AUTH_CONSTANTS,
} from "../modules/auth/auth.constants.js";

import {
  generateRefreshToken,
  hashRefreshToken,
  isValidRefreshToken,
  isValidTokenHash,
  isValidAccessTokenFormat,
  signAccessToken,
  verifyAccessToken,
} from "../modules/auth/token.service.js";

import {
  hashPassword,
  verifyPassword,
} from "../modules/auth/password.service.js";

import {
  initializeLoginService,
} from "../modules/auth/login.service.js";

import {
  runSecuritySuite,
} from "./auth-security-test.helpers.js";

// ==================================================
// ISOLATED AUTH CONFIGURATION
// ==================================================

const testEnvironment = {

  NODE_ENV: "test",

  JWT_SECRET:
    randomBytes(32).toString("hex"),
};

const config =
  getAuthConfig(testEnvironment);

// ==================================================
// TEST JWT CLAIMS
// ==================================================

function createClaims() {

  const now =
    Math.floor(Date.now() / 1000);

  return {

    sub: "1",

    sid: "2",

    iss: config.issuer,

    aud: config.audience,

    iat: now,

    exp:
      now + config.accessTtlSeconds,
  };
}

// ==================================================
// SIGN TEST JWT
// ==================================================

function signTestToken(
  claims: object,
): string {

  return jwt.sign(
    claims,

    config.jwtKey,

    {
      algorithm:
        AUTH_CONSTANTS.jwtAlgorithm,
    },
  );
}

// ==================================================
// EXPECT INVALID TOKEN
// ==================================================

function expectInvalidAccessToken(
  token: string,
): void {

  assert.throws(

    () => verifyAccessToken(
      token,
      config,
    ),

    (error: unknown) => {

      assert.ok(
        error instanceof AuthError,
      );

      assert.equal(
        error.statusCode,
        401,
      );

      assert.equal(
        error.code,
        "INVALID_ACCESS_TOKEN",
      );

      return true;
    },
  );
}

// ==================================================
// TEST RUNNER
// ==================================================

await runSecuritySuite(
  "AUTH TOKEN AND PASSWORD SECURITY CHECK",

  async (check) => {

    await check(
      "HS256 algorithm configuration",

      () => {

        assert.equal(
          AUTH_CONSTANTS.jwtAlgorithm,
          "HS256",
        );
      },
    );

    await check(
      "Valid access token",

      () => {

        const token =
          signAccessToken(

            {
              userId: "1",

              sessionId: "2",
            },

            config,
          );

        const claims =
          verifyAccessToken(
            token,
            config,
          );

        assert.equal(
          claims.sub,
          "1",
        );

        assert.equal(
          claims.sid,
          "2",
        );
      },
    );

    await check(
      "Reject malformed access token",

      () => {

        assert.equal(
          isValidAccessTokenFormat(
            "invalid-token",
          ),
          false,
        );

        expectInvalidAccessToken(
          "invalid-token",
        );
      },
    );

    await check(
      "Reject oversized access token",

      () => {

        expectInvalidAccessToken(
          "a".repeat(4097),
        );
      },
    );

    await check(
      "Reject incorrect JWT signature",

      () => {

        const token =
          jwt.sign(

            createClaims(),

            randomBytes(32),

            {
              algorithm: "HS256",
            },
          );

        expectInvalidAccessToken(
          token,
        );
      },
    );

    await check(
      "Reject unexpected JWT algorithm",

      () => {

        const token =
          jwt.sign(

            createClaims(),

            config.jwtKey,

            {
              algorithm: "HS384",
            },
          );

        expectInvalidAccessToken(
          token,
        );
      },
    );

    await check(
      "Reject invalid issuer",

      () => {

        expectInvalidAccessToken(

          signTestToken({

            ...createClaims(),

            iss: "invalid-issuer",
          }),
        );
      },
    );

    await check(
      "Reject invalid audience",

      () => {

        expectInvalidAccessToken(

          signTestToken({

            ...createClaims(),

            aud: "invalid-audience",
          }),
        );
      },
    );

    await check(
      "Reject missing session identity",

      () => {

        expectInvalidAccessToken(

          signTestToken({

            ...createClaims(),

            sid: undefined,
          }),
        );
      },
    );

    await check(
      "Reject invalid user identity",

      () => {

        expectInvalidAccessToken(

          signTestToken({

            ...createClaims(),

            sub: "0",
          }),
        );
      },
    );

    await check(
      "Reject oversized database identity",

      () => {

        expectInvalidAccessToken(

          signTestToken({

            ...createClaims(),

            sub:
              "18446744073709551616",
          }),
        );
      },
    );

    await check(
      "Reject future issued-at claim",

      () => {

        const claims =
          createClaims();

        expectInvalidAccessToken(

          signTestToken({

            ...claims,

            iat: claims.iat + 60,

            exp: claims.exp + 60,
          }),
        );
      },
    );

    await check(
      "Reject expired access token",

      () => {

        const claims =
          createClaims();

        expectInvalidAccessToken(

          signTestToken({

            ...claims,

            iat:
              claims.iat - 100,

            exp:
              claims.iat - 1,
          }),
        );
      },
    );

    await check(
      "Reject excessive token lifetime",

      () => {

        const claims =
          createClaims();

        expectInvalidAccessToken(

          signTestToken({

            ...claims,

            exp:
              claims.iat +
              config.accessTtlSeconds +
              1,
          }),
        );
      },
    );

    await check(
      "Refresh token canonical format",

      () => {

        const result =
          generateRefreshToken();

        assert.equal(
          result.token.length,
          43,
        );

        assert.ok(
          isValidRefreshToken(
            result.token,
          ),
        );

        assert.ok(
          isValidTokenHash(
            result.tokenHash,
          ),
        );
      },
    );

    await check(
      "Refresh token hash consistency",

      () => {

        const result =
          generateRefreshToken();

        const expected =
          createHash("sha256")

            .update(
              result.token,
              "utf8",
            )

            .digest("hex");

        assert.equal(
          result.tokenHash,
          expected,
        );

        assert.equal(
          hashRefreshToken(
            result.token,
          ),
          expected,
        );
      },
    );

    await check(
      "Reject noncanonical refresh token",

      () => {

        const result =
          generateRefreshToken();

        const invalid =
          result.token.slice(0, -1) + "B";

        assert.equal(
          isValidRefreshToken(
            invalid,
          ),
          false,
        );

        assert.throws(

          () => hashRefreshToken(
            invalid,
          ),

          AuthError,
        );
      },
    );

    await check(
      "Reject whitespace in refresh token",

      () => {

        const result =
          generateRefreshToken();

        assert.equal(
          isValidRefreshToken(
            ` ${result.token}`,
          ),
          false,
        );
      },
    );

    await check(
      "Refresh tokens are unique",

      () => {

        const tokens =
          new Set<string>();

        for (let index = 0; index < 100; index++) {

          tokens.add(
            generateRefreshToken().token,
          );
        }

        assert.equal(
          tokens.size,
          100,
        );
      },
    );

    await check(
      "Argon2id password verification",

      async () => {

        const password =
          randomBytes(24).toString("hex");

        const hashed =
          await hashPassword(
            password,
          );

        assert.ok(
          hashed.startsWith(
            "$argon2id$",
          ),
        );

        assert.equal(

          await verifyPassword(
            password,
            hashed,
          ),

          true,
        );

        assert.equal(

          await verifyPassword(
            "InvalidPassword123!",
            hashed,
          ),

          false,
        );
      },
    );

    await check(
      "Reject unsupported password hash",

      async () => {

        assert.equal(

          await verifyPassword(

            "ValidPassword123!",

            "unsupported-hash",
          ),

          false,
        );
      },
    );

    await check(
      "Reject short password during hashing",

      async () => {

        await assert.rejects(

          hashPassword(
            "short",
          ),

          AuthError,
        );
      },
    );

    await check(
      "Reject oversized password",

      async () => {

        await assert.rejects(

          hashPassword(
            "a".repeat(129),
          ),

          AuthError,
        );
      },
    );

    await check(
      "Dummy password hash initialization",

      async () => {

        await Promise.all([

          initializeLoginService(),

          initializeLoginService(),

          initializeLoginService(),
        ]);

        await initializeLoginService();
      },
    );

    await check(
      "Reject invalid JWT secret",

      () => {

        assert.throws(

          () => getAuthConfig({

            ...testEnvironment,

            JWT_SECRET: "invalid",
          }),
        );
      },
    );

    await check(
      "Production requires secure cookies",

      () => {

        assert.throws(

          () => getAuthConfig({

            ...testEnvironment,

            NODE_ENV: "production",

            COOKIE_SECURE: "false",
          }),
        );
      },
    );

    await check(
      "Reject unsupported SameSite policy",

      () => {

        assert.throws(

          () => getAuthConfig({

            ...testEnvironment,

            COOKIE_SAME_SITE: "none",
          }),
        );
      },
    );

    await check(
      "Reject inconsistent refresh lifetimes",

      () => {

        assert.throws(

          () => getAuthConfig({

            ...testEnvironment,

            REFRESH_TOKEN_TTL_DAYS: "30",

            REFRESH_TOKEN_REMEMBER_TTL_DAYS: "7",
          }),
        );
      },
    );
  },
);