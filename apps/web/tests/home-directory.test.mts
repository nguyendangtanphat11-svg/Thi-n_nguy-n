import assert from 'node:assert/strict';
import test from 'node:test';
import {loadHomeDirectory} from '../src/pages/home/home-directory.ts';

test('home continues past test records and keeps the first official entry per ID', async () => {
  const calls: Array<string | null> = [];
  const official = {id: '32', name: 'Published campaign', isTest: false};
  const other = {id: '28', name: 'Second published campaign', isTest: false};
  const result = await loadHomeDirectory(async cursor => {
    calls.push(cursor);
    if (cursor === null) return {items: [{id: '45', isTest: true}], nextCursor: '45'};
    if (cursor === '45') return {items: [official], nextCursor: '30'};
    return {items: [{...official, name: 'Repeated campaign'}, other], nextCursor: null};
  }, 2);

  assert.deepEqual(calls, [null, '45', '30']);
  assert.deepEqual(result.items, [official, other]);
});

test('home stops when the directory repeats a cursor', async () => {
  let calls = 0;
  await assert.rejects(loadHomeDirectory(async () => {
    calls++;
    return {items: [], nextCursor: '42'};
  }, 3), /Invalid public directory cursor/);
  assert.equal(calls, 2);
});
