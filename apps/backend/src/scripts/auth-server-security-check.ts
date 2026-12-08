import assert from "node:assert/strict";

import express from "express";

import {
  app,
} from "../app.js";

import {
  getAllowedOrigins,
  isAllowedOrigin,
} from "../config/allowed-origins.js";

import {
  getTrustedProxySetting,
} from "../config/trusted-proxy.js";

import {
  securityHeaders,
} from "../middlewares/security-headers.js";

import {
  attachSocketServer,
} from "../sockets/index.js";

import {
  runSecuritySuite,
  withLocalServer,
  expectHttpError,
} from "./auth-security-test.helpers.js";

// ==================================================
// TEST CONFIGURATION
// ==================================================

const TRUSTED_ORIGIN =
  "http://localhost:5173";

const UNTRUSTED_ORIGIN =
  "https://untrusted.invalid";

// ==================================================
// TEST RUNNER
// ==================================================

await runSecuritySuite(
  "SERVER SECURITY CHECK",

  async (check) => {

    // ==============================================
    // TRUSTED PROXY CONFIGURATION
    // ==============================================

    await check(
      "Trusted proxy disabled by default",

      () => {

        assert.equal(
          getTrustedProxySetting({}),
          false,
        );
      },
    );

    await check(
      "Explicit trusted proxy addresses",

      () => {

        assert.deepEqual(

          getTrustedProxySetting({

            TRUSTED_PROXY_IPS:
              "127.0.0.1,::1,127.0.0.1",
          }),

          [
            "127.0.0.1",
            "::1",
          ],
        );
      },
    );

    await check(
      "Reject unrestricted trusted proxy",

      () => {

        assert.throws(

          () => getTrustedProxySetting({

            TRUSTED_PROXY_IPS:
              "true",
          }),
        );

        assert.throws(

          () => getTrustedProxySetting({

            TRUSTED_PROXY_IPS:
              "*",
          }),
        );
      },
    );

    await check(
      "Reject invalid trusted proxy address",

      () => {

        assert.throws(

          () => getTrustedProxySetting({

            TRUSTED_PROXY_IPS:
              "999.999.999.999",
          }),
        );
      },
    );

    // ==============================================
    // ORIGIN CONFIGURATION
    // ==============================================

    await check(
      "Exact origin allowlist",

      () => {

        const environment = {

          NODE_ENV: "development",

          AUTH_ALLOWED_ORIGINS:
            TRUSTED_ORIGIN,
        };

        assert.equal(

          isAllowedOrigin(
            TRUSTED_ORIGIN,
            environment,
          ),

          true,
        );

        assert.equal(

          isAllowedOrigin(
            UNTRUSTED_ORIGIN,
            environment,
          ),

          false,
        );
      },
    );

    await check(
      "Reject wildcard origin",

      () => {

        assert.throws(

          () => getAllowedOrigins({

            AUTH_ALLOWED_ORIGINS:
              "*",
          }),
        );
      },
    );

    await check(
      "Reject origin containing URL path",

      () => {

        assert.throws(

          () => getAllowedOrigins({

            AUTH_ALLOWED_ORIGINS:
              "https://example.com/login",
          }),
        );
      },
    );

    await check(
      "Production requires HTTPS origin",

      () => {

        assert.throws(

          () => getAllowedOrigins({

            NODE_ENV: "production",

            AUTH_ALLOWED_ORIGINS:
              TRUSTED_ORIGIN,
          }),
        );
      },
    );

    // ==============================================
    // HTTP SERVER SECURITY
    // ==============================================

    const originalOrigins =
      process.env.AUTH_ALLOWED_ORIGINS;

    const originalNodeEnv =
      process.env.NODE_ENV;

    try {

      process.env.NODE_ENV =
        "development";

      process.env.AUTH_ALLOWED_ORIGINS =
        TRUSTED_ORIGIN;

      await withLocalServer(

        app,

        async (baseUrl) => {

          const loginUrl =
            `${baseUrl}/api/v1/auth/login`;

          async function postLogin(

            headers:
              Record<string, string>,

          ): Promise<Response> {

            return fetch(

              loginUrl,

              {
                method: "POST",

                headers: {

                  "Content-Type":
                    "application/json",

                  ...headers,
                },

                body: "{}",

                redirect: "error",

                signal:
                  AbortSignal.timeout(
                    10000,
                  ),
              },
            );
          }

          await check(
            "HTTP security headers",

            async () => {

              const response =
                await fetch(

                  `${baseUrl}/__security-not-found`,

                  {
                    signal:
                      AbortSignal.timeout(
                        10000,
                      ),
                  },
                );

              assert.equal(
                response.headers.get(
                  "x-powered-by",
                ),
                null,
              );

              assert.equal(
                response.headers.get(
                  "x-content-type-options",
                ),
                "nosniff",
              );

              assert.equal(
                response.headers.get(
                  "x-frame-options",
                ),
                "DENY",
              );

              assert.equal(
                response.headers.get(
                  "referrer-policy",
                ),
                "no-referrer",
              );

              assert.ok(
                response.headers.get(
                  "content-security-policy",
                ),
              );

              await response.text();
            },
          );

          await check(
            "Allowed CORS preflight",

            async () => {

              const response =
                await fetch(

                  loginUrl,

                  {
                    method: "OPTIONS",

                    headers: {

                      Origin:
                        TRUSTED_ORIGIN,

                      "Access-Control-Request-Method":
                        "POST",

                      "Access-Control-Request-Headers":
                        "content-type,x-cc-auth",
                    },
                  },
                );

              assert.equal(
                response.status,
                204,
              );

              assert.equal(

                response.headers.get(
                  "access-control-allow-origin",
                ),

                TRUSTED_ORIGIN,
              );

              assert.equal(

                response.headers.get(
                  "access-control-allow-credentials",
                ),

                "true",
              );

              assert.ok(

                response.headers.get(
                  "access-control-allow-headers",
                )

                  ?.toLowerCase()

                  .includes("x-cc-auth"),
              );
            },
          );

          await check(
            "Untrusted CORS origin is not allowed",

            async () => {

              const response =
                await fetch(

                  loginUrl,

                  {
                    method: "OPTIONS",

                    headers: {

                      Origin:
                        UNTRUSTED_ORIGIN,

                      "Access-Control-Request-Method":
                        "POST",
                    },
                  },
                );

              assert.equal(

                response.headers.get(
                  "access-control-allow-origin",
                ),

                null,
              );

              await response.text();
            },
          );

          await check(
            "Reject missing CSRF header",

            async () => {

              await expectHttpError(

                await postLogin({}),

                403,

                "AUTH_REQUEST_FORBIDDEN",
              );
            },
          );

          await check(
            "Reject invalid CSRF header",

            async () => {

              await expectHttpError(

                await postLogin({
                  "X-CC-Auth": "0",
                }),

                403,

                "AUTH_REQUEST_FORBIDDEN",
              );
            },
          );

          await check(
            "Reject untrusted browser origin",

            async () => {

              await expectHttpError(

                await postLogin({

                  Origin:
                    UNTRUSTED_ORIGIN,

                  "X-CC-Auth": "1",
                }),

                403,

                "AUTH_REQUEST_FORBIDDEN",
              );
            },
          );

          await check(
            "Reject opaque browser origin",

            async () => {

              await expectHttpError(

                await postLogin({

                  Origin: "null",

                  "X-CC-Auth": "1",
                }),

                403,

                "AUTH_REQUEST_FORBIDDEN",
              );
            },
          );

          await check(
            "Reject same-site request without trusted origin",

            async () => {

              await expectHttpError(

                await postLogin({

                  "Sec-Fetch-Site":
                    "same-site",

                  "X-CC-Auth": "1",
                }),

                403,

                "AUTH_REQUEST_FORBIDDEN",
              );
            },
          );

          await check(
            "Reject cross-site request without trusted origin",

            async () => {

              await expectHttpError(

                await postLogin({

                  "Sec-Fetch-Site":
                    "cross-site",

                  "X-CC-Auth": "1",
                }),

                403,

                "AUTH_REQUEST_FORBIDDEN",
              );
            },
          );

          await check(
            "Trusted origin reaches DTO validation",

            async () => {

              const response =
                await postLogin({

                  Origin:
                    TRUSTED_ORIGIN,

                  "X-CC-Auth": "1",
                });

              assert.equal(
                response.headers.get(
                  "cache-control",
                ),

                "no-store",
              );

              await expectHttpError(

                response,

                400,

                "VALIDATION_ERROR",
              );
            },
          );

          await check(
            "Native client reaches DTO validation",

            async () => {

              await expectHttpError(

                await postLogin({

                  "X-CC-Auth": "1",
                }),

                400,

                "VALIDATION_ERROR",
              );
            },
          );
        },
      );

      // ============================================
      // TRUSTED PROXY HTTP INTEGRATION
      // ============================================

      const proxyApp =
        express();

      proxyApp.set(
        "trust proxy",
        false,
      );

      proxyApp.use(
        securityHeaders,
      );

      proxyApp.get(
        "/",

        (req, res) => {

          res.json({

            ip: req.ip,

            secure:
              req.secure,
          });
        },
      );

      await withLocalServer(

        proxyApp,

        async (baseUrl) => {

          const forwardedHeaders = {

            "X-Forwarded-For":
              "203.0.113.7",

            "X-Forwarded-Proto":
              "https",
          };

          await check(
            "Untrusted forwarded headers ignored",

            async () => {

              const response =
                await fetch(

                  baseUrl,

                  {
                    headers:
                      forwardedHeaders,
                  },
                );

              const body = (await response.json()) as {

                ip: string;

                secure: boolean;
              };

              assert.notEqual(
                body.ip,
                "203.0.113.7",
              );

              assert.equal(
                body.secure,
                false,
              );
            },
          );

          proxyApp.set(

            "trust proxy",

            getTrustedProxySetting({

              TRUSTED_PROXY_IPS:
                "127.0.0.1",
            }),
          );

          await check(
            "Explicit trusted proxy resolution",

            async () => {

              const response =
                await fetch(

                  baseUrl,

                  {
                    headers:
                      forwardedHeaders,
                  },
                );

              const body = (await response.json()) as {

                ip: string;

                secure: boolean;
              };

              assert.equal(
                body.ip,
                "203.0.113.7",
              );

              assert.equal(
                body.secure,
                true,
              );
            },
          );

          await check(
            "HSTS enabled for production HTTPS",

            async () => {

              process.env.NODE_ENV =
                "production";

              try {

                const response =
                  await fetch(

                    baseUrl,

                    {
                      headers:
                        forwardedHeaders,
                    },
                  );

                assert.equal(

                  response.headers.get(
                    "strict-transport-security",
                  ),

                  "max-age=31536000",
                );

                await response.text();

              } finally {

                process.env.NODE_ENV =
                  "development";
              }
            },
          );
        },
      );

      // ============================================
      // SOCKET.IO ORIGIN SECURITY
      // ============================================

      await withLocalServer(

        app,

        async (baseUrl, server) => {

          const io =
            attachSocketServer(server);

          try {

            const socketUrl =
              `${baseUrl}/socket.io/` +
              "?EIO=4&transport=polling";

            await check(
              "Socket.IO rejects untrusted origin",

              async () => {

                const response =
                  await fetch(

                    socketUrl,

                    {
                      headers: {
                        Origin:
                          UNTRUSTED_ORIGIN,
                      },

                      signal:
                        AbortSignal.timeout(
                          10000,
                        ),
                    },
                  );

                assert.equal(
                  response.status,
                  403,
                );

                await response.text();
              },
            );

            await check(
              "Socket.IO accepts trusted origin",

              async () => {

                const response =
                  await fetch(

                    socketUrl,

                    {
                      headers: {
                        Origin:
                          TRUSTED_ORIGIN,
                      },

                      signal:
                        AbortSignal.timeout(
                          10000,
                        ),
                    },
                  );

                assert.equal(
                  response.status,
                  200,
                );

                const body =
                  await response.text();

                assert.ok(
                  body.startsWith("0"),
                );
              },
            );

          } finally {

            await io.close();
          }
        },
      );

    } finally {

      if (
        originalOrigins === undefined
      ) {

        delete process.env.AUTH_ALLOWED_ORIGINS;

      } else {

        process.env.AUTH_ALLOWED_ORIGINS =
          originalOrigins;
      }

      if (
        originalNodeEnv === undefined
      ) {

        delete process.env.NODE_ENV;

      } else {

        process.env.NODE_ENV =
          originalNodeEnv;
      }
    }
  },
);