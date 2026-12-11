import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { io as connect, type Socket } from 'socket.io-client';
import { assertAuthTestEnvironment } from '../../src/scripts/auth-test.config.js';
import { createAuthTestIdentity, createPendingTestAccount } from '../../src/scripts/auth-test.helpers.js';
import { getPrismaClient, disconnectPrisma } from '../../src/config/prisma.js';
import { getAllowedOrigins } from '../../src/config/allowed-origins.js';
import { app } from '../../src/app.js';
import { attachSocketServer } from '../../src/sockets/index.js';

// Opt-in QA against loopback MySQL. The test never sends email.
assertAuthTestEnvironment();
// Satisfy the MFA config check so the request reaches the live role check.
// The isolated QA process blocks the provider network calls before any send.
Object.assign(process.env, {
  ADMIN_MFA_ENABLED: 'true',
  MFA_ACTIVE_KEY_ID: 'qa',
  MFA_KEYS_JSON: JSON.stringify({ qa: randomBytes(32).toString('hex') }),
  ADMIN_MFA_EMAIL: 'local-acceptance-qa@gmail.com',
  EMAIL_PROVIDER: 'GMAIL_API',
  GMAIL_CLIENT_ID: 'local-qa',
  GMAIL_CLIENT_SECRET: 'local-qa',
  GMAIL_REFRESH_TOKEN: 'local-qa',
  GMAIL_SENDER_EMAIL: 'local-acceptance-qa@example.invalid',
});
const fetchLoopback = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') {
    return Promise.reject(new Error('Network requests outside Local QA are disabled'));
  }
  return fetchLoopback(input, init);
};
const db = getPrismaClient();
const ids: bigint[] = [];
const sockets: Socket[] = [];
const server = createServer(app);
const realtime = attachSocketServer(server);
const origin = [...getAllowedOrigins()].find(value => new URL(value).hostname === 'localhost'
  || new URL(value).hostname === '127.0.0.1');
assert.ok(origin, 'Local browser origin must be configured');

function nextEvent(socket: Socket, event: string) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, received);
      reject(new Error(`Timed out waiting for ${event}`));
    }, 12_000);
    function received() {
      clearTimeout(timer);
      resolve();
    }
    socket.once(event, received);
  });
}

