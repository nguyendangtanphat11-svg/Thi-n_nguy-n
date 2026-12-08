import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { defineConfig } from 'prisma/config';

const envFiles = [
  new URL('./.env', import.meta.url),
  new URL('../../.env', import.meta.url),
];

for (const file of envFiles) {
  if (existsSync(file)) {
    loadEnvFile(file);
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: process.env.DATABASE_URL || undefined },
});
