import {
  NovaProviderError,
  type NovaProviderId,
  type NovaProviderSelection,
  type NovaProviderRequest,
  type NovaProviderResponse
} from './provider.types.js';

import {
  isNovaProviderId,
  readSelection,
  readProviderOrder,
  type NovaEnv
} from './provider.config.js';

import type {
  createNovaProviderRegistry
} from './provider.registry.js';

type Registry = ReturnType<
  typeof createNovaProviderRegistry
>;

export type NovaRoutingErrorCode =
  | 'INVALID_SELECTION'
  | 'INVALID_PROVIDER_ORDER'
  | 'NO_ELIGIBLE_PROVIDER'
  | 'INVALID_ROUTING_CONFIG'
  | 'INVALID_PROVIDER_RESULT'
  | 'DEADLINE_EXCEEDED'
  | 'ABORTED';

export class NovaRoutingError extends Error {

  constructor(
    readonly code: NovaRoutingErrorCode
  ) {

    super(code);

    this.name = 'NovaRoutingError';

  }

}

export type NovaRoutingOptions = Readonly<{

  selection?: NovaProviderSelection;

  // Trusted server-side authorization policy.
  // Never accept this directly from a browser.

  allowedExternalProviders?:
    readonly NovaProviderId[];

}>;

export type NovaRoutingResult =
  NovaProviderResponse & Readonly<{

    attemptedProviders:
      readonly NovaProviderId[];

    fallbackUsed: boolean;

  }>;

function canFallback(
  error: unknown,
  attempted: NovaProviderId
): boolean {

  return error instanceof NovaProviderError &&

    error.provider === attempted &&

    [
      'RATE_LIMITED',
      'TIMEOUT',
      'UPSTREAM_UNAVAILABLE',
      'OUTPUT_LIMIT',
      'NOT_CONFIGURED',
      'AUTH_FAILED'
    ].includes(error.code);

}

export function createNovaProviderRouter(

  env: NovaEnv,

  registry: Registry,

  totalTimeoutMs = 90000

) {

  if (

    !Number.isInteger(totalTimeoutMs) ||

    totalTimeoutMs < 1 ||

    totalTimeoutMs > 90000

  ) {

    throw new NovaRoutingError(
      'INVALID_ROUTING_CONFIG'
    );

  }

  const maxAttempts = 4;

  async function generate(

    input: NovaProviderRequest,

    options: NovaRoutingOptions = {}

  ): Promise<NovaRoutingResult> {

    if (input.signal.aborted) {

      throw new NovaRoutingError('ABORTED');

    }

    const selection =
      options.selection ?? readSelection(env);

    if (

      selection !== 'AUTO' &&

      !isNovaProviderId(selection)

    ) {

      throw new NovaRoutingError(
        'INVALID_SELECTION'
      );

    }

    const allowed = new Set(
      options.allowedExternalProviders ?? []
    );

    const statuses = registry.list();

    function eligible(
      id: NovaProviderId
    ): boolean {

      const status = statuses.find(
        item => item.id === id
      );

      return Boolean(

        status?.ready &&

        (

          !status.external ||

          allowed.has(id)

        )

      );

    }

    let candidates: readonly NovaProviderId[];

    if (selection === 'AUTO') {

      const order = readProviderOrder(env);

      if (!order.length) {

        throw new NovaRoutingError(
          'INVALID_PROVIDER_ORDER'
        );

      }

      candidates = order.filter(eligible);

    } else {

      candidates = eligible(selection)
        ? [selection]
        : [];

    }

    if (!candidates.length) {

      throw new NovaRoutingError(
        'NO_ELIGIBLE_PROVIDER'
      );

    }

    const fallbackEnabled =

      selection === 'AUTO' &&

      env.NOVA_PROVIDER_FALLBACK_ENABLED === 'true';

    const attemptLimit =
      fallbackEnabled ? maxAttempts : 1;

    const attempted: NovaProviderId[] = [];

    const deadline = AbortSignal.timeout(
      totalTimeoutMs
    );

    const signal = AbortSignal.any([

      input.signal,

      deadline

    ]);

    function checkAbort(): void {

      if (input.signal.aborted) {

        throw new NovaRoutingError('ABORTED');

      }

      if (deadline.aborted) {

        throw new NovaRoutingError(
          'DEADLINE_EXCEEDED'
        );

      }

    }

    let onAbort: (() => void) | undefined;

    try {

      const cancelled = new Promise<never>(

        (_, reject) => {

          onAbort = () => reject(

            new NovaRoutingError(

              input.signal.aborted

                ? 'ABORTED'

                : 'DEADLINE_EXCEEDED'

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

      void cancelled.catch(() => {});

      const selected = candidates.slice(
        0,
        attemptLimit
      );

      for (const id of selected) {

        checkAbort();

        const status = statuses.find(
          item => item.id === id
        );

        const adapter = registry.get(id);

        attempted.push(id);

        try {

          const result = await Promise.race([

            cancelled,

            Promise.resolve().then(() => {

              checkAbort();

              return adapter.generate({

                ...input,

                signal

              });

            })

          ]);

          checkAbort();

          if (

            result.provider !== id ||

            result.model !== status?.model ||

            typeof result.content !== 'string' ||

            !result.content.trim()

          ) {

            throw new NovaRoutingError(
              'INVALID_PROVIDER_RESULT'
            );

          }

          if (result.content.length > 12000) {
            throw new NovaProviderError('OUTPUT_LIMIT', id);
          }

          return Object.freeze({
            provider: id,

            model: result.model,

            content: result.content,

            attemptedProviders:
              Object.freeze([...attempted]),

            fallbackUsed: attempted.length > 1

          });

        } catch (error) {

          checkAbort();

          const hasNext =
            attempted.length < selected.length;

          if (

            !fallbackEnabled ||

            !hasNext ||

            !canFallback(error, id)

          ) {

            throw error;

          }

          // Only continue after transient errors
          // to another already eligible provider.

        }

      }

      // NOVA027-FIX:
      // Explicit throw guarantees that generate()
      // cannot return undefined. Fixes TS2366.

      throw new NovaRoutingError(
        'NO_ELIGIBLE_PROVIDER'
      );

    } finally {

      if (onAbort) {

        signal.removeEventListener(
          'abort',
          onAbort
        );

      }

    }

  }

  return Object.freeze({

    generate

  });

}