async function main() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;

  async function request(path: string, expected: number, options: {
    token?: string; body?: object; method?: string; cookie?: string;
  } = {}) {
    const headers = new Headers({ Origin: origin, 'X-CC-Auth': '1' });
    if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
    if (options.cookie) headers.set('Cookie', options.cookie);
    if (options.body) headers.set('Content-Type', 'application/json');
    const response = await fetch(base + '/api/v1' + path, {
      method: options.method ?? (options.body ? 'POST' : 'GET'),
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(10_000),
    });
    const data = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, `${path} (${data?.error?.code ?? 'response'})`);
    return { data, headers: response.headers };
  }

  async function account(label: string) {
    const credentials = createAuthTestIdentity();
    const fixture = await createPendingTestAccount(credentials, `QA ${label}`);
    ids.push(fixture.userId);
    console.log(`Created Local QA account ${fixture.userId}`);
    await request('/auth/verify-email', 200, { body: { token: fixture.verification.token } });
    const login = { ...credentials, platform: 'WEB', rememberMe: false };
    const { data, headers } = await request('/auth/login', 200, { body: login });
    assert.equal(data.user.id, String(fixture.userId));
    assert.deepEqual(data.user.roles, ['USER']);
    const cookie = headers.get('set-cookie');
    assert.ok(cookie?.includes('HttpOnly'));
    return { id: data.user.id as string, token: data.accessToken as string, cookie: cookie!.split(';')[0]!, login };
  }

  async function subscribe(path: string, token: string, transport: 'websocket' | 'polling', initialEvent?: string) {
    const socket = connect(base + path, {
      auth: { token },
      transports: [transport],
      reconnection: false,
      autoConnect: false,
      forceNew: true,
    });
    sockets.push(socket);
    const ready = nextEvent(socket, 'connect');
    const initialized = initialEvent ? nextEvent(socket, initialEvent) : Promise.resolve();
    socket.connect();
    await Promise.all([ready, initialized]);
    assert.equal(socket.io.engine.transport.name, transport);
    return socket;
  }

  const alice = await account('A');
  const bob = await account('B');
  console.log('PASS verify-email, USER login and HttpOnly sessions');

  const admin = await request('/auth/mfa/login', 401, { body: alice.login });
  assert.equal(admin.headers.has('set-cookie'), false);
  await request('/admin/dashboard/overview', 403, alice);
  await request('/admin/users/list', 403, alice);
  console.log('PASS USER denied ADMIN login, dashboard and user directory');

  for (const path of [
    '/me/support/requests', '/me/support/pledges', '/me/resources',
    '/me/resource-requests', '/me/volunteer-registrations',
  ]) {
    const { data } = await request(path, 200, alice);
    assert.deepEqual(data.items, []);
  }
  console.log('PASS all five authenticated activity lists for a new USER');

  await request('/me/profile', 200, {
    token: bob.token, method: 'PATCH', body: { profileVisibility: 'PUBLIC' },
  });
  const notice = await subscribe('/notifications', bob.token, 'polling', 'notifications:changed');
  const unread = await request('/me/notifications/unread-count', 200, bob);
  const invite = { userId: bob.id, action: 'SEND', expectedVersion: null };
  const pushed = nextEvent(notice, 'notifications:changed');
  const [friendship] = await Promise.all([
    request('/me/friendship-actions', 200, { token: alice.token, body: invite }), pushed,
  ]);
  const notifications = await request('/me/notifications', 200, bob);
  const invitation = notifications.data.items.find((item: { type: string }) => item.type === 'FRIEND_REQUEST');
  assert.ok(invitation);
  const after = await request('/me/notifications/unread-count', 200, bob);
  assert.notDeepEqual(after.data, unread.data);
  await request(`/me/notifications/${invitation.id}/read`, 204, { method: 'PATCH', token: bob.token });
  const read = await request('/me/notifications/unread-count', 200, bob);
  assert.deepEqual(read.data, unread.data);
  await request('/me/friendship-actions', 200, {
    token: bob.token,
    body: { userId: alice.id, action: 'ACCEPT', expectedVersion: friendship.data.version },
  });
  console.log('PASS friend acceptance and recipient notification over Socket.IO polling');

  await subscribe('/messenger', alice.token, 'websocket');
  const incoming = await subscribe('/messenger', bob.token, 'websocket');
  const chat = await request('/messenger/conversations/direct', 201, {
    token: alice.token, body: { userId: bob.id },
  });
  const conversationId = chat.data.conversation.conversationId;
  assert.match(conversationId, /^[1-9]\d*$/);
  const messages = `/messenger/conversations/${conversationId}/messages`;
  const content = 'Private message from Local acceptance QA';
  const changed = nextEvent(incoming, 'messenger:changed');
  const [sent] = await Promise.all([
    request(messages, 201, { token: alice.token, body: { content } }), changed,
  ]);
  const history = await request(messages, 200, bob);
  assert.ok(history.data.items.some((item: { id: string; content: string }) =>
    item.id === sent.data.id && item.content === content));
  console.log('PASS recipient received Messenger event over WebSocket and read the sent message');

  const areas = await request('/mutual-aid/areas', 200);
  const supportCategories = await request('/support/categories', 200);
  const resourceCategories = await request('/resources/categories', 200);
  const areaId = areas.data[0]?.id;
  assert.ok(areaId && supportCategories.data[0]?.id && resourceCategories.data[0]?.id);
  const label = 'Local QA · Test item';
  const support = await request('/support/requests/complete', 201, {
    token: alice.token,
    body: {
      title: label, description: 'Local acceptance fixture', categoryId: supportCategories.data[0].id,
      areaId, items: [{ name: label, quantity: '2', unit: 'unit' }], publish: true,
    },
  });
  assert.equal(support.data.workflowVersion, 2);
  const aidPath = `/support/requests/${support.data.id}`;
  const publicSupport = await request(aidPath, 200, bob);
  const itemId = publicSupport.data.items[0].id;
  const aidForm = {
    introduction: 'Local QA participant', reason: 'Acceptance workflow fixture', areaId,
    items: [{ itemId, quantity: '1' }],
  };
  await request(aidPath + '/v2/registrations', 403, { token: alice.token, body: aidForm });
  const registration = await request(aidPath + '/v2/registrations', 201, { token: bob.token, body: aidForm });
  await request(aidPath + '/v2/registrations', 409, { token: bob.token, body: aidForm });
  const reviewPath = `/support/pledges/${registration.data.id}/v2/review`;
  await request(reviewPath, 403, { token: bob.token, body: { decision: 'APPROVED' } });
  await request(reviewPath, 200, { token: alice.token, body: { decision: 'APPROVED' } });
  await request(aidPath + '/withdraw', 409, { token: alice.token, method: 'POST' });
  await request(reviewPath, 200, { token: bob.token, body: { decision: 'CANCELLED' } });
  await request(aidPath + '/withdraw', 404, { token: bob.token, method: 'POST' });
  const withdrawn = await request(aidPath + '/withdraw', 200, { token: alice.token, method: 'POST' });
  assert.equal(withdrawn.data.status, 'CANCELLED');
  await request(aidPath, 404, bob);
  console.log('PASS V2 support publish, self/duplicate registration rules, owner approval and safe withdrawal');

  const donation = await request('/resources', 201, {
    token: alice.token,
    body: { name: label, categoryId: resourceCategories.data[0].id, areaId, quantity: '2', unit: 'unit' },
  });
  const resourcePath = `/resources/${donation.data.id}`;
  await request(resourcePath, 404, bob);
  const draft = await request('/me' + resourcePath, 200, alice);
  assert.equal(draft.data.canPublish, true);
  await request('/me' + resourcePath, 404, bob);
  await request(resourcePath + '/publish', 404, { token: bob.token, method: 'POST' });
  await request(resourcePath + '/publish', 200, { token: alice.token, method: 'POST' });
  const published = await request('/me' + resourcePath, 200, alice);
  assert.equal(published.data.canPublish, false);
  const publicResource = await request(resourcePath, 200, bob);
  assert.equal(publicResource.data.workflowVersion, 2);
  await request(resourcePath + '/cancel', 404, { token: bob.token, method: 'POST' });
  const receiving = await request(resourcePath + '/v2/registrations', 201, {
    token: bob.token,
    body: { ...aidForm, items: [{ itemId: publicResource.data.items[0].id, quantity: '1' }] },
  });
  await request(resourcePath + '/cancel', 409, { token: alice.token, method: 'POST' });
  await request(`/resource-requests/${receiving.data.id}/v2/review`, 200, {
    token: alice.token, body: { decision: 'REJECTED' },
  });
  const cancelled = await request(resourcePath + '/cancel', 200, { token: alice.token, method: 'POST' });
  assert.equal(cancelled.data.status, 'CANCELLED');
  await request(resourcePath, 404, bob);
  console.log('PASS V2 resource publish, registration review, owner-only cancellation and public visibility');

  const categories = await request('/post-categories', 200);
  const categoryId = categories.data.items[0]?.id;
  assert.ok(categoryId);
  const post = await request('/posts', 201, {
    token: alice.token, body: { categoryId, title: 'Local QA feed', content: 'Local acceptance fixture' },
  });
  const postPath = `/posts/${post.data.id}`;
  const ownPostPath = `/me${postPath}`;
  await request(postPath, 200, bob);
  await request(ownPostPath, 404, { token: bob.token, method: 'PATCH', body: { title: 'Unauthorized edit' } });
  await request(ownPostPath, 404, { token: bob.token, method: 'DELETE' });
  const edited = await request(ownPostPath, 200, {
    token: alice.token, method: 'PATCH', body: { title: 'Local QA feed updated' },
  });
  assert.equal(edited.data.title, 'Local QA feed updated');
  const comment = await request(postPath + '/comments', 201, {
    token: bob.token, body: { content: 'Local QA comment' },
  });
  const commentPath = `${postPath}/comments/${comment.data.id}`;
  await request(commentPath, 404, { token: alice.token, method: 'PATCH', body: { content: 'Unauthorized edit' } });
  await request(commentPath, 204, { token: bob.token, method: 'DELETE' });
  await request(ownPostPath, 204, { token: alice.token, method: 'DELETE' });
  await request(postPath, 404, bob);
  console.log('PASS feed publication, cross-account ownership, comment and post removal');

  const refresh = await request('/auth/refresh', 200, { body: {}, cookie: alice.cookie });
  const refreshedCookie = refresh.headers.get('set-cookie');
  assert.ok(refreshedCookie?.includes('HttpOnly'));
  const nextCookie = refreshedCookie.split(';')[0];
  assert.ok(nextCookie && nextCookie !== alice.cookie, 'Refresh must rotate the session cookie');
  assert.ok(typeof refresh.data.accessToken === 'string');
  await request('/auth/me', 200, { token: refresh.data.accessToken });
  await request('/auth/logout', 204, { body: {}, cookie: nextCookie, token: refresh.data.accessToken });
  await request('/auth/me', 401, { token: refresh.data.accessToken });
  console.log('PASS refresh rotates the HttpOnly cookie and logout invalidates the refreshed session');
}

