import {
  NovaProviderError,
  type NovaProviderAdapter,
  type NovaProviderRequest,
  type NovaProviderResponse,
  type NovaProviderErrorCode,
  type NovaMessage
} from './provider.types.js';

export type GroqConfig = Readonly<{
  model: string;
  timeoutMs: number;
}>;

export type GroqPayload = Readonly<{
  model: string;
  messages: readonly NovaMessage[];
  max_completion_tokens: number;
  stream: false;
}>;

export type GroqTransportResult = Readonly<{
  status: number;
  body: unknown;
}>;

// Transport is supplied by a trusted server-side
// integration. No external network implementation
// or API credentials are included in this task.

export type GroqTransport = (
  payload: GroqPayload,
  signal: AbortSignal
) => Promise<GroqTransportResult>;

function failure(code: NovaProviderErrorCode): never {

  throw new NovaProviderError(code, 'GROQ');

}

function object(
  value: unknown
): value is Record<string, unknown> {

  return value !== null
    && typeof value === 'object'
    && !Array.isArray(value);

}

export function validateGroqConfig(
  config: GroqConfig
): void {

  if (
    !/^[A-Za-z0-9_./-]{1,150}$/.test(config.model) ||
    !Number.isInteger(config.timeoutMs) ||
    config.timeoutMs < 1000 ||
    config.timeoutMs > 60000
  ) {

    failure('NOT_CONFIGURED');

  }

}

export function buildGroqPayload(
  config: GroqConfig,
  input: NovaProviderRequest
): GroqPayload {

  validateGroqConfig(config);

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

  const messages = input.messages.map((item, index) => {

    if (
      !item ||
      !['system', 'user', 'assistant'].includes(item.role) ||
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

  });

  if (
    total > 39000 ||
    messages.at(-1)?.role !== 'user'
  ) {

    failure('INVALID_REQUEST');

  }

  return Object.freeze({

    model: config.model,

    messages: Object.freeze(messages),

    max_completion_tokens: input.maxOutputTokens,

    stream: false

  });

}

function checkStatus(status: number): void {

  if (status === 401 || status === 403) {

    failure('AUTH_FAILED');

  }

  if (status === 429) {

    failure('RATE_LIMITED');

  }

  if (status === 408 || status === 504) {

    failure('TIMEOUT');

  }

  if (status >= 500) {

    failure('UPSTREAM_UNAVAILABLE');

  }

  if (status === 400 || status === 422) {

    failure('INVALID_REQUEST');

  }

  if (status === 404) {

    failure('NOT_CONFIGURED');

  }

  if (status !== 200) {

    failure('UPSTREAM_UNAVAILABLE');

  }

}

export function parseGroqResponse(
  model: string,
  result: GroqTransportResult
): NovaProviderResponse {

  checkStatus(result.status);

  const raw = result.body;

  if (
    !object(raw) ||
    !Array.isArray(raw.choices) ||
    raw.choices.length !== 1
  ) {

    failure('INVALID_RESPONSE');

  }

  const choice: unknown = raw.choices[0];

  if (
    !object(choice) ||
    !object(choice.message)
  ) {

    failure('INVALID_RESPONSE');

  }

  const message = choice.message;

  console.info('[NOVA GROQ RESPONSE]', {
    finishReason: choice.finish_reason,
    role: message.role,
    contentType: typeof message.content,
    contentLength:
      typeof message.content === 'string'
        ? message.content.length
        : 0,
    hasReasoning:
      typeof message.reasoning === 'string',
    hasToolCalls:
      message.tool_calls != null,
    hasRefusal:
      typeof message.refusal === 'string' &&
      message.refusal.trim().length > 0
  });

  if (
    choice.finish_reason === 'content_filter' ||
    (
      typeof message.refusal === 'string' &&
      message.refusal.trim().length > 0
    )
  ) {

    failure('SAFETY_BLOCKED');

  }
  if (
    choice.finish_reason === 'length' &&
    message.role === 'assistant' &&
    message.tool_calls == null &&
    typeof message.content === 'string'
  ) {
    failure('OUTPUT_LIMIT');
  }


  if (
    choice.finish_reason !== 'stop' ||
    message.role !== 'assistant' ||
    message.tool_calls !== undefined &&
      message.tool_calls !== null ||
    typeof message.content !== 'string' ||
    !message.content.trim()
  ) {

    failure('INVALID_RESPONSE');

  }

  if (message.content.length > 12000) {
    failure('OUTPUT_LIMIT');
  }

  return Object.freeze({
    provider: 'GROQ',

    model,

    content: message.content.trim()

  });

}

export function createGroqProvider(
  config: GroqConfig,
  transport: GroqTransport
): NovaProviderAdapter {

  const settings = Object.freeze({...config});

  validateGroqConfig(settings);

  return Object.freeze({

    id: 'GROQ' as const,

    async generate(input: NovaProviderRequest) {

      if (input.signal.aborted) {

        failure('ABORTED');

      }

      const payload = buildGroqPayload(settings, input);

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
                'GROQ'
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

        return parseGroqResponse(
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

        // Never expose upstream errors or credentials.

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