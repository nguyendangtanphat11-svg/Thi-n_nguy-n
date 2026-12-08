import {
  createServer,
} from "node:http";

import type {
  RequestListener,
  Server,
} from "node:http";

import {
  once,
} from "node:events";

import assert from "node:assert/strict";

// ==================================================
// TEST TYPES
// ==================================================

export type SecurityCheck = (
  name: string,
  operation: () => unknown | Promise<unknown>,
) => Promise<void>;

// ==================================================
// RUN SECURITY TEST SUITE
// ==================================================

export async function runSecuritySuite(
  title: string,

  execute: (
    check: SecurityCheck,
  ) => Promise<void>,
): Promise<void> {

  let passed = 0;

  let currentTest = "Initialization";

  console.log(
    "==========================================",
  );

  console.log(title);

  console.log(
    "==========================================",
  );

  const check: SecurityCheck = async (
    name,
    operation,
  ) => {

    currentTest = name;

    await operation();

    passed += 1;

    console.log(
      `[PASS ${passed}] ${name}`,
    );
  };

  try {

    await execute(check);

    console.log(
      `TOTAL PASSED: ${passed}`,
    );

    console.log("RESULT: PASS");

  } catch (error: unknown) {

    console.error(
      `[FAIL] ${currentTest}`,
    );

    console.error(
      "Error type:",
      error instanceof Error
        ? error.name
        : "UnknownError",
    );

    console.log(
      `TOTAL PASSED: ${passed}`,
    );

    console.log("RESULT: FAIL");

    process.exitCode = 1;
  }

  console.log(
    "==========================================",
  );
}

// ==================================================
// TEMPORARY LOCAL HTTP SERVER
// ==================================================

export async function withLocalServer<T>(
  handler: RequestListener,

  operation: (
    baseUrl: string,
    server: Server,
  ) => Promise<T>,
): Promise<T> {

  const server =
    createServer(handler);

  try {

    const listening =
      once(server, "listening");

    // The operating system assigns a free port.

    server.listen(
      0,
      "127.0.0.1",
    );

    await listening;

    const address =
      server.address();

    assert.ok(
      address &&
      typeof address !== "string",
    );

    const baseUrl =
      `http://127.0.0.1:${address.port}`;

    return await operation(
      baseUrl,
      server,
    );

  } finally {

    if (server.listening) {

      await new Promise<void>(
        (resolve, reject) => {

          server.close(
            (error) => {

              if (error) {
                reject(error);
                return;
              }

              resolve();
            },
          );

          server.closeAllConnections();
        },
      );
    }
  }
}

// ==================================================
// ASSERT HTTP ERROR
// ==================================================

export async function expectHttpError(
  response: Response,
  status: number,
  code: string,
): Promise<void> {

  assert.equal(
    response.status,
    status,
  );

  const body =
    (await response.json()) as {
      error?: {
        code?: string;
      };
    };

  assert.equal(
    body.error?.code,
    code,
  );
}

// ==================================================
// REQUIRE LOCAL TEST DATABASE
// ==================================================

export function requireLocalTestDatabase():
  void {

  if (
    process.env.NODE_ENV === "production" ||

    !process.argv.includes(
      "--allow-test-data",
    )
  ) {

    throw new Error(
      "Local test database authorization required.",
    );
  }

  const databaseUrl =
    new URL(
      process.env.DATABASE_URL ?? "",
    );

  if (
    databaseUrl.protocol !== "mysql:" ||

    ![
      "localhost",
      "127.0.0.1",
      "[::1]",
    ].includes(databaseUrl.hostname)
  ) {

    throw new Error(
      "Security tests require a local MySQL database.",
    );
  }
}