async function cleanup() {
  for (const socket of sockets) socket.disconnect();
  await realtime.close();
  if (!ids.length) return;
  const accounts = { in: ids };
  const now = new Date();
  // Suspend first, so a later foreign key problem cannot leave a usable QA account.
  await db.$transaction([
    db.users.updateMany({ where: { id: accounts }, data: { status: 'SUSPENDED', deleted_at: now } }),
    db.user_sessions.updateMany({ where: { user_id: accounts, revoked_at: null }, data: { revoked_at: now } }),
    db.auth_tokens.updateMany({ where: { user_id: accounts, used_at: null, revoked_at: null }, data: { revoked_at: now } }),
    db.user_profiles.updateMany({ where: { user_id: accounts }, data: { profile_visibility: 'PRIVATE' } }),
  ]);
  await db.$transaction(async tx => {
    await tx.posts.updateMany({ where: { author_id: accounts, deleted_at: null }, data: { deleted_at: now } });
    const aid = { requester_id: accounts, title: 'Local QA · Test item' };
    const resources = { donor_id: accounts, name: 'Local QA · Test item' };
    await tx.support_pledges.updateMany({
      where:{ pledger_id:accounts, support_requests:aid, status:{in:['PENDING','APPROVED']} },
      data:{ status:'CANCELLED', reviewed_at:now, updated_at:now },
    });
    await tx.support_request_items.updateMany({
      where:{ support_requests:aid, quantity_reserved:{gt:0}, quantity_received:0 },
      data:{ quantity_reserved:0, updated_at:now },
    });
    await tx.support_requests.updateMany({
      where:{ ...aid, status:{in:['PENDING','APPROVED']} }, data:{ status:'CANCELLED', updated_at:now },
    });
    await tx.resource_requests.updateMany({
      where:{ requester_id:accounts, donation_resources:resources, status:{in:['PENDING','APPROVED']} },
      data:{ status:'CANCELLED', updated_at:now },
    });
    await tx.donation_resources.updateMany({
      where:{ ...resources, status:{in:['PENDING','AVAILABLE']} }, data:{ status:'CANCELLED', updated_at:now },
    });
    const pairs = await tx.direct_conversation_pairs.findMany({
      where: { user_low_id: accounts, user_high_id: accounts },
      select: { conversation_id: true },
    });
    if (pairs.length) {
      const conversationIds = { in: pairs.map(pair => pair.conversation_id) };
      await tx.messages.updateMany({
        where: { conversation_id: conversationIds, sender_id: accounts },
        data: { content: 'Local QA message removed', deleted_at: now },
      });
      await tx.conversation_members.updateMany({
        where: { conversation_id: conversationIds, user_id: accounts },
        data: { left_at: now },
      });
      await tx.conversations.updateMany({
        where: { id: conversationIds, created_by: accounts },
        data: { status: 'CLOSED' },
      });
    }
    await tx.friendships.updateMany({
      where: { user_low_id: accounts, user_high_id: accounts },
      data: { status: 'REMOVED', responded_at: now },
    });
    await tx.notifications.updateMany({ where: { user_id: accounts, read_at: null }, data: { read_at: now } });
  });
  assert.equal(await db.user_sessions.count({ where: { user_id: accounts, revoked_at: null } }), 0);
  console.log(`QA cleanup verified for disabled user IDs ${ids.join(', ')}. Authentication audit retained.`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Local QA failed');
  process.exitCode = 1;
} finally {
  try {
    await cleanup();
  } finally {
    await disconnectPrisma();
  }
}
