import {
  attachNotificationSocket,
} from "./notification.socket.js";

import {
  attachMessagingRuntimeSocket,
} from "../modules/realtime/messaging-runtime.socket.js";

import {
  attachMessengerSocket,
} from "../modules/messenger/messenger-realtime.socket.js";

import type {
  Server as HttpServer,
} from "node:http";

import {
  Server,
} from "socket.io";

import {
  corsOptions,
} from "../config/cors.js";

import {
  isAllowedOrigin,
} from "../config/allowed-origins.js";

// ==================================================
// SOCKET.IO SERVER
// ==================================================

export function attachSocketServer(
  server: HttpServer,
): Server {

  const io = new Server(
    server,
    {
      cors: corsOptions,

      allowRequest: (
        request,
        callback,
      ) => {

        try {

          const origin =
            request.headers.origin;

          // Native clients may omit Origin.
          if (origin === undefined) {

            callback(
              null,
              true,
            );

            return;
          }

          callback(
            null,
            isAllowedOrigin(origin),
          );

        } catch {

          callback(
            "Invalid origin configuration.",
            false,
          );
        }
      },
    },
  );

  // ==================================================
  // NOTIFICATION SOCKET
  // ==================================================

  attachNotificationSocket(io);

  // ==================================================
  // PHASE 11 MESSAGING TEST SOCKET
  // ==================================================

  attachMessagingRuntimeSocket(io);

  // ==================================================
  // MESSENGER V2 REALTIME SOCKET — MSG.09
  // ==================================================

  attachMessengerSocket(io);

  return io;
}