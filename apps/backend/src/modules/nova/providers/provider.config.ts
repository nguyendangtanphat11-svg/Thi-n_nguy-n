import {
  NOVA_PROVIDERS,
  type NovaProviderId,
  type NovaProviderSelection,
  type NovaProviderStatus
} from './provider.types.js';

export type NovaEnv =
  Readonly<Record<string, string | undefined>>;

export function isNovaProviderId(
  value: unknown
): value is NovaProviderId {

  return NOVA_PROVIDERS.some(id => id === value);

}

export function readSelection(
  env: NovaEnv
): NovaProviderSelection | null {

  const raw = (
    env.NOVA_CHAT_PROVIDER ?? 'OLLAMA'
  ).trim().toUpperCase();

  if (raw === 'AUTO') return raw;

  return isNovaProviderId(raw) ? raw : null;

}

export function readProviderOrder(
  env: NovaEnv
): readonly NovaProviderId[] {

  const raw = (
    env.NOVA_PROVIDER_ORDER ??
    'GROQ,GEMINI,CLOUDFLARE,OLLAMA'
  ).split(',');

  const values = raw.map(
    value => value.trim().toUpperCase()
  );

  if (!values.every(isNovaProviderId)) {
    return [];
  }

  return [...new Set(values)];

}

export function readCloudTimeout(
  env: NovaEnv
): number | null {

  const raw =
    env.NOVA_CLOUD_REQUEST_TIMEOUT_MS ?? '20000';

  if (!/^\d{4,5}$/.test(raw)) return null;

  const timeout = Number(raw);

  return timeout >= 1000 && timeout <= 60000
    ? timeout
    : null;

}

function present(value: unknown): boolean {

  return typeof value === 'string'
    && value.trim().length > 0;

}

function modelId(value: unknown): string | null {

  if (typeof value !== 'string') return null;

  const model = value.trim();

  return /^[A-Za-z0-9_@./:-]{1,150}$/.test(model)
    ? model
    : null;

}

export function providerStatuses(
  env: NovaEnv
): readonly NovaProviderStatus[] {

  const externalEnabled =
    env.NOVA_EXTERNAL_PROVIDERS_ENABLED === 'true';

  const validTimeout =
    readCloudTimeout(env) !== null;

  const groq = modelId(env.GROQ_MODEL);

  const gemini = modelId(env.GEMINI_MODEL);

  const cloudflare =
    modelId(env.CLOUDFLARE_MODEL);

  const ollama =
    modelId(env.OLLAMA_MODEL);

  const rows: NovaProviderStatus[] = [

    {
      id: 'GROQ',
      model: groq,
      external: true,
      configured:
        Boolean(groq) && present(env.GROQ_API_KEY),
      enabled: externalEnabled && validTimeout
    },

    {
      id: 'GEMINI',
      model: gemini,
      external: true,
      configured:
        Boolean(gemini) && present(env.GEMINI_API_KEY),
      enabled: externalEnabled && validTimeout
    },

    {
      id: 'CLOUDFLARE',
      model: cloudflare,
      external: true,
      configured:
        Boolean(cloudflare) &&
        /^[a-f0-9]{32}$/i.test(
          env.CLOUDFLARE_ACCOUNT_ID ?? ''
        ) &&
        present(env.CLOUDFLARE_API_TOKEN),
      enabled: externalEnabled && validTimeout
    },

    {
      id: 'OLLAMA',
      model: ollama,
      external: false,
      configured:
        Boolean(ollama) &&
        env.OLLAMA_BASE_URL ===
          'http://127.0.0.1:11434',
      enabled: true
    }

  ];

  // Public-safe metadata only. No credentials.

  return Object.freeze(
    rows.map(row => Object.freeze(row))
  );

}