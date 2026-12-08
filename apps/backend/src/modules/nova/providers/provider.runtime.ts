import {
  providerStatuses,
  readCloudTimeout,
  type NovaEnv
} from './provider.config.js';

import {
  createNovaProviderRegistry
} from './provider.registry.js';

import {
  createNovaProviderRouter
} from './provider.router.js';

import {
  createGroqProvider
} from './groq.provider.js';

import {
  createGeminiProvider
} from './gemini.provider.js';

import {
  createCloudflareProvider
} from './cloudflare.provider.js';

import {
  createOllamaProvider,
  createOllamaLocalTransport
} from './ollama.provider.js';

import {
  createGroqTransport,
  createGeminiTransport,
  createCloudflareTransport
} from './provider.transport.js';

import {
  type NovaProviderAdapter
} from './provider.types.js';

export function createNovaRuntime(
  env: NovaEnv = process.env
) {
  const adapters: NovaProviderAdapter[] = [];
  const statuses = providerStatuses(env);
  const cloudTimeout = readCloudTimeout(env);

  for (const status of statuses) {
    if(env.NODE_ENV==='production' &&
       status.id==='OLLAMA'){
      continue;
    }
    if (
      !status.enabled ||
      !status.configured ||
      !status.model
    ) {
      continue;
    }

    try {
      switch (status.id) {
        case 'GROQ':
          if (!cloudTimeout) break;

          adapters.push(
            createGroqProvider(
              {
                model: status.model,
                timeoutMs: cloudTimeout
              },
              createGroqTransport(
                env.GROQ_API_KEY!
              )
            )
          );
          break;

        case 'GEMINI':
          if (!cloudTimeout) break;

          adapters.push(
            createGeminiProvider(
              {
                model: status.model,
                timeoutMs: cloudTimeout
              },
              createGeminiTransport(
                env.GEMINI_API_KEY!,
                status.model
              )
            )
          );
          break;

        case 'CLOUDFLARE':
          if (!cloudTimeout) break;

          adapters.push(
            createCloudflareProvider(
              {
                model: status.model,
                timeoutMs: cloudTimeout
              },
              createCloudflareTransport(
                env.CLOUDFLARE_ACCOUNT_ID!,
                env.CLOUDFLARE_API_TOKEN!
              )
            )
          );
          break;

        case 'OLLAMA':
          adapters.push(
            createOllamaProvider(
              {
                model: status.model,
                baseUrl: env.OLLAMA_BASE_URL!,
                timeoutMs: Number(
                  env.NOVA_REQUEST_TIMEOUT_MS ??
                  '120000'
                )
              },
              createOllamaLocalTransport()
            )
          );
          break;
      }
    } catch {
      console.warn(
        '[NOVA] Provider initialization failed:',
        status.id
      );
    }
  }

  const registry = createNovaProviderRegistry(
    env,
    adapters
  );

  const router = createNovaProviderRouter(
    env,
    registry
  );

  return Object.freeze({
    registry,
    router
  });
}