import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';

test('Resource form availability follows publication, package configuration and runtime routes', async t => {
  const config = {
    NODE_ENV: 'production',
    DATABASE_URL: 'mysql://resource_test@127.0.0.1/community_connect',
    RESOURCE_MANAGEMENT_ENABLED: 'true',
    PROD_RESOURCE_READ_ENABLED: 'true',
    PROD_COMMUNITY_READ_ENABLED: 'true',
    RESOURCE_DIRECT_PUBLISH_ENABLED: 'true',
    PROD_AID_REGISTRATION_ENABLED: 'true',
    MUTUAL_AID_WHOLE_PACKAGE_ENABLED: 'false',
    RESOURCE_MULTI_ITEM_ENABLED: 'true',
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
  const { createResourceRouter } = await import('../../src/modules/resources/routes.js');
  const { errorHandler } = await import('../../src/middlewares/error-handler.js');
  const { mutualAidDirectoryRouter } = await import('../../src/routes/mutual-aid-directory.routes.js');
  const { disconnectPrisma, getPrismaClient } = await import('../../src/config/prisma.js');
  const db = getPrismaClient();
  const packageTable = t.mock.fn(async () => [{n: 1n}]);
  Object.assign(db, {$queryRaw: packageTable});
  t.after(disconnectPrisma);
  const app = express();
  process.env.PROD_RESOURCE_PUBLICATION_ENABLED = 'false';
  app.use('/disabled', createResourceRouter());
  process.env.PROD_RESOURCE_PUBLICATION_ENABLED = 'true';
  app.use('/enabled', createResourceRouter());
  app.use(mutualAidDirectoryRouter);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const request = { method: 'POST', signal: AbortSignal.timeout(5000) };
  assert.equal((await fetch(`${base}/disabled/resources/1/cancel`, request)).status, 404);
  assert.equal((await fetch(`${base}/disabled/resources/1/publish`, request)).status, 404);
  assert.equal((await fetch(`${base}/enabled/resources/1/publish`, request)).status, 401);
  const unauthorized = await fetch(`${base}/enabled/resources/1/cancel`, request);
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).error.code, 'INVALID_ACCESS_TOKEN');

  async function assertFlags(resourceWrite: boolean, resourceDirectPublish: boolean, resourceMultiItem: boolean) {
    const response = await fetch(`${base}/mutual-aid/availability`);
    assert.equal(response.status, 200);
    const flags = await response.json();
    assert.equal(flags.resource, true);
    assert.equal(flags.resourceWrite, resourceWrite);
    assert.equal(flags.resourceDirectPublish, resourceDirectPublish);
    assert.equal(flags.resourceMultiItem, resourceMultiItem);
  }

  await assertFlags(true, true, false);
  process.env.MUTUAL_AID_WHOLE_PACKAGE_ENABLED = 'true';
  await assertFlags(true, true, true);
  process.env.PROD_RESOURCE_PUBLICATION_ENABLED = 'false';
  await assertFlags(false, false, false);
  assert.equal(packageTable.mock.callCount(), 1);

  process.env.NODE_ENV = 'development';
  process.env.RESOURCE_DIRECT_PUBLISH_ENABLED = 'false';
  await assertFlags(true, false, true);
});
