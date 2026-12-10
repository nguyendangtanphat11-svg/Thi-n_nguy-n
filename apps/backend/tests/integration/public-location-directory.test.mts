import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';

test('Production location routes expose only current, consented public institutions at area precision', async t => {
  const config = {
    NODE_ENV: 'production',
    DATABASE_URL: 'mysql://location_test@127.0.0.1/community_connect',
    PROD_COMMUNITY_READ_ENABLED: 'true',
    RESOURCE_MULTI_ITEM_ENABLED: 'false',
  };
  const prior = new Map(Object.keys(config).map(key => [key, process.env[key]]));
  Object.assign(process.env, config);
  t.after(() => {
    for (const [key,value] of prior) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });
  const { app } = await import('../../src/app.js');
  const { getPrismaClient, disconnectPrisma } = await import('../../src/config/prisma.js');
  t.after(disconnectPrisma);
  const db = getPrismaClient();
  const now = Date.now();
  const updatedAt = new Date(now - 60_000);
  const verifiedUntil = new Date(now + 60_000).toISOString();
  const addressText = 'Private fixture address';
  const organization = {
    id: 10n, status: 'APPROVED', area_id: 6n, name: 'Fixture organization',
    organization_verifications: [{
      id: 11n, status: 'APPROVED', reviewed_by: 3n, reviewed_at: updatedAt,
      expires_at: new Date(now + 120_000), review_note: 'PRODUCTION_INDEPENDENT_REVIEW',
    }],
  };
  const rows = [1n, 2n, 3n].map(id => ({
    id, category_id: 5n, area_id: 6n, organization_id: 10n, created_by: 4n,
    name: 'Fixture institution', address: addressText, latitude: 10.25, longitude: 106.5,
    status: 'VERIFIED', updated_at: updatedAt,
    location_categories: { name: 'Category', is_active: true },
    administrative_areas: { name: 'Area', is_active: true },
    organizations: id === 2n ? {
      ...organization, organization_verifications: [{
        ...organization.organization_verifications[0], review_note: 'LOCAL_DEVELOPMENT_TEST',
      }],
    } : organization,
    location_verifications: [{
      id: 12n, status: 'VERIFIED', reviewed_by: 7n, reviewed_at: updatedAt,
      expires_at: new Date(verifiedUntil),
    }],
    location_suggestions: [{
      id: 13n, submitted_by: 4n, category_id: 5n, reviewed_by: 8n, status: 'APPROVED',
      proposed_data: { name: 'Fixture institution', areaId: '6', publicInstitution: true },
    }],
    location_reports: [],
  }));
  const findAudit = ({where}: {where: {entity_id: bigint; action: string}}) => {
    const snapshot = createHash('sha256').update(JSON.stringify({
      locationId: String(where.entity_id), organizationId: '10', organizationVerificationId: '11',
      categoryId: '5', areaId: '6', name: 'Fixture institution', address: addressText,
      latitude: '10.250000', longitude: '106.500000', updatedAt: updatedAt.toISOString(),
    })).digest('hex');
    if (where.action === 'LOCATION_VERIFIED') return {
      id: 14n, actor_id: 7n, details: {
        suggestionId: '13', verificationId: '12', organizationId: '10', organizationVerificationId: '11',
        publicInstitutionConfirmed: true, organizationAssociationReviewed: true,
        officialSourceReviewed: true, noResidentialOrSensitiveLocation: true,
        snapshot, expiresAt: verifiedUntil, publicationStatus: 'NOT_PUBLISHED',
      },
    };
    return { actor_id: 9n, details: {
      verificationAuditId: '14', verificationId: '12', verifiedUpdatedAt: updatedAt.toISOString(),
      snapshot, publicationSafetyReviewed: true, publicDirectoryConsentConfirmed: where.entity_id !== 3n,
    } };
  };
  Object.assign(db.location_categories, {
    findMany: async () => [{ id: 5n, name: 'Category', description: null }],
  });
  Object.assign(db, {
    $transaction: (work: (tx: unknown) => unknown, options: {isolationLevel: string}) => {
      assert.equal(options.isolationLevel, 'RepeatableRead');
      return work({
        locations: { findMany: async () => rows, findFirst: async ({where}: {where: {id: bigint}}) =>
          rows.find(row => row.id === where.id) },
        audit_logs: { findFirst: async (query: Parameters<typeof findAudit>[0]) => findAudit(query) },
      });
    },
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const root = `http://127.0.0.1:${address.port}/api/v1`;
  const category = await fetch(root + '/location-categories');
  assert.equal(category.status, 200);
  const list = await fetch(root + '/locations');
  assert.equal(list.status, 200);
  const result = await list.json();
  const safe = { id: '1', name: 'Fixture institution', categoryId: '5', categoryName: 'Category',
    areaId: '6', areaName: 'Area', organizationId: '10', organizationName: 'Fixture organization',
    status: 'VERIFIED', verifiedUntil, locationPrecision: 'AREA_ONLY' };
  assert.deepEqual(result, {items: [safe], nextCursor: null});
  assert.deepEqual(await fetch(root + '/locations/1').then(res => res.json()), safe);
  assert.equal((await fetch(root + '/locations/2')).status, 404);
  assert.equal((await fetch(root + '/locations/3')).status, 404);
  assert.equal((await fetch(root + '/locations/1/reports', {method: 'POST'})).status, 404);
  assert.equal((await fetch(root + '/admin/locations/1/publish', {method: 'POST'})).status, 404);
  const flags = await fetch(root + '/mutual-aid/availability').then(res => res.json());
  assert.equal(flags.publicLocationCategories, true);
  assert.equal(flags.locationCommunityWrite, false);
});
