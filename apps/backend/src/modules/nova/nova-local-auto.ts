const BASE = 'http://127.0.0.1:11434';

const PRIMARY = 'qwen3:8b';

const TRANSIENT = new Set([
  429,502,503,504
]);

export function localModels(
  env: Readonly<Record<string,string|undefined>> =
    process.env
): readonly string[] {

  const fallback =
    env.NOVA_LOCAL_FALLBACK_MODEL?.trim() ?? '';

  if (
    !fallback ||
    fallback === PRIMARY ||
    !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/
      .test(fallback)
  ) {
    return [PRIMARY];
  }

  return [PRIMARY,fallback];
}

async function probe(
  model:string,
  signal:AbortSignal,
  transport:typeof fetch
):Promise<number> {

  signal.throwIfAborted();

  try {

    const response = await transport(
      BASE+'/api/show',
      {
        method:'POST',
        headers:{
          'Content-Type':'application/json'
        },
        body:JSON.stringify({model}),
        redirect:'error',
        signal:AbortSignal.any([
          signal,
          AbortSignal.timeout(2500)
        ])
      }
    );

    await response.body?.cancel();

    return response.status;

  } catch(error) {

    signal.throwIfAborted();

    if(
      error instanceof TypeError ||
      (
        error instanceof Error &&
        error.name==='TimeoutError'
      )
    ){
      return 503;
    }

    throw error;
  }
}

export async function availableLocalModel(
  transport:typeof fetch = fetch
):Promise<string|null> {

  const signal = AbortSignal.timeout(6000);

  for(const model of localModels()) {

    if(signal.aborted) return null;

    const status = await probe(
      model,signal,transport
    );

    if(status===200) return model;

    if(
      status!==404 &&
      !TRANSIENT.has(status)
    ){
      return null;
    }
  }

  return null;
}

export async function isLocalModelAvailable(
  model: string,
  transport: typeof fetch = fetch
): Promise<boolean> {
  return (await probe(model, AbortSignal.timeout(3000), transport)) === 200;
}

type ChatInit = RequestInit & {
  signal:AbortSignal;
  body:string;
};

export async function openNovaLocalChat(
  init:ChatInit,
  transport:typeof fetch = fetch
):Promise<{
  response:Response;
  model:string;
}> {

  const payload:unknown = JSON.parse(init.body);

  if(
    !payload ||
    typeof payload!=='object' ||
    Array.isArray(payload)
  ){
    throw new Error('INVALID_NOVA_PAYLOAD');
  }

  const models = localModels();

  for(const [index,model] of models.entries()) {

    init.signal.throwIfAborted();

    const hasNext = index+1<models.length;

    let response:Response;

    try {

      response = await transport(
        BASE+'/api/chat',
        {
          ...init,
          redirect:'error',
          body:JSON.stringify({
            ...payload,
            model
          })
        }
      );

    } catch(error) {

      init.signal.throwIfAborted();

      if(hasNext && error instanceof TypeError){
        continue;
      }

      throw error;
    }

    // Successful response: never switch provider
    // after returning the response stream.

    if(response.ok){
      return {response,model};
    }

    const missingModel =
      hasNext &&
      response.status===404 &&
      await probe(
        model,init.signal,transport
      )===404;

    if(
      hasNext &&
      (
        TRANSIENT.has(response.status) ||
        missingModel
      )
    ){
      await response.body?.cancel();
      continue;
    }

    // No fallback for auth, permission,
    // safety or other unexpected failures.

    return {response,model};
  }

  throw new Error('NOVA_UNAVAILABLE');
}
