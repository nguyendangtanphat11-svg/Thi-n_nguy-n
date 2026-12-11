import type { Socket } from 'socket.io-client';

export function bindSocketRecovery(
  socket: Socket,
  isCurrent: () => boolean,
  discard: () => void,
  scheduleRetry: () => void,
): void {
  const recover = () => {
    if (!isCurrent()) return;
    // A failed transport can leave Socket.active true with automatic reconnection disabled.
    discard();
    scheduleRetry();
  };
  socket.on('disconnect', recover);
  socket.on('connect_error', recover);
}
