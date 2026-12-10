import {isLocalModelAvailable} from './nova-local-auto.js';
import {readProviderOrder,type NovaEnv} from './providers/provider.config.js';
import type {NovaProviderStatus} from './providers/provider.types.js';

export const NOVA_LOCAL_SELECTIONS = [
  'AUTO',
  'OLLAMA'
] as const;

export type NovaLocalSelection =
  typeof NOVA_LOCAL_SELECTIONS[number];

export async function novaChatStatus(
  statuses: readonly (NovaProviderStatus & {ready:boolean})[],
  history: boolean,
  env: NovaEnv = process.env,
  transport: typeof fetch = fetch
) {
  const production = env.NODE_ENV === 'production';
  const order = readProviderOrder(env);
  const providers = await Promise.all(statuses.map(async status => {
    const local = status.id === 'OLLAMA';
    const available = status.ready && (!local ||
      (!production && status.model !== null &&
        await isLocalModelAvailable(status.model, transport).catch(() => false)));
    return {
      id: status.id,
      model: local && !available ? null : status.model,
      available
    };
  }));

  // Availability for the default AUTO selection follows the same order
  // as generate(), including an invalid or deliberately restricted order.
  const available = providers.some(row => row.available && order.includes(row.id));
  return {
    available,
    history,
    providers: [
      {
        id: 'AUTO',
        model: null,
        available
      },
      ...providers
    ]
  };
}
