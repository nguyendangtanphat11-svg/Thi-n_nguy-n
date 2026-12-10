import assert from 'node:assert/strict';
import test from 'node:test';
import { novaChatStatus } from '../../src/modules/nova/nova-chat-selection.js';
import { createNovaProviderRegistry } from '../../src/modules/nova/providers/provider.registry.js';
import { createNovaProviderRouter } from '../../src/modules/nova/providers/provider.router.js';
import { NovaProviderError } from '../../src/modules/nova/providers/provider.types.js';

test('Production Nova status follows the configured AUTO order without calling any provider', async () => {
  const providers = [
    { id: 'OLLAMA', model: 'local:model', ready: true, external: false, configured: true, enabled: true },
    { id: 'GEMINI', model: 'cloud-model', ready: true, external: true, configured: true, enabled: true },
  ] as const;
  const offline: typeof fetch = async () => { assert.fail('Unexpected network call'); };
  const disabled = await novaChatStatus(providers, true, { NODE_ENV: 'production', NOVA_PROVIDER_ORDER: 'GROQ,OLLAMA' }, offline);
  assert.equal(disabled.available, false);
  assert.equal(disabled.history, true);
  const available = await novaChatStatus(providers, false, { NODE_ENV: 'production', NOVA_PROVIDER_ORDER: 'GEMINI' }, offline);
  assert.equal(available.available, true);
  assert.equal(available.providers.find(item => item.id === 'OLLAMA')?.available, false);
});

test('Local Nova checks the exact configured Ollama model using a metadata request', async () => {
  const providers = [
    { id: 'OLLAMA', model: 'configured:model', ready: true, external: false, configured: true, enabled: true },
  ] as const;
  const calls: unknown[] = [];
  const mock: typeof fetch = async (input, init) => {
    calls.push(input, init?.method, JSON.parse(String(init?.body)).model);
    return new Response(null, { status: 404 });
  };
  const env = { NODE_ENV: 'development', NOVA_PROVIDER_ORDER: 'OLLAMA' };
  const unavailable = await novaChatStatus(providers, false, env, mock);
  assert.deepEqual(calls, ['http://127.0.0.1:11434/api/show', 'POST', 'configured:model']);
  assert.equal(unavailable.available, false);
  const available = await novaChatStatus(providers, false, env, async () => new Response(null, { status: 200 }));
  assert.equal(available.available, true);
  assert.equal(available.providers.find(item => item.id === 'OLLAMA')?.model, 'configured:model');
});

test('Nova AUTO does not call external providers without consent and falls back after an authorized failure', async () => {
  const env = {
    NODE_ENV: 'production', NOVA_EXTERNAL_PROVIDERS_ENABLED: 'true',
    NOVA_PROVIDER_ORDER: 'GROQ,GEMINI', NOVA_PROVIDER_FALLBACK_ENABLED: 'true',
    GROQ_MODEL: 'primary-fixture', GROQ_API_KEY: 'mock-fixture',
    GEMINI_MODEL: 'fallback-fixture', GEMINI_API_KEY: 'mock-fixture',
  };
  const calls: string[] = [];
  const router = createNovaProviderRouter(env, createNovaProviderRegistry(env, [
    { id: 'GROQ', async generate() {
      calls.push('GROQ');
      throw new NovaProviderError('UPSTREAM_UNAVAILABLE', 'GROQ');
    } },
    { id: 'GEMINI', async generate() {
      calls.push('GEMINI');
      return { provider: 'GEMINI', model: 'fallback-fixture', content: 'Mock response' };
    } },
  ]));
  const request = { messages: [{ role: 'user', content: 'QA fixture' }] as const,
    maxOutputTokens: 100, signal: new AbortController().signal };
  await assert.rejects(router.generate(request, {selection: 'AUTO'}), {message: 'NO_ELIGIBLE_PROVIDER'});
  assert.deepEqual(calls, []);
  const answer = await router.generate(request, { selection: 'AUTO', allowedExternalProviders: ['GROQ', 'GEMINI'] });
  assert.deepEqual(calls, ['GROQ', 'GEMINI']);
  assert.equal(answer.fallbackUsed, true);
  assert.equal(answer.content, 'Mock response');
});
