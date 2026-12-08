import {
  NOVA_PROVIDERS,
  NovaProviderError,
  type NovaProviderAdapter,
  type NovaProviderId
} from './provider.types.js';

import {
  providerStatuses,
  type NovaEnv
} from './provider.config.js';

export function createNovaProviderRegistry(
  env: NovaEnv,
  adapters: readonly NovaProviderAdapter[]
) {

  const registered =
    new Map<NovaProviderId, NovaProviderAdapter>();

  for (const adapter of adapters) {

    if (!NOVA_PROVIDERS.includes(adapter.id)) {
      throw new Error('INVALID_PROVIDER');
    }

    if (registered.has(adapter.id)) {
      throw new Error('DUPLICATE_PROVIDER');
    }

    registered.set(adapter.id, adapter);

  }

  function list() {

    return providerStatuses(env).map(status => ({

      ...status,

      registered: registered.has(status.id),

      ready:
        status.enabled &&
        status.configured &&
        registered.has(status.id)

    }));

  }

  function get(id: NovaProviderId) {

    const status =
      providerStatuses(env).find(row => row.id === id);

    if (!status?.enabled) {
      throw new NovaProviderError('DISABLED', id);
    }

    const adapter = registered.get(id);

    if (!status.configured || !adapter) {
      throw new NovaProviderError(
        'NOT_CONFIGURED',
        id
      );
    }

    return adapter;

  }

  return Object.freeze({
    list,
    get
  });

}