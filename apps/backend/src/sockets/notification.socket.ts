import type { Server } from "socket.io";
import { authenticateSession } from "../modules/auth/session.service.js";
import { isValidAccessTokenFormat } from "../modules/auth/token.service.js";
import { getPrismaClient } from "../config/prisma.js";

// Dedicated namespace. No client-selected recipient or room.
// FIX-PROD-02.10C.1
const notificationRealtimeEnabled = () =>
  process.env.NODE_ENV !== "production" ||
  (
    process.env.PROD_NOTIFICATION_REALTIME_ENABLED === "true" &&
    process.env.PROD_COMMUNITY_READ_ENABLED === "true"
  );

export function attachNotificationSocket(io: Server): void {

  if (!notificationRealtimeEnabled()) return;

  let handshakes = 0;

  const namespace = io.of("/notifications");
  namespace.use(async (socket, next) => {

    const production =
      process.env.NODE_ENV === "production";

    if (
      !notificationRealtimeEnabled() ||
      (
        production &&
        (
          handshakes >= 16 ||
          namespace.sockets.size >= 100
        )
      )
    ) {
      next(new Error("BUSY"));
      return;
    }

    handshakes++;

    try {

      const token: unknown =
        socket.handshake.auth.token;

      if (!isValidAccessTokenFormat(token)) {
        throw new Error();
      }

      const principal =
        await authenticateSession(token);

      socket.data.notificationUser =
        principal.user.id;

      socket.data.notificationSession =
        principal.session.id;

      next();

    } catch {

      next(new Error("UNAUTHORIZED"));

    } finally {

      handshakes--;
    }
  });
  namespace.on("connection", socket => {

    if (
      !notificationRealtimeEnabled() ||
      (
        process.env.NODE_ENV === "production" &&
        namespace.sockets.size > 100
      )
    ) {
      socket.disconnect(true);
      return;
    }

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let previous: string | undefined;
    const token: unknown = socket.handshake.auth.token;
    socket.once("disconnect", () => { stopped = true; if (timer) clearTimeout(timer); });
    async function poll(): Promise<void> {
      if (stopped) return;
      try {
        if (!isValidAccessTokenFormat(token)) throw new Error();
        const principal = await authenticateSession(token);

        if (
          !notificationRealtimeEnabled() ||
          principal.user.id !== socket.data.notificationUser ||
          principal.session.id !== socket.data.notificationSession
        ) {
          throw new Error("UNAUTHORIZED");
        }
        const userId = BigInt(principal.user.id);
        const db = getPrismaClient();
        const [latest, unread] = await db.$transaction([
          db.notifications.findFirst({where:{user_id:userId},orderBy:{id:"desc"},select:{id:true}}),
          db.notifications.count({where:{user_id:userId,read_at:null}}),
        ]);
        if (stopped || !socket.connected) return;
        // Revalidate before emitting; no notification content or user ID sent.
        const fresh = await authenticateSession(token);
        if (fresh.user.id !== principal.user.id || fresh.session.id !== principal.session.id) throw new Error();
        if (stopped || !socket.connected) return;
        const watermark = `${latest?.id ?? 0n}:${unread}`;
        if (watermark !== previous) { previous = watermark; socket.emit("notifications:changed"); }
        timer = setTimeout(
          () => { void poll(); },
          process.env.NODE_ENV === "production"
            ? 15000
            : 5000
        );
      } catch { if (!stopped) socket.disconnect(true); }
    }
    void poll();
  });
}
