import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.js';
import { env } from './env.js';

export const expectedDatabaseName = env.NODE_ENV === 'test' ? 'community_connect_test' : 'community_connect';

export class DatabaseConfigurationError extends Error {}

const schemaDirectory = fileURLToPath(new URL('../../prisma/', import.meta.url));
let client: PrismaClient | undefined;

function connectionOptions() {
  if (!env.DATABASE_URL) {
    throw new DatabaseConfigurationError('DATABASE_URL chưa được cấu hình.');
  }

  try {
    const url = new URL(env.DATABASE_URL);
    const database = decodeURIComponent(url.pathname.slice(1));
    if (env.NODE_ENV === 'test' && (url.hostname !== '127.0.0.1' || url.username !== 'cc_phase08_test' ||
        url.port !== '33318' || url.searchParams.has('socket'))) throw new Error('Unexpected test server');
    if (url.protocol !== 'mysql:' || !url.hostname || !url.username || url.hash ||
      Number(url.port || '3306') === 0 || database !== expectedDatabaseName) {
      throw new Error('Invalid connection target');
    }

    const ca = url.searchParams.get('sslcert');
    const identity = url.searchParams.get('sslidentity');
    const sslMode = url.searchParams.get('sslaccept');
    const ssl = ca || identity || sslMode ? {
      ca: ca ? readFileSync(resolve(schemaDirectory, ca)) : undefined,
      pfx: identity ? readFileSync(resolve(schemaDirectory, identity)) : undefined,
      passphrase: url.searchParams.get('sslpassword') ?? undefined,
      rejectUnauthorized: sslMode !== 'accept_invalid_certs',
    } : undefined;

    return {
      host: url.hostname.replace(/^\[|\]$/g, ''),
      port: Number(url.port || '3306'),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database,
      ...(env.NODE_ENV === 'test' && {cachingRsaPublicKey: process.env.TEST_MYSQL_PUBLIC_KEY}),
      socketPath: url.searchParams.get('socket') ?? undefined,
      ssl,
      connectionLimit: 5,
      minimumIdle: 0,
      idleTimeout: 60,
      connectTimeout: 2_000,
      acquireTimeout: 3_000,
      socketTimeout: 5_000,
    };
  } catch {
    throw new DatabaseConfigurationError(
      'DATABASE_URL phải trỏ tới community_connect và có cấu hình kết nối hợp lệ.',
    );
  }
}

export function getPrismaClient(): PrismaClient {
  client ??= new PrismaClient({ adapter: new PrismaMariaDb(connectionOptions()) });
  return client;
}

export async function disconnectPrisma(): Promise<void> {
  await client?.$disconnect();
}
