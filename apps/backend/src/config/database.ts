import { getPrismaClient } from './prisma.js';

const probeIntervalMs = 5_000;
let cachedProbe: { connected: boolean; expiresAt: number } | undefined;
let pendingProbe: Promise<boolean> | undefined;

async function probeDatabase(): Promise<boolean> {
  try {
    await getPrismaClient().$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export function checkDatabaseConnection(): Promise<boolean> {
  if (cachedProbe && cachedProbe.expiresAt > performance.now()) {
    return Promise.resolve(cachedProbe.connected);
  }

  pendingProbe ??= probeDatabase()
    .then((connected) => {
      cachedProbe = { connected, expiresAt: performance.now() + probeIntervalMs };
      return connected;
    })
    .finally(() => {
      pendingProbe = undefined;
    });

  return pendingProbe;
}
