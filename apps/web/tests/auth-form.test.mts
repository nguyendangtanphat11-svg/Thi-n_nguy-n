import assert from 'node:assert/strict';
import test from 'node:test';
import { validateLoginPassword } from '../src/features/auth/auth-form.ts';

test('sign-in forms accept 128 Unicode code points without truncating supplementary characters', () => {
  assert.equal(validateLoginPassword('🔑'.repeat(128)), null);
  assert.equal(validateLoginPassword('🔑'.repeat(128) + 'a'), 'Mật khẩu quá dài.');
});

test('sign-in keeps existing short passwords and rejects empty input', () => {
  assert.equal(validateLoginPassword('existing'), null);
  assert.equal(validateLoginPassword(''), 'Vui lòng nhập mật khẩu.');
});
