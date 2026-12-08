import {
  NovaProviderError,
  type NovaProviderAdapter,
  type NovaProviderRequest,
  type NovaProviderResponse,
  type NovaProviderErrorCode,
  type NovaMessage
} from './provider.types.js';

import {
  buildGroqPayload,
  createGroqProvider
} from './groq.provider.js';

export type CloudflareConfig = Readonly<{
  model: string;
  timeoutMs: number;
}>;

export type CloudflarePayload = Readonly<{
  model: string;
  messages: readonly NovaMessage[];
  max_tokens: number;
  stream: false;
}>;

export type CloudflareTransportResult = Readonly<{
  status: number;
  body: unknown;
}>;

// Injected transport only.
// No API credentials or live network implementation.

export type CloudflareTransport = (
  payload: CloudflarePayload,
  signal: AbortSignal
) => Promise<CloudflareTransportResult>;

function failure(
  code: NovaProviderErrorCode
): never {

  throw new NovaProviderError(
    code,
    'CLOUDFLARE'
  );

}

function remapError(error: unknown): never {

  if (error instanceof NovaProviderError) {

    failure(error.code);

  }

  failure('UPSTREAM_UNAVAILABLE');

}

export function validateCloudflareConfig(
  config: CloudflareConfig
): void {

  const model = config.model;

  if (
    typeof model !== 'string' ||
    model.length > 150 ||
    !/^@(cf|hf)\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/
      .test(model) ||
    model.split('/').some(
      segment => segment === '.' || segment === '..'
    ) ||
    !Number.isInteger(config.timeoutMs) ||
    config.timeoutMs < 1000 ||
    config.timeoutMs > 60000
  ) {

    failure('NOT_CONFIGURED');

  }

}

// Internal identifier used only to reuse
// the existing Chat Completions validator.
// Never transmitted to any provider.

const internalModel = 'cloudflare-validation';

export function buildCloudflarePayload(
  config: CloudflareConfig,
  input: NovaProviderRequest
): CloudflarePayload {

  validateCloudflareConfig(config);

  try {

    const base = buildGroqPayload({

      model: internalModel,

      timeoutMs: config.timeoutMs

    }, input);

    return Object.freeze({

      model: config.model,

      messages: base.messages,

      max_tokens: base.max_completion_tokens,

      stream: false

    });

  } catch (error) {

    remapError(error);

  }

}

export function createCloudflareProvider(
  config: CloudflareConfig,
  transport: CloudflareTransport
): NovaProviderAdapter {

  const settings = Object.freeze({...config});

  validateCloudflareConfig(settings);

  const shared = createGroqProvider({

    model: internalModel,

    timeoutMs: settings.timeoutMs

  }, async (payload, signal) => {

    const mapped: CloudflarePayload =
      Object.freeze({

        model: settings.model,

        messages: payload.messages,

        max_tokens: payload.max_completion_tokens,

        stream: false

      });

    return transport(mapped, signal);

  });

  return Object.freeze({

    id: 'CLOUDFLARE' as const,

    async generate(
      input: NovaProviderRequest
    ): Promise<NovaProviderResponse> {

      try {

        const result = await shared.generate(input);

        return Object.freeze({

          provider: 'CLOUDFLARE',

          model: settings.model,

          content: result.content

        });

      } catch (error) {

        remapError(error);

      }

    }

  });

}