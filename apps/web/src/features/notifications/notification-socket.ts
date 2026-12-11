import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { sessionManager } from '../auth/session-manager';
import { bindSocketRecovery } from '../community/socket-recovery';

// Only a single bell per workspace owns the connection. REST remains authoritative.
export function useNotificationSocket(scope: string): void {
  useEffect(() => {

    const realtimeOrigin = productionRealtimeOrigin();

    if (realtimeOrigin === null || !scope) return;
    let disposed = false;
    let generation = 0;
    let socket: Socket | undefined;
    let currentToken: string | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const active = () => {
      const auth = sessionManager.getSnapshot().auth;
      return auth.status === 'authenticated' && auth.sessionId === scope;
    };
    const close = () => { socket?.removeAllListeners(); socket?.disconnect(); socket = undefined; currentToken = undefined; };
    const schedule = () => {
      if (disposed || !active() || retry !== undefined) return;
      retry = setTimeout(() => { retry = undefined; void connect(); }, 10000);
    };
    async function connect(): Promise<void> {
      const g = ++generation;
      if (!active()) { close(); return; }
      try {
        const token = await sessionManager.getAccessToken();
        if (disposed || g !== generation || !active()) return;
        if (socket && currentToken === token && (socket.connected || socket.active)) return;
        close();
        currentToken = token;
        const connection = io(`${realtimeOrigin}/notifications`, { auth: {token}, autoConnect:false, reconnection:false });
        socket = connection;
        const changed = () => {
          if (!disposed && socket === connection && active()) window.dispatchEvent(new Event('cc-notifications-realtime'));
        };
        connection.on('connect', changed);
        connection.on('notifications:changed', changed);
        bindSocketRecovery(connection, () => socket === connection, close, schedule);
        connection.connect();
      } catch { schedule(); }
    }
    const unsubscribe = sessionManager.subscribe(() => { void connect(); });
    void connect();
    return () => { disposed = true; generation++; unsubscribe(); if (retry !== undefined) clearTimeout(retry); close(); };
  }, [scope]);
}


// FIX-PROD-02.10C.1
function productionRealtimeOrigin(): string | null {

  if (!import.meta.env.PROD) return "";

  if (
    import.meta.env.VITE_PROD_REALTIME_ENABLED !== "true"
  ) return null;

  const configured =
    import.meta.env.VITE_PROD_REALTIME_ORIGIN;

  if (typeof configured !== "string") return null;

  try {

    const url = new URL(configured.trim());

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/"
    ) return null;

    return url.origin;

  } catch {

    return null;
  }
}
