import {
  NovaProviderError,
  type NovaProviderAdapter,
  type NovaProviderRequest,
  type NovaProviderResponse,
  type NovaProviderErrorCode,
  type NovaMessage
} from './provider.types.js';

export type OllamaConfig = Readonly<{
  model: string;
  timeoutMs: number;
  baseUrl: string;
}>;

export type OllamaPayload = Readonly<{
  model: string;
  messages: readonly NovaMessage[];
  stream: false;
  options: {
    num_predict: number;
    num_ctx: number;
  };
}>;

export type OllamaTransportResult = Readonly<{
  status: number;
  body: unknown;
}>;

export type OllamaTransport = (
  payload: OllamaPayload,
  signal: AbortSignal
) => Promise<OllamaTransportResult>;

function failure(
  code: NovaProviderErrorCode
): never {

  throw new NovaProviderError(code, 'OLLAMA');

}

function object(
  value: unknown
): value is Record<string, unknown> {

  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value);

}

export function validateOllamaConfig(
  config: OllamaConfig
): void {

  if (
    config.model !== 'qwen3:8b' ||
    config.baseUrl !== 'http://127.0.0.1:11434' ||
    !Number.isInteger(config.timeoutMs) ||
    config.timeoutMs < 1000 ||
    config.timeoutMs > 120000
  ) {

    failure('NOT_CONFIGURED');

  }

}

export function buildOllamaPayload(
  config: OllamaConfig,
  input: NovaProviderRequest
): OllamaPayload {

  validateOllamaConfig(config);

  if (
    !Array.isArray(input.messages) ||
    input.messages.length < 1 ||
    input.messages.length > 13 ||
    !Number.isInteger(input.maxOutputTokens) ||
    input.maxOutputTokens < 1 ||
    input.maxOutputTokens > 2048
  ) {

    failure('INVALID_REQUEST');

  }

  let total = 0;

  const messages = input.messages.map(
    (item, index) => {

      if (
        !item ||
        !['system','user','assistant'].includes(item.role) ||
        (item.role === 'system' && index !== 0) ||
        typeof item.content !== 'string' ||
        !item.content.trim() ||
        item.content.length > (item.role === 'assistant' ? 12000 : 3000)
      ) {

        failure('INVALID_REQUEST');

      }

      total += item.content.length;

      return Object.freeze({
        role: item.role,
        content: item.content
      });

    }
  );

  if (
    total > 39000 ||
    messages.at(-1)?.role !== 'user'
  ) {

    failure('INVALID_REQUEST');

  }

  return Object.freeze({

    model: config.model,

    messages: Object.freeze(messages),

    stream: false,

    options: Object.freeze({

      num_predict: Math.min(
        input.maxOutputTokens, 768
      ),

      num_ctx: 4096

    })

  });

}

function checkStatus(status: number): void {

  if (status === 401 || status === 403) {
    failure('AUTH_FAILED');
  }

  if (status === 404) {
    failure('NOT_CONFIGURED');
  }

  if (status === 429) {
    failure('RATE_LIMITED');
  }

  if (status === 408 || status === 504) {
    failure('TIMEOUT');
  }

  if (status === 400 || status === 422) {
    failure('INVALID_REQUEST');
  }

  if (status !== 200) {
    failure('UPSTREAM_UNAVAILABLE');
  }

}

export function parseOllamaResponse(
  model: string,
  result: OllamaTransportResult
): NovaProviderResponse {

  checkStatus(result.status);

  const raw = result.body;

  if (!object(raw)) {
    failure('INVALID_RESPONSE');
  }

  if (raw.done_reason === 'content_filter') {
    failure('SAFETY_BLOCKED');
  }

  if (raw.error) {
    failure('UPSTREAM_UNAVAILABLE');
  }

  if (
    raw.done !== true ||
    raw.done_reason !== 'stop' ||
    !object(raw.message)
  ) {

    failure('INVALID_RESPONSE');

  }

  const message = raw.message;

  if (
    message.role !== 'assistant' ||
    typeof message.content !== 'string' ||
    !message.content.trim() ||
    
    (
      message.tool_calls !== undefined &&
      message.tool_calls !== null
    ) ||
    (
      message.images !== undefined &&
      message.images !== null
    )
  ) {

    failure('INVALID_RESPONSE');

  }

  // Only return the final visible answer.
  // Never expose thinking or tool metadata.

  if (message.content.length > 12000) {
    failure('OUTPUT_LIMIT');
  }

  return Object.freeze({
    provider: 'OLLAMA',

    model,

    content: message.content.trim()

  });

}

