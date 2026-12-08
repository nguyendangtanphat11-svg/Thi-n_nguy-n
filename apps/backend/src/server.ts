import { startR2MediaDeleteWorker } from "./modules/media/media-r2-delete-queue.service.js";
import {
  createServer,
} from "node:http";

import {
  app,
} from "./app.js";

import {
  env,
} from "./config/env.js";

import {
  getAuthConfig,
} from "./config/auth.js";

import {
  validateAllowedOrigins,
} from "./config/allowed-origins.js";

import {
  getTrustedProxySetting,
} from "./config/trusted-proxy.js";

import {
  disconnectPrisma,
} from "./config/prisma.js";

import {
  attachSocketServer,
} from "./sockets/index.js";

import {
  initializeLoginService,
} from "./modules/auth/login.service.js";

// ==================================================
// INITIALIZE SECURITY CONFIGURATION
// ==================================================

async function initializeSecurity():
  Promise<void> {

  // ================================================
  // 1. VALIDATE AUTHENTICATION CONFIGURATION
  // ================================================

  getAuthConfig();

  console.info(
    "[SECURITY] Authentication configuration validated.",
  );

  // ================================================
  // 2. VALIDATE ALLOWED ORIGINS
  // ================================================

  validateAllowedOrigins();

  console.info(
    "[SECURITY] Origin configuration validated.",
  );

  // ================================================
  // 3. CONFIGURE TRUSTED PROXY
  // ================================================

  const trustedProxy =
    getTrustedProxySetting();

  app.set(
    "trust proxy",

    trustedProxy,
  );

  console.info(

    trustedProxy === false

      ? "[SECURITY] Trusted proxy disabled."

      : "[SECURITY] Explicit trusted proxies configured.",
  );

  // ================================================
  // 4. INITIALIZE DUMMY PASSWORD HASH
  // ================================================

  await initializeLoginService();

  console.info(
    "[SECURITY] Login service initialized.",
  );
}

// ==================================================
// VALIDATE BEFORE ACCEPTING REQUESTS
// ==================================================

try {

  await initializeSecurity();

} catch {

  // Never log secrets or raw startup errors.

  console.error(
    "[SECURITY] Security initialization failed.",
  );

  // Do not start HTTP or Socket.IO traffic
  // when security configuration is invalid.

  process.exit(1);
}

// ==================================================
// CREATE HTTP SERVER
// ==================================================

const server =
  createServer(app);

// ==================================================
// ATTACH SOCKET.IO SERVER
// ==================================================

const io =
  attachSocketServer(server);

// ==================================================
// GRACEFUL SHUTDOWN STATE
// ==================================================

let shuttingDown = false;
let stopR2DeleteWorker: (() => void) | undefined;

type ShutdownReason =
  | NodeJS.Signals
  | "SERVER_ERROR";

// ==================================================
// GRACEFUL SHUTDOWN
// ==================================================

async function shutdown(
  reason: ShutdownReason,
): Promise<void> {

  if (shuttingDown) {

    return;
  }

  shuttingDown = true;
  stopR2DeleteWorker?.();

  console.info(
    `Community Connect đang dừng (${reason}).`,
  );

  // ================================================
  // 1. SHUTDOWN DEADLINE
  // ================================================

  const deadline = setTimeout(

    () => {

      console.error(
        "Hết thời gian chờ dừng ứng dụng.",
      );

      process.exit(1);
    },

    15_000,

  ).unref();

  // ================================================
  // 2. CLOSE SOCKET.IO AND HTTP SERVER
  // ================================================

  try {

    // Socket.IO closes its client connections
    // and the attached HTTP server.

    await io.close(
      (error) => {

        if (
          error &&

          !(
            "code" in error &&

            error.code ===
              "ERR_SERVER_NOT_RUNNING"
          )
        ) {

          console.error(
            "Không thể đóng HTTP server.",
          );

          process.exitCode = 1;
        }
      },
    );

  } catch {

    console.error(
      "Không thể đóng Socket.IO.",
    );

    process.exitCode = 1;
  }

  // ================================================
  // 3. DISCONNECT DATABASE
  // ================================================

  try {

    await disconnectPrisma();

  } catch {

    console.error(
      "Không thể đóng kết nối database.",
    );

    process.exitCode = 1;

  } finally {

    clearTimeout(
      deadline,
    );
  }
}

// ==================================================
// PROCESS SIGNAL HANDLERS
// ==================================================

process.on(

  "SIGINT",

  () => void shutdown("SIGINT"),
);

process.on(

  "SIGTERM",

  () => void shutdown("SIGTERM"),
);

// ==================================================
// HTTP SERVER ERROR HANDLER
// ==================================================

server.once(

  "error",

  () => {

    console.error(
      "[SERVER] HTTP server error.",
    );

    process.exitCode = 1;

    void shutdown(
      "SERVER_ERROR",
    );
  },
);

// ==================================================
// START HTTP SERVER
// ==================================================

server.once("listening", () => {
  stopR2DeleteWorker = startR2MediaDeleteWorker();
});

server.listen(

  env.PORT,

  env.HOST,

  () => {

    console.info(
      `Community Connect API: http://${env.HOST}:${env.PORT}`,
    );

    console.info(
      "[SECURITY] Security initialization completed.",
    );
  },
);