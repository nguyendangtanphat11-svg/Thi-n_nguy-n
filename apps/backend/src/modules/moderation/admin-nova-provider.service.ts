import {z} from 'zod';

import {getPrismaClient} from '../../config/prisma.js';
import {CommunityError} from '../../errors/community.error.js';

import type {
  CommunityActor
} from '../community/community.types.js';

import {
  requireModerationTransactionAuthorization
} from './moderation.authorization.js';

import {
  providerStatuses,
  readCloudTimeout
} from '../nova/providers/provider.config.js';

import {
  NovaProviderError,
  type NovaProviderAdapter,
  type NovaProviderId
} from '../nova/providers/provider.types.js';

import {
  createGroqProvider
} from '../nova/providers/groq.provider.js';

import {
  createGeminiProvider
} from '../nova/providers/gemini.provider.js';

import {
  createCloudflareProvider
} from '../nova/providers/cloudflare.provider.js';

import {
  createOllamaProvider
} from '../nova/providers/ollama.provider.js';

const schema=z.strictObject({

  provider:z.enum([
    'GROQ',
    'GEMINI',
    'CLOUDFLARE',
    'OLLAMA'
  ]),

  confirm:z.literal(true)

});

let active=false;
let nextAt=0;

function gate(){

  if(
    process.env.MODERATION_REVIEW_ENABLED!=='true'||
    !['development','test'].includes(
      process.env.NODE_ENV??''
    )
  ){
    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );
  }

}

async function authorize(actor:CommunityActor){

  return getPrismaClient().$transaction(
    tx=>requireModerationTransactionAuthorization(
      tx,actor
    ),
    {isolationLevel:'Serializable'}
  );

}

async function transport(
  url:string,
  payload:unknown,
  signal:AbortSignal,
  headers:Record<string,string>={}
){

  const response=await fetch(url,{

    method:'POST',

    redirect:'error',

    signal,

    headers:{
      'Content-Type':'application/json',
      ...headers
    },

    body:JSON.stringify(payload)

  });

  if(!response.ok){

    await response.body?.cancel();

    return {
      status:response.status,
      body:null
    };

  }

  const body:unknown=await response.json()
    .catch(()=>null);

  return {
    status:response.status,
    body
  };

}

export function createAdapter(
  id:NovaProviderId,
  model:string,
  timeoutMs:number
):NovaProviderAdapter{

  const env=process.env;
  const config={model,timeoutMs};

  switch(id){

    case 'GROQ':{

      const key=env.GROQ_API_KEY?.trim();

      if(!key){
        throw new NovaProviderError(
          'NOT_CONFIGURED',id
        );
      }

      return createGroqProvider(
        config,
        (payload,signal)=>transport(

          'https://api.groq.com/openai/v1/chat/completions',

          payload,
          signal,

          {Authorization:'Bearer '+key}

        )
      );

    }

    case 'GEMINI':{

      const key=env.GEMINI_API_KEY?.trim();

      if(!key){
        throw new NovaProviderError(
          'NOT_CONFIGURED',id
        );
      }

      const url=
        'https://generativelanguage.googleapis.com/v1beta/models/'+
        encodeURIComponent(model)+
        ':generateContent';

      return createGeminiProvider(
        config,
        (payload,signal)=>transport(

          url,
          payload,
          signal,

          {'x-goog-api-key':key}

        )
      );

    }

    case 'CLOUDFLARE':{

      const account=env.CLOUDFLARE_ACCOUNT_ID??'';
      const key=env.CLOUDFLARE_API_TOKEN?.trim();

      if(
        !/^[a-f0-9]{32}$/i.test(account)||
        !key
      ){
        throw new NovaProviderError(
          'NOT_CONFIGURED',id
        );
      }

      const url=
        'https://api.cloudflare.com/client/v4/accounts/'+
        account+
        '/ai/v1/chat/completions';

      return createCloudflareProvider(
        config,
        (payload,signal)=>transport(

          url,
          payload,
          signal,

          {Authorization:'Bearer '+key}

        )
      );

    }

    case 'OLLAMA':{

      // Only permit the existing local Ollama endpoint.
      // Never accept a URL from the browser.

      const baseUrl='http://127.0.0.1:11434';

      if(env.OLLAMA_BASE_URL!==baseUrl){

        throw new NovaProviderError(
          'NOT_CONFIGURED',id
        );

      }

      return createOllamaProvider(

        {...config,baseUrl},

        (payload,signal)=>transport(

          baseUrl+'/api/chat',
          payload,
          signal

        )

      );

    }

  }

}

export async function testAdminNovaProvider(
  actor:CommunityActor,
  raw:unknown,
  signal:AbortSignal
){

  gate();

  await authorize(actor);

  const {provider,confirm}=schema.parse(raw);

  const started=Date.now();

  const result=(status:string)=>({

    provider,

    status,

    ok:status==='SUCCESS',

    latencyMs:Math.max(
      0,Date.now()-started
    ),

    checkedAt:new Date().toISOString()

  });

  if(!confirm||process.env.NOVA_ENABLED!=='true'){
    return result('DISABLED');
  }

  const config=providerStatuses(
    process.env
  ).find(row=>row.id===provider);

  if(!config?.enabled){
    return result('DISABLED');
  }

  if(!config.configured||!config.model){
    return result('NOT_CONFIGURED');
  }

  if(active||Date.now()<nextAt){
    return result('BUSY');
  }

  if(signal.aborted){
    return result('ABORTED');
  }

  active=true;

  let status='UPSTREAM_UNAVAILABLE';

  try{

    const timeout=provider==='OLLAMA'
      ?60000
      :readCloudTimeout(process.env);

    if(timeout===null){

      status='NOT_CONFIGURED';

    }else{

      const adapter=createAdapter(
        provider,
        config.model,
        timeout
      );

      const reply=await adapter.generate({

        messages:[{
          role:'user',
          content:'Reply with a short greeting in English.'
        }],

        maxOutputTokens:1024,

        signal

      });

      status=
        reply.provider===provider&&
        reply.content.trim()
          ?'SUCCESS'
          :'INVALID_RESPONSE';

    }

  }catch(error){

    status=error instanceof NovaProviderError
      ?error.code
      :'UPSTREAM_UNAVAILABLE';

  }finally{

    active=false;
    nextAt=Date.now()+3000;

  }

  await authorize(actor);
  gate();

  if(signal.aborted){
    return result('ABORTED');
  }

  // No credentials, prompts, response text,
  // or raw upstream error details are returned.

  return result(status);

}