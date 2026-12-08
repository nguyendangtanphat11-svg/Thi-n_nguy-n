// NOVA-ADMIN-05A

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
  createAdapter
} from './admin-nova-provider.service.js';

import {
  providerStatuses,
  readCloudTimeout
} from '../nova/providers/provider.config.js';

import {
  createNovaProviderRegistry
} from '../nova/providers/provider.registry.js';

import {
  createNovaProviderRouter
} from '../nova/providers/provider.router.js';

import type {
  NovaProviderAdapter,
  NovaProviderId
} from '../nova/providers/provider.types.js';

const inputSchema=z.strictObject({

  provider:z.enum([
    'AUTO',
    'GROQ',
    'GEMINI',
    'CLOUDFLARE',
    'OLLAMA'
  ]),

  externalConsent:z.boolean(),

  messages:z.array(

    z.strictObject({
      role:z.enum(['user','assistant']),
      content:z.string().trim().min(1).max(3000)
    })

  ).min(1).max(11).refine(rows=>

    rows.at(-1)?.role==='user'&&

    rows.every((row,index)=>
      row.role===(index%2===0?'user':'assistant')
    )

  )

});

const active=new Set<string>();

function enabled(){

  return process.env.NOVA_ENABLED==='true'&&
    process.env.NOVA_CHAT_ENABLED==='true';

}

async function authorize(actor:CommunityActor){

  return getPrismaClient().$transaction(

    tx=>requireModerationTransactionAuthorization(
      tx,actor
    ),

    {isolationLevel:'Serializable'}

  );

}

function createRuntime(){

  const env=process.env;

  const adapters:NovaProviderAdapter[]=[];

  for(const config of providerStatuses(env)){

    const model=config.model;

    if(
      !config.enabled||
      !config.configured||
      !model
    ){
      continue;
    }

    const timeoutMs=config.id==='OLLAMA'
      ?60000
      :readCloudTimeout(env);

    if(timeoutMs===null)continue;

    adapters.push({

      id:config.id,

      generate:async input=>

        createAdapter(
          config.id,
          model,
          timeoutMs
        ).generate(input)

    });

  }

  const registry=createNovaProviderRegistry(
    env,
    adapters
  );

  return createNovaProviderRouter(
    env,
    registry,
    90000
  );

}

export async function runAdminNovaChat(
  actor:CommunityActor,
  raw:unknown,
  signal:AbortSignal
){

  const admin=await authorize(actor);

  if(!enabled()||signal.aborted){

    throw new CommunityError(
      'COMMUNITY_SERVICE_UNAVAILABLE'
    );

  }

  const input=inputSchema.parse(raw);

  if(
    input.provider!=='OLLAMA'&&
    !input.externalConsent
  ){

    throw new CommunityError(
      'INVALID_REQUEST_BODY'
    );

  }

  const id=String(admin);

  if(active.has(id)||active.size>=2){
    throw new CommunityError('CONFLICT');
  }

  active.add(id);

  try{

    const allowedExternalProviders:NovaProviderId[]=
      input.externalConsent&&
      input.provider!=='OLLAMA'&&
      process.env.NOVA_EXTERNAL_PROVIDERS_ENABLED==='true'

        ?['GROQ','GEMINI','CLOUDFLARE']

        :[];

    const runtime=createRuntime();

    const result=await runtime.generate(

      {

        messages:[

          {

            role:'system',

            content:[

              'Ban la Nova ADMIN cua Community Connect.',

              'Tra loi bang tieng Viet, ro rang va chinh xac.',

              'Ho tro tu van quan tri website thien nguyen.',

              'Ban khong co cong cu truy cap database.',

              'Khong tu nhan da doc, sua hoac xoa du lieu.',

              'Khong yeu cau mat khau, API key hoac du lieu ca nhan.',

              'Neu thieu thong tin, hay noi ro gioi han.'

            ].join(' ')

          },

          ...input.messages

        ],

        maxOutputTokens:2048,

        signal

      },

      {

        selection:input.provider,

        allowedExternalProviders

      }

    ).catch(()=>{

      throw new CommunityError(
        'COMMUNITY_SERVICE_UNAVAILABLE'
      );

    });

    await authorize(actor);

    if(!enabled()||signal.aborted){

      throw new CommunityError(
        'COMMUNITY_SERVICE_UNAVAILABLE'
      );

    }

    return {

      provider:result.provider,

      model:result.model,

      content:result.content,

      fallbackUsed:result.fallbackUsed

    };

  }finally{

    active.delete(id);

  }

}