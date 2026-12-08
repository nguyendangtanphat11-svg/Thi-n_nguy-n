import type { Server } from "socket.io";
import { authenticateSession } from "../modules/auth/session.service.js";
import { isValidAccessTokenFormat } from "../modules/auth/token.service.js";
import { getPrismaClient } from "../config/prisma.js";

// Dedicated namespace. No client-selected recipient or room.
export function attachNotificationSocket(io: Server): void {
  const namespace = io.of("/notifications");
  namespace.use(async (socket, next) => {
    try {
      const token: unknown = socket.handshake.auth.token;
      if (!isValidAccessTokenFormat(token)) throw new Error();
      await authenticateSession(token);
      next();
    } catch { next(new Error("UNAUTHORIZED")); }
  });
  namespace.on("connection", socket => {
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
        timer = setTimeout(() => { void poll(); }, 5000);
      } catch { if (!stopped) socket.disconnect(true); }
    }
    void poll();
  });
}
