import {
  NovaProviderError,
  type NovaProviderAdapter,
  type NovaProviderRequest,
  type NovaProviderResponse,
  type NovaProviderErrorCode
} from './provider.types.js';

export type GeminiConfig = Readonly<{
  model: string;
  timeoutMs: number;
}>;

type GeminiPart = Readonly<{
  text: string;
}>;

type GeminiContent = Readonly<{
  role: 'user' | 'model';
  parts: readonly GeminiPart[];
}>;

export type GeminiPayload = Readonly<{
  contents: readonly GeminiContent[];
  systemInstruction?: {
    parts: readonly GeminiPart[];
  };
  generationConfig: {
    maxOutputTokens: number;
    candidateCount: 1;
  };
}>;

export type GeminiTransportResult = Readonly<{
  status: number;
  body: unknown;
}>;

// Injected transport. No live endpoint,
// credentials or network calls in this task.

export type GeminiTransport = (
  payload: GeminiPayload,
  signal: AbortSignal
) => Promise<GeminiTransportResult>;

function failure(
  code: NovaProviderErrorCode
): never {

  throw new NovaProviderError(code, 'GEMINI');

}

function object(
  value: unknown
): value is Record<string, unknown> {

  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value);

}

export function validateGeminiConfig(
  config: GeminiConfig
): void {

  if (
    !/^[A-Za-z0-9_.-]{1,150}$/.test(config.model) ||
    !Number.isInteger(config.timeoutMs) ||
    config.timeoutMs < 1000 ||
    config.timeoutMs > 60000
  ) {

    failure('NOT_CONFIGURED');

  }

}

export function buildGeminiPayload(
  config: GeminiConfig,
  input: NovaProviderRequest
): GeminiPayload {

  validateGeminiConfig(config);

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

  const contents: {
    role: 'user' | 'model';
    parts: GeminiPart[];
  }[] = [];

  let system: string | undefined;
  let total = 0;

  for (
    let index = 0;
    index < input.messages.length;
    index++
  ) {

    const item = input.messages[index];

    if (
      !item ||
      !['system','user','assistant'].includes(item.role) ||
      typeof item.content !== 'string' ||
      !item.content.trim() ||
      item.content.length > (item.role === 'assistant' ? 12000 : 3000)
    ) {

      failure('INVALID_REQUEST');

    }

    total += item.content.length;

    if (item.role === 'system') {

      if (index !== 0) {

        failure('INVALID_REQUEST');

      }

      system = item.content;

      continue;

    }

    const role =
      item.role === 'assistant'
        ? 'model'
        : 'user';

    const part = {
      text: item.content
    };

    const previous = contents.at(-1);

    if (previous?.role === role) {

      previous.parts.push(part);

    } else {

      contents.push({
        role,
        parts: [part]
      });

    }

  }

  if (
    total > 39000 ||
    contents[0]?.role !== 'user' ||
    contents.at(-1)?.role !== 'user'
  ) {

    failure('INVALID_REQUEST');

  }

  return {

    contents,

    ...(system !== undefined && {

      systemInstruction: {
        parts: [{text: system}]
      }

    }),

    generationConfig: {

      maxOutputTokens: input.maxOutputTokens,

      candidateCount: 1

    }

  };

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

function blockedRatings(
  value: unknown
): boolean {

  return Array.isArray(value) &&

    value.some(item =>

      object(item) && item.blocked === true

    );

}

export function parseGeminiResponse(
  model: string,
  result: GeminiTransportResult
): NovaProviderResponse {

  checkStatus(result.status);

  const raw = result.body;

  if (!object(raw)) {

    failure('INVALID_RESPONSE');

  }

  if (object(raw.promptFeedback)) {

    const reason =
      raw.promptFeedback.blockReason;

    if (

      (
        typeof reason === 'string' &&
        reason !== '' &&
        reason !== 'BLOCK_REASON_UNSPECIFIED'
      ) ||

      blockedRatings(
        raw.promptFeedback.safetyRatings
      )

    ) {

      failure('SAFETY_BLOCKED');

    }

  }

  if (
    !Array.isArray(raw.candidates) ||
    raw.candidates.length !== 1
  ) {

    failure('INVALID_RESPONSE');

  }

  const candidate: unknown =
    raw.candidates[0];

  if (!object(candidate)) {

    failure('INVALID_RESPONSE');

  }

  const safetyReasons = [

    'SAFETY',
    'RECITATION',
    'BLOCKLIST',
    'PROHIBITED_CONTENT',
    'SPII',
    'IMAGE_SAFETY'

  ];

  if (

    (
      typeof candidate.finishReason === 'string' &&
      safetyReasons.includes(candidate.finishReason)
    ) ||

    blockedRatings(candidate.safetyRatings)

  ) {

    failure('SAFETY_BLOCKED');

  }
  if (candidate.finishReason === 'MAX_TOKENS') {
    failure('OUTPUT_LIMIT');
  }


  if (
    candidate.finishReason !== 'STOP' ||
    !object(candidate.content) ||
    candidate.content.role !== 'model' ||
    !Array.isArray(candidate.content.parts)
  ) {

    failure('INVALID_RESPONSE');

  }

  let text = '';

  for (const part of candidate.content.parts) {

    if (!object(part)) {

      failure('INVALID_RESPONSE');

    }

    const unsupported = [

      'functionCall',
      'functionResponse',
      'toolCall',
      'toolResponse',
      'executableCode',
      'codeExecutionResult',
      'inlineData',
      'fileData'

    ];

    if (
      unsupported.some(key =>
        Object.hasOwn(part, key)
      )
    ) {

      failure('INVALID_RESPONSE');

    }

    // Do not expose model reasoning parts.

    if (part.thought === true) {

      continue;

    }

    if (typeof part.text !== 'string') {

      failure('INVALID_RESPONSE');

    }

    text += part.text;

    

  }

  if (!text.trim()) {

    failure('INVALID_RESPONSE');

  }

  if (text.length > 12000) {
    failure('OUTPUT_LIMIT');
  }

  return Object.freeze({
    provider: 'GEMINI',

    model,

    content: text.trim()

  });

}

export function createGeminiProvider(
  config: GeminiConfig,
  transport: GeminiTransport
): NovaProviderAdapter {

  const settings = Object.freeze({...config});

  validateGeminiConfig(settings);

  return Object.freeze({

    id: 'GEMINI' as const,

    async generate(input: NovaProviderRequest) {

      if (input.signal.aborted) {

        failure('ABORTED');

      }

      const payload =
        buildGeminiPayload(settings, input);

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
                'GEMINI'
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

        return parseGeminiResponse(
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