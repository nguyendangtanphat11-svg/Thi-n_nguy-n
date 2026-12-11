import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';

test('Production draft branding mounts authenticated routes when the corresponding R2 capabilities are configured', async t => {
  const config = {
    NODE_ENV: 'production',
    DATABASE_URL: 'mysql://branding_test@127.0.0.1/community_connect',
    ORGANIZATION_MANAGEMENT_ENABLED: 'true',
    PROD_ORGANIZATION_API_ENABLED: 'true',
    PROD_ORGANIZATION_TRANSACTION_ENABLED: 'true',
    PROD_ORGANIZATION_DRAFT_ENABLED: 'true',
    PROD_R2_READ_ENABLED: 'true',
    PROD_R2_WRITE_ENABLED: 'true',
    PROD_MEDIA_UPLOAD_ENABLED: 'true',
    R2_ACCOUNT_ID: '0'.repeat(32),
    R2_BUCKET_NAME: 'isolated-qa',
    R2_ACCESS_KEY_ID: 'test-read',
    R2_SECRET_ACCESS_KEY: 'test-read-secret',
    R2_WRITE_ACCESS_KEY_ID: 'test-write',
    R2_WRITE_SECRET_ACCESS_KEY: 'test-write-secret',
  };
  const previous = new Map(Object.keys(config).map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, config);
  const { createOrganizationRouter } = await import('../../src/modules/organizations/organization.routes.js');
  const { organizationBrandingCapabilities } = await import('../../src/modules/organizations/organization-http.config.js');
  const { errorHandler } = await import('../../src/middlewares/error-handler.js');
  const app = express();
  assert.deepEqual(organizationBrandingCapabilities(), { read: true, write: true });
  app.use('/enabled', createOrganizationRouter());

  process.env.R2_WRITE_SECRET_ACCESS_KEY = '';
  assert.deepEqual(organizationBrandingCapabilities(), { read: true, write: false });
  app.use('/read-only', createOrganizationRouter());

  Object.assign(process.env, config, { R2_ACCOUNT_ID: 'invalid' });
  assert.deepEqual(organizationBrandingCapabilities(), { read: false, write: false });
  app.use('/invalid-r2', createOrganizationRouter());

  Object.assign(process.env, config, { PROD_ORGANIZATION_DRAFT_ENABLED: 'false' });
  assert.deepEqual(organizationBrandingCapabilities(), { read: false, write: false });
  app.use('/no-draft', createOrganizationRouter());

  Object.assign(process.env, config);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const organization = '/me/organizations';
  const slot = organization + '/1/branding/logo';
  const request = (path: string, method = 'GET') =>
    fetch(base + path, { method, signal: AbortSignal.timeout(5000) });

  assert.equal((await request('/enabled' + organization + '/branding-capability')).status, 401);
  assert.equal((await request('/enabled' + slot)).status, 401);
  assert.equal((await request('/enabled' + slot, 'PATCH')).status, 401);
  assert.equal((await request('/read-only' + slot)).status, 401);
  assert.equal((await request('/read-only' + slot, 'PATCH')).status, 404);
  assert.equal((await request('/invalid-r2' + slot)).status, 404);
  assert.equal((await request('/no-draft' + slot, 'PATCH')).status, 404);
});
