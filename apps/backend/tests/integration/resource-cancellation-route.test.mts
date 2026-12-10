import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createResourceRouter } from '../../src/modules/resources/routes.js';
import { errorHandler } from '../../src/middlewares/error-handler.js';

test('Production mounts resource cancellation with the existing publication flags and auth guard', async t => {
  const config = {
    NODE_ENV: 'production',
    RESOURCE_MANAGEMENT_ENABLED: 'true',
    PROD_RESOURCE_READ_ENABLED: 'true',
    PROD_COMMUNITY_READ_ENABLED: 'true',
    RESOURCE_DIRECT_PUBLISH_ENABLED: 'true',
    PROD_AID_REGISTRATION_ENABLED: 'true',
  };
  const keys = [...Object.keys(config), 'PROD_RESOURCE_PUBLICATION_ENABLED'];
  const previous = new Map(keys.map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, config);
  const app = express();
  process.env.PROD_RESOURCE_PUBLICATION_ENABLED = 'false';
  app.use('/disabled', createResourceRouter());
  process.env.PROD_RESOURCE_PUBLICATION_ENABLED = 'true';
  app.use('/enabled', createResourceRouter());
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const request = { method: 'POST', signal: AbortSignal.timeout(5000) };
  assert.equal((await fetch(`${base}/disabled/resources/1/cancel`, request)).status, 404);
  const unauthorized = await fetch(`${base}/enabled/resources/1/cancel`, request);
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).error.code, 'INVALID_ACCESS_TOKEN');
});
