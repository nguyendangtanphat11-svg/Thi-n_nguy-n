import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import type { Prisma } from '../../src/generated/prisma/client.js';

test('Production only lists current organizations and excludes Local fixtures even with the legacy setting', async t => {
  const configuration = {
    NODE_ENV: 'production',
    DATABASE_URL: 'mysql://directory_test@127.0.0.1/community_connect',
    ORGANIZATION_PUBLIC_DIRECTORY_ENABLED: 'true',
    PROD_DEMO_ORGANIZATION_ID: '65',
  };
  const prior = Object.fromEntries(Object.keys(configuration).map(key => [key, process.env[key]]));
  Object.assign(process.env, configuration);
  t.after(() => {
    for (const [key, value] of Object.entries(prior)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const { app } = await import('../../src/app.js');
  const { disconnectPrisma, getPrismaClient } = await import('../../src/config/prisma.js');
  const client = getPrismaClient();
  t.after(disconnectPrisma);
  const now = Date.now();
  const row = (id: bigint, note: string, expires: number) => ({
    id,
    name: `Organization ${id}`,
    description: null,
    created_at: new Date(now - 60_000),
    area_id: 1n,
    logo_id: null,
    cover_id: null,
    organization_verifications: [{
      status: 'APPROVED',
      reviewed_at: new Date(now - 60_000),
      expires_at: new Date(expires),
      review_note: note,
    }],
    media_files_organizations_logo_idTomedia_files: null,
    media_files_organizations_cover_idTomedia_files: null,
  });
  const demo = row(65n, 'LOCAL_DEVELOPMENT_TEST', now + 60_000);
  const verified = row(1n, 'PRODUCTION_INDEPENDENT_REVIEW', now + 60_000);
  const candidates = [demo, ...Array.from({ length: 63 }, (_, index) =>
    row(BigInt(64 - index), 'PRODUCTION_INDEPENDENT_REVIEW', now - 1000)), verified];
  Object.assign(client.organizations, {
    findMany: async (query: Prisma.organizationsFindManyArgs) => {
      const id = query.where?.id as { lt?: bigint } | undefined;
      return candidates.filter(item => id?.lt === undefined || item.id < id.lt).slice(0, query.take);
    },
    findFirst: async (query: Prisma.organizationsFindFirstArgs) =>
      candidates.find(item => item.id === query.where?.id) ?? null,
  });
  const campaign = (id: bigint, organization: typeof verified, note: string, expires: number) => ({
    id, title: `Campaign ${id}`, status: 'ACTIVE',
    description: 'Publication fixture', goal: 'Publication fixture',
    organization_id: organization.id, area_id: organization.area_id, organizations: organization,
    starts_at: new Date(now - 60_000), ends_at: new Date(now + 60_000),
    campaign_contribution_config: null, campaign_categories: { name: 'QA' },
    campaign_verifications: [{ status: 'APPROVED', reviewed_at: new Date(now - 30_000),
      expires_at: new Date(expires), review_note: note }],
  });
  Object.assign(client.campaigns, {
    findMany: async () => [
      campaign(4n, demo, 'ORGANIZATION_DIRECT_PRODUCTION', now + 60_000),
      campaign(3n, verified, 'LOCAL_DEVELOPMENT_TEST', now + 60_000),
      campaign(2n, verified, 'ORGANIZATION_DIRECT_PRODUCTION', now - 1000),
      campaign(1n, verified, 'ORGANIZATION_DIRECT_PRODUCTION', now + 60_000),
    ],
  });

  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = `http://127.0.0.1:${address.port}/api/v1/public/organizations`;
  const listing = await fetch(url);
  assert.equal(listing.status, 200);
  assert.deepEqual((await listing.json()).items.map((item: { id: string }) => item.id), ['1']);
  assert.equal((await fetch(`${url}/65`)).status, 404);
  const campaigns = await fetch(`http://127.0.0.1:${address.port}/api/v1/public/campaigns`);
  assert.equal(campaigns.status, 200);
  assert.deepEqual((await campaigns.json()).items.map((item: { id: string }) => item.id), ['1']);
});