// ==========================================
// LOCAL HTTP TRANSPORT
// ==========================================

export function createOllamaLocalTransport(
  transport: typeof fetch = fetch
): OllamaTransport {

  return async (payload, signal) => {

    // The destination is server-controlled.
    // No user-supplied URL or remote redirect.

    const response = await transport(

      'http://127.0.0.1:11434/api/chat',

      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },

        redirect: 'error',

        signal,

        body: JSON.stringify(payload)
      }

    );

    if (!response.ok) {

      await response.body?.cancel();

      return {
        status: response.status,
        body: null
      };

    }

    if (
      !response.body ||
      !response.headers.get('content-type')
        ?.toLowerCase()
        .includes('application/json')
    ) {

      await response.body?.cancel();

      failure('INVALID_RESPONSE');

    }

    const reader = response.body.getReader();

    const decoder = new TextDecoder(
      'utf-8',
      {fatal: true}
    );

    let size = 0;
    let text = '';

    try {

      for (;;) {

        const chunk = await reader.read();

        if (chunk.done) break;

        size += chunk.value.byteLength;

        if (size > 262144) {

          failure('INVALID_RESPONSE');

        }

        text += decoder.decode(
          chunk.value,
          {stream: true}
        );

      }

      text += decoder.decode();

      let body: unknown;

      try {

        body = JSON.parse(text);

      } catch {

        failure('INVALID_RESPONSE');

      }

      return {
        status: response.status,
        body
      };

    } finally {

      await reader.cancel().catch(() => {});

      reader.releaseLock();

    }

  };

}

// ==========================================
// PROVIDER FACTORY
// ==========================================

export function createOllamaProvider(
  config: OllamaConfig,
  transport: OllamaTransport
): NovaProviderAdapter {

  const settings = Object.freeze({...config});

  validateOllamaConfig(settings);

  return Object.freeze({

    id: 'OLLAMA' as const,

    async generate(input: NovaProviderRequest) {

      if (input.signal.aborted) {

        failure('ABORTED');

      }

      const payload =
        buildOllamaPayload(settings, input);

      const timeout = AbortSignal.timeout(
        settings.timeoutMs
      );

      const signal = AbortSignal.any([
        input.signal,
        timeout
      ]);

      let onAbort: (() => void) | undefined;

      try {

        const cancelled = new Promise<never>(
          (_, reject) => {

            onAbort = () => reject(
              new NovaProviderError(
                input.signal.aborted
                  ? 'ABORTED'
                  : 'TIMEOUT',
                'OLLAMA'
              )
            );

            signal.addEventListener(
              'abort',
              onAbort,
              {once: true}
            );

            if (signal.aborted) onAbort();

          }
        );

        const result = await Promise.race([

          cancelled,

          Promise.resolve().then(() => {

            if (signal.aborted) {

              failure(
                input.signal.aborted
                  ? 'ABORTED'
                  : 'TIMEOUT'
              );

            }

            return transport(payload, signal);

          })

        ]);

        if (signal.aborted) {

          failure(
            input.signal.aborted
              ? 'ABORTED'
              : 'TIMEOUT'
          );

        }

        return parseOllamaResponse(
          settings.model,
          result
        );

      } catch (error) {

        if (input.signal.aborted) {

          failure('ABORTED');

        }

        if (timeout.aborted) {

          failure('TIMEOUT');

        }

        if (error instanceof NovaProviderError) {

          throw error;

        }

        failure('UPSTREAM_UNAVAILABLE');

      } finally {

        if (onAbort) {

          signal.removeEventListener(
            'abort',
            onAbort
          );

        }

      }

    }

  });

}