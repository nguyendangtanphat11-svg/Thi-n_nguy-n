export const NOVA_PROVIDERS = [
  'GROQ',
  'GEMINI',
  'CLOUDFLARE',
  'OLLAMA'
] as const;

export type NovaProviderId =
  typeof NOVA_PROVIDERS[number];

export type NovaProviderSelection =
  NovaProviderId | 'AUTO';

export type NovaRole =
  'system' | 'user' | 'assistant';

export type NovaMessage = Readonly<{
  role: NovaRole;
  content: string;
}>;

export type NovaProviderRequest = Readonly<{
  messages: readonly NovaMessage[];
  maxOutputTokens: number;
  signal: AbortSignal;
}>;

export type NovaProviderResponse = Readonly<{
  provider: NovaProviderId;
  model: string;
  content: string;
}>;

export type NovaProviderStatus = Readonly<{
  id: NovaProviderId;
  model: string | null;
  external: boolean;
  configured: boolean;
  enabled: boolean;
}>;

export interface NovaProviderAdapter {

  readonly id: NovaProviderId;

  generate(
    input: NovaProviderRequest
  ): Promise<NovaProviderResponse>;

}

export type NovaProviderErrorCode =
  | 'NOT_CONFIGURED'
  | 'DISABLED'
  | 'INVALID_REQUEST'
  | 'AUTH_FAILED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'UPSTREAM_UNAVAILABLE'
  | 'OUTPUT_LIMIT'
  | 'INVALID_RESPONSE'
  | 'SAFETY_BLOCKED'
  | 'ABORTED';

export class NovaProviderError extends Error {

  constructor(
    readonly code: NovaProviderErrorCode,
    readonly provider: NovaProviderId
  ) {
    super(code);
    this.name = 'NovaProviderError';
  }

}