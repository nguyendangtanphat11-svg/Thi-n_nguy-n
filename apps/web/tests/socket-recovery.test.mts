import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import { bindSocketRecovery } from '../src/features/community/socket-recovery';

test('manual recovery replaces an active Socket.IO client after transport loss', async t => {
  const http = createServer();
  const realtime = new Server(http);
  http.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>(resolve => realtime.close(() => resolve())));
  await once(http, 'listening');
  const address = http.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}`;
  const signal = AbortSignal.timeout(5000);
  let current: Socket | undefined;
  let replaced = false;

  function connect(): void {
    const socket = io(url, { autoConnect: false, reconnection: false, transports: ['websocket'] });
    current = socket;
    bindSocketRecovery(socket, () => current === socket, () => {
      replaced = socket.active && !socket.connected;
      socket.removeAllListeners();
      socket.disconnect();
      current = undefined;
    }, connect);
    socket.connect();
  }

  try {
    const firstConnection = once(realtime, 'connection', { signal });
    connect();
    const connected = once(current!, 'connect', { signal });
    const [[first]] = await Promise.all([firstConnection, connected]);
    const secondConnection = once(realtime, 'connection', { signal });
    first.conn.close();
    const [second] = await secondConnection;
    assert.notEqual(first.id, second.id);
    assert.equal(replaced, true);
  } finally {
    current?.removeAllListeners();
    current?.disconnect();
  }
});
