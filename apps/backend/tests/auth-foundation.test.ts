import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { randomBytes, createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { getAuthConfig } from '../src/config/auth.js';
import { hashPassword, verifyPassword } from '../src/modules/auth/password.service.js';
import { signAccessToken, verifyAccessToken, generateRefreshToken, hashRefreshToken } from '../src/modules/auth/token.service.js';

// Temporary, in-memory test key. Never use for a deployed server.
const config = getAuthConfig({ JWT_SECRET: randomBytes(64).toString('hex') });
const identity = { userId: '1024', sessionId: '501' };

test('Argon2id: hash, verify, random salt and length validation', async () => {
  const password = 'Example test passphrase 123!';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.ok(first.startsWith('$argon2id$'));
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword('incorrect password', first), false);
  await assert.rejects(() => hashPassword('short'));
  await assert.rejects(() => hashPassword('a'.repeat(129)));
});

test('JWT: valid claims and 900-second lifetime', () => {
  const claims = verifyAccessToken(signAccessToken(identity, config), config);
  assert.equal(claims.sub, identity.userId);
  assert.equal(claims.sid, identity.sessionId);
  assert.equal(claims.exp - claims.iat, 900);
});

test('JWT: reject expired, tampered, wrong issuer, audience and invalid IDs', () => {
  const token = signAccessToken(identity, config);
  const pieces = token.split('.');
  const signature = pieces[2]!;
  pieces[2] = (signature[0] === 'A' ? 'B' : 'A') + signature.slice(1);
  assert.throws(() => verifyAccessToken(pieces.join('.'), config));
  const expired = jwt.sign({ sid: '501' }, config.jwtKey, {
    algorithm: 'HS256', subject: '1024', issuer: config.issuer, audience: config.audience, expiresIn: -1,
  });
  assert.throws(() => verifyAccessToken(expired, config));
  assert.throws(() => verifyAccessToken(token, { ...config, issuer: 'wrong-issuer' }));
  assert.throws(() => verifyAccessToken(token, { ...config, audience: 'wrong-audience' }));
  assert.throws(() => signAccessToken({ userId: '0', sessionId: '501' }, config));
  const wrongAlgorithm = jwt.sign({ sid: '501' }, config.jwtKey, {
    algorithm: 'HS384', subject: '1024', issuer: config.issuer, audience: config.audience, expiresIn: 900,
  });
  assert.throws(() => verifyAccessToken(wrongAlgorithm, config));
});

test('Opaque tokens: random 256-bit values and SHA-256 hashes', () => {
  const a = generateRefreshToken();
  const b = generateRefreshToken();
  assert.equal(a.token.length, 43);
  assert.match(a.tokenHash, /^[a-f0-9]{64}$/);
  assert.notEqual(a.token, b.token);
  assert.equal(hashRefreshToken(a.token), a.tokenHash);
  assert.equal(a.tokenHash, createHash('sha256').update(a.token).digest('hex'));
  assert.throws(() => hashRefreshToken('invalid'));
});

test('Config: fail closed without a secret or production secure cookies', () => {
  assert.throws(() => getAuthConfig({}));
  assert.throws(() => getAuthConfig({ JWT_SECRET: 'weak' }));
  assert.throws(() => getAuthConfig({ JWT_SECRET: randomBytes(64).toString('hex'), NODE_ENV: 'production', COOKIE_SECURE: 'false' }));
});
