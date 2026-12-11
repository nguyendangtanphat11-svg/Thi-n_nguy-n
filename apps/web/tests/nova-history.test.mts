import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeNovaHistory, type NovaChat } from '../src/features/community/nova-history.js';

test('a delayed Nova history response preserves the current chat and its messages', () => {
  const current: NovaChat = { id: '3', title: 'New title', messages: [
    { role: 'user', content: 'Current question' },
    { role: 'assistant', content: 'Current answer' },
  ] };
  const loaded = [
    { id: '3', title: 'Old title' },
    { id: '2', title: 'Earlier chat' },
    { id: '1', title: 'Oldest chat' },
  ];

  assert.deepEqual(mergeNovaHistory([current], loaded, new Set()), [
    current,
    { id: '2', title: 'Earlier chat', messages: [] },
    { id: '1', title: 'Oldest chat', messages: [] },
  ]);
});

test('a delayed Nova history response cannot restore a chat deleted in the meantime', () => {
  const loaded = [
    { id: '2', title: 'Deleted chat' },
    { id: '1', title: 'Earlier chat' },
  ];

  assert.deepEqual(mergeNovaHistory([], loaded, new Set(['2'])), [
    { id: '1', title: 'Earlier chat', messages: [] },
  ]);
});
