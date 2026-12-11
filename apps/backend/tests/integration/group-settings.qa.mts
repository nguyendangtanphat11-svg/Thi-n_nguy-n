import assert from 'node:assert/strict';
import { once } from 'node:events';
import { app } from '../../src/app.js';
import { getAllowedOrigins } from '../../src/config/allowed-origins.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/prisma.js';
import { assertAuthTestEnvironment } from '../../src/scripts/auth-test.config.js';
import { createAuthTestIdentity, createPendingTestAccount } from '../../src/scripts/auth-test.helpers.js';

// Force Production group permissions only inside this process, against Local MySQL.
assertAuthTestEnvironment();
const db = getPrismaClient();
const userIds: bigint[] = [];
const groupFlags = {
  GROUP_MANAGEMENT_ENABLED: 'true',
  PROD_COMMUNITY_READ_ENABLED: 'true',
  PROD_GROUP_ADMIN_ENABLED: 'true',
  PROD_GROUP_MEMBERSHIP_ENABLED: 'true',
};
const envKeys = ['NODE_ENV', 'AUTH_ALLOWED_ORIGINS', 'COOKIE_SECURE', ...Object.keys(groupFlags)];
const originalEnvironment = new Map(envKeys.map(key => [key, process.env[key]]));
const origin = [...getAllowedOrigins()].find(value => ['localhost', '127.0.0.1'].includes(new URL(value).hostname));
assert.ok(origin, 'Local browser origin must be configured');
const server = app.listen(0, '127.0.0.1');
let qaGroup: { id: bigint; owner_id: bigint } | undefined;

try {
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api/v1`;
  async function request(
    path: string, expected: number,
    { method = 'GET', token, body }: { method?: string; token?: string; body?: object } = {},
  ) {
    const requestOrigin = process.env.NODE_ENV === 'production' ? 'https://local-group-qa.example.invalid' : origin!;
    const headers = new Headers({ Origin: requestOrigin, 'X-CC-Auth': '1' });
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (body) headers.set('Content-Type', 'application/json');
    const response = await fetch(base + path, {
      method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12_000),
    });
    const data = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, `${method} ${path} (${data?.error?.code ?? 'response'})`);
    return data;
  }

  async function account(label: string) {
    const fixture = await createPendingTestAccount(createAuthTestIdentity(), `Local group QA ${label}`);
    userIds.push(fixture.userId);
    await request('/auth/verify-email', 200, { method: 'POST', body: { token: fixture.verification.token } });
    const login = await request('/auth/login', 200, {
      method: 'POST', body: { ...fixture.identity, platform: 'WEB', rememberMe: false },
    });
    assert.deepEqual(login.user.roles, ['USER']);
    return { id: fixture.userId, accessToken: login.accessToken as string };
  }

  const owner = await account('owner');
  const other = await account('outside the group');
  Object.assign(process.env, groupFlags, {
    NODE_ENV: 'production',
    AUTH_ALLOWED_ORIGINS: 'https://local-group-qa.example.invalid',
    COOKIE_SECURE: 'true',
  });
  const ownerAuth = { token: owner.accessToken };
  const otherAuth = { token: other.accessToken };
  const categories = await request('/groups/categories', 200, ownerAuth);
  assert.ok(categories[0]?.id, 'An active Local category is required');
  const name = 'Local group settings QA';
  const draft = { name, categoryId: categories[0].id, visibility: 'PRIVATE' };
  await request('/groups', 400, { ...ownerAuth, method: 'POST', body: { ...draft, joinPolicy: 'DIRECT' } });
  const created = await request('/groups', 201, { ...ownerAuth, method: 'POST', body: draft });
  qaGroup = { id: BigInt(created.id), owner_id: owner.id };
  const path = `/groups/${created.id}`;
  const description = 'Saved through the group information form';
  const update = { method: 'PATCH', body: { description } };
  await request(path, 401, update);
  await request(path, 403, { ...otherAuth, ...update });
  process.env.PROD_GROUP_ADMIN_ENABLED = 'false';
  await request(path, 503, { ...ownerAuth, ...update });
  process.env.PROD_GROUP_ADMIN_ENABLED = 'true';
  assert.equal((await request(path, 200, ownerAuth)).description, null);
  assert.equal((await request(path, 200, { ...ownerAuth, ...update })).description, description);

  const settings = `${path}/settings`;
  await request(settings, 400, { ...ownerAuth, method: 'PATCH', body: { joinPolicy: 'DIRECT' } });
  await request(settings, 200, { ...ownerAuth, method: 'PATCH', body: { postPolicy: 'DIRECT' } });
  assert.equal((await request(path, 200, ownerAuth)).postPolicy, 'DIRECT');

  const rules = `${path}/rules`;
  const rule = { title: 'Respect others', content: 'Write in a constructive way', sortOrder: 0 };
  await request(rules, 403, { ...otherAuth, method: 'POST', body: rule });
  const saved = await request(rules, 201, { ...ownerAuth, method: 'POST', body: rule });
  await request(`${rules}/${saved.id}`, 200, { ...ownerAuth, method: 'PATCH', body: { sortOrder: 3 } });
  assert.equal((await request(rules, 200, ownerAuth))[0].sortOrder, 3);
  await request(`${rules}/${saved.id}`, 204, { ...ownerAuth, method: 'DELETE' });
  assert.deepEqual(await request(rules, 200, ownerAuth), []);

  await request(path, 204, { ...ownerAuth, method: 'DELETE' });
  assert.equal(await db.community_groups.count({ where: qaGroup }), 0);
  console.log('PASS group creation, information, policy, rules, permissions, feature flag and cleanup in Production mode on Local MySQL');
} finally {
  for (const [key, value] of originalEnvironment) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    const now = new Date();
    const ids = { in: userIds };
    await db.$transaction([
      db.users.updateMany({ where: { id: ids }, data: { status: 'SUSPENDED', deleted_at: now } }),
      db.user_sessions.updateMany({ where: { user_id: ids, revoked_at: null }, data: { revoked_at: now } }),
      db.auth_tokens.updateMany({ where: { user_id: ids, used_at: null, revoked_at: null }, data: { revoked_at: now } }),
      db.user_profiles.updateMany({ where: { user_id: ids }, data: { profile_visibility: 'PRIVATE' } }),
    ]);
    if (qaGroup) {
      await db.$transaction(async tx => {
        const found = await tx.community_groups.findFirst({ where: qaGroup, select: { id: true } });
        if (!found) return;
        await tx.group_rules.deleteMany({ where: { group_id: found.id } });
        await tx.group_members.deleteMany({ where: { group_id: found.id } });
        await tx.group_moderation_logs.deleteMany({ where: { group_id: found.id } });
        await tx.community_groups.deleteMany({ where: qaGroup });
      });
    }
    assert.equal(await db.user_sessions.count({ where: { user_id: ids, revoked_at: null } }), 0);
    console.log(`Cleaned Local group QA for ${userIds.length} accounts`);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await disconnectPrisma();
  }
}
