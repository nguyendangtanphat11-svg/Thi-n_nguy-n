import {
  NovaProviderError,
  type NovaProviderId
} from './provider.types.js';

async function postJson(
  provider: NovaProviderId,
  url: string,
  headers: Record<string, string>,
  payload: unknown,
  signal: AbortSignal
) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers
    },
    body: JSON.stringify(payload),
    redirect: 'error',
    signal
  });

  if (!response.ok) {
    await response.body?.cancel();
    return {
      status: response.status,
      body: null
    };
  }

  if (!response.body) {
    throw new NovaProviderError(
      'INVALID_RESPONSE', provider
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;

  try {
    while (true) {
      const chunk = await reader.read();

      if (chunk.done) break;

      bytes += chunk.value.byteLength;

      if (bytes > 524288) {
        throw new NovaProviderError(
          'INVALID_RESPONSE', provider
        );
      }

      text += decoder.decode(
        chunk.value,
        { stream: true }
      );
    }

    text += decoder.decode();

    let body: unknown;

    try {
      body = JSON.parse(text);
    } catch {
      throw new NovaProviderError(
        'INVALID_RESPONSE', provider
      );
    }

    return {
      status: response.status,
      body
    };
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function createGroqTransport(
  apiKey: string
) {
  return (payload: unknown, signal: AbortSignal) =>
    postJson(
      'GROQ',
      'https://api.groq.com/openai/v1/chat/completions',
      { Authorization: `Bearer ${apiKey}` },
      payload,
      signal
    );
}

export function createGeminiTransport(
  apiKey: string,
  model: string
) {
  return (payload: unknown, signal: AbortSignal) =>
    postJson(
      'GEMINI',
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      { 'x-goog-api-key': apiKey },
      payload,
      signal
    );
}

export function createCloudflareTransport(
  accountId: string,
  apiToken: string
) {
  if (!/^[a-f0-9]{32}$/i.test(accountId)) {
    throw new Error('INVALID_CLOUDFLARE_ACCOUNT');
  }

  return (payload: unknown, signal: AbortSignal) =>
    postJson(
      'CLOUDFLARE',
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`,
      { Authorization: `Bearer ${apiToken}` },
      payload,
      signal
    );
}