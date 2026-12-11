import assert from 'node:assert/strict';
import test from 'node:test';
import { postLoginTarget } from '../src/routes/return-target.ts';

test('a member who signed in from an ADMIN link returns to the home page', () => {
  assert.equal(postLoginTarget('/admin', false), '/');
  assert.equal(postLoginTarget('/admin/users', false), '/');
  assert.equal(postLoginTarget('/registrations', false), '/registrations');
});

test('an ADMIN resumes a registered management page', () => {
  assert.equal(postLoginTarget('/admin/users', true), '/admin/users');
  assert.equal(postLoginTarget('/admin/organization-review', true), '/admin/organization-review');
  assert.equal(postLoginTarget('/admin/campaigns', true), '/admin/campaigns');
  assert.equal(postLoginTarget('/registrations', true), '/admin');
  assert.equal(postLoginTarget('https://example.invalid/admin', true), '/admin');
});
