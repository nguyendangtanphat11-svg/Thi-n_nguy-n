import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().trim().optional(),
  WEB_ORIGIN: z.httpUrl()
    .default('http://localhost:5173')
    .transform((value) => new URL(value).origin),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const fields = result.error.issues.map((issue) => issue.path.join('.'));
  throw new Error(`Biến môi trường không hợp lệ: ${fields.join(', ')}`);
}

export const env = result.data;
