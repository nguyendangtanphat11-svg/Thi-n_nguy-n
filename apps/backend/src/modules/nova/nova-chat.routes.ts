import {availableLocalModel} from './nova-local-auto.js';
import {createNovaRuntime} from './providers/provider.runtime.js';
import {NovaProviderError} from './providers/provider.types.js';
import {NovaRoutingError} from './providers/provider.router.js';
import type {NovaProviderId,NovaMessage} from './providers/provider.types.js';
import {createNovaSystemMessage} from './nova-system-prompt.js';


import {novaHistoryEnabled,loadNovaMessages,storeNovaExchange} from './nova-history.routes.js';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {mutualAidIdSchema} from '../mutual-aid/validator.js';
﻿import {z} from 'zod';
import {once} from 'node:events';
import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {getAuthenticatedPrincipal} from '../../middlewares/authentication.middleware.js';
import {readBearerToken} from '../auth/session-http.middleware.js';
import {authenticateSession} from '../auth/session.service.js';


const NOVA_LOCAL_SELECTIONS = [
  'AUTO',
  'OLLAMA'
] as const;
const body=z.strictObject({conversationId:mutualAidIdSchema.optional(),externalConsent:z.boolean().default(false),provider:z.enum(NOVA_LOCAL_SELECTIONS).default('AUTO'),messages:z.array(z.strictObject({
 role:z.enum(['user','assistant']),content:z.string().trim().min(1).max(12000),
})).min(1).max(12).refine(rows=>rows.at(-1)?.role==='user' && rows.every(item=>item.role==='assistant'||item.content.length<=3000))});
const active=new Set<string>();

export function novaChatEnabled(){
 if(process.env.NODE_ENV==='production'){
   return process.env.NOVA_ENABLED==='true' &&
     process.env.NOVA_CHAT_ENABLED==='true' &&
     process.env.PROD_NOVA_CHAT_ENABLED==='true' &&
     process.env.PROD_COMMUNITY_READ_ENABLED==='true';
 }
 return (process.env.NODE_ENV==='development'||process.env.NODE_ENV==='test')&&process.env.NOVA_CHAT_ENABLED==='true';
}

export const novaChatRouter=createCommunityRouter(router=>{
 if(!novaChatEnabled())return;
 router.get('/me/nova/chat/status',...communityReadMiddleware('read','required'),async(req,res)=>{
  if(getAuthenticatedPrincipal(req).user.roles.includes('ADMIN')){res.sendStatus(403);return;}
  res.setHeader('Cache-Control','no-store');
  try{
   const runtime=createNovaRuntime();
   const actual=process.env.NODE_ENV==='production'
     ?null
     :await availableLocalModel().catch(()=>null);

   const providers=runtime.registry.list().map(item=>({
     id:item.id,
     model:item.id==='OLLAMA'?actual:item.model,
     available:item.ready&&(item.id!=='OLLAMA'||Boolean(actual))
   }));

   res.json({
     available:providers.some(item=>item.available),
     history:novaHistoryEnabled(),
     providers:[
       {
         id:'AUTO',
         model:null,
         available:providers.some(item=>item.available)
       },
       ...providers
     ]
   });
   }catch{
     res.json({
       available:false,
       history:novaHistoryEnabled(),
       providers:[]
     });
   }
 });
 router.post('/me/nova/chat',...communityWriteMiddleware('interaction','json'),async(req,res,next)=>{
  const principal=getAuthenticatedPrincipal(req);
  if(principal.user.roles.includes('ADMIN')){res.sendStatus(403);return;}
  const input=body.safeParse(req.body);
  if(!input.success||Object.keys(req.query).length){res.sendStatus(400);return;}
  res.setHeader('Cache-Control','private, no-store');
  res.vary('Authorization');

  if(!novaChatEnabled()){
    res.sendStatus(503);
    return;
  }

  if(process.env.NODE_ENV==='production' &&
     (input.data.provider!=='AUTO' ||
      !input.data.externalConsent ||
      process.env.NOVA_EXTERNAL_PROVIDERS_ENABLED!=='true')){
    res.sendStatus(403);
    return;
  }

  const cid=input.data.conversationId;
  if(cid&&!novaHistoryEnabled()){res.sendStatus(404);return;}
  const key=principal.user.id;
  if(active.has(key)||active.size>=2){res.sendStatus(429);return;}
  active.add(key);
  const abort=new AbortController(),signal=AbortSignal.any([abort.signal,AbortSignal.timeout(90000)]);
  const disconnect=()=>abort.abort();
  res.once('close',disconnect);
  try{
   const token=readBearerToken(req);
   const person=getCommunityActor(req);
   const prompt=input.data.messages.at(-1)!.content;
   const messages=cid?[...await loadNovaMessages(person,cid),{role:'user',content:prompt}]:input.data.messages;
   
    const runtime=createNovaRuntime();

    const allowedExternalProviders:NovaProviderId[] =
      input.data.externalConsent &&
      process.env.NOVA_EXTERNAL_PROVIDERS_ENABLED==='true'
        ? ['GROQ','GEMINI','CLOUDFLARE']
        : [];

    const chatMessages:NovaMessage[]=[
      createNovaSystemMessage(),
      ...messages.map(item=>({
        role:item.role==='assistant'
          ? 'assistant' as const
          : 'user' as const,
        content:item.content
      }))
    ];

    const context=chatMessages.slice(1);

    const contextSize=()=>context.reduce(
      (total,item)=>total+item.content.length,
      chatMessages[0]?.content.length??0
    );

    while (
      context.length>1 &&
      (
        contextSize()>39000 ||
        context[0]?.role!=='user'
      )
    ) {
      context.shift();
    }

    const boundedMessages=[
      ...chatMessages.slice(0,1),
      ...context
    ];

    const started=Date.now();

    const result=await runtime.router.generate(
      {
        messages:boundedMessages,
        maxOutputTokens:2048,
        signal
      },
      {
        selection:input.data.provider,
        allowedExternalProviders
      }
    );

    signal.throwIfAborted();

    const fresh=await authenticateSession(token);

    if(
      !novaChatEnabled() ||
      fresh.user.id!==key ||
      fresh.session.id!==principal.session.id ||
      fresh.user.roles.includes('ADMIN')
    ){
      res.sendStatus(403);
      return;
    }

    const answer=result.content;

    if(cid&&answer&&!signal.aborted){
      await storeNovaExchange(person,cid,prompt,answer);
    }

    signal.throwIfAborted();

    res.set({
      'Content-Type':'application/x-ndjson; charset=utf-8',
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff'
    });

    const metadata={
      selection:input.data.provider,
      provider:result.provider,
      model:result.model,
      attemptedProviders:result.attemptedProviders,
      fallbackUsed:result.fallbackUsed,
      durationMs:Date.now()-started
    };

    console.info('[NOVA] Completed',metadata);

    if(!res.write(JSON.stringify(metadata)+'\n')){
      await once(res,'drain',{signal});
    }

    if(!res.write(JSON.stringify({text:answer})+'\n')){
      await once(res,'drain',{signal});
    }

    res.end('{"done":true}\n');

  }catch(error){
    console.error('[NOVA ERROR]', {
      name: error instanceof Error
        ? error.name
        : 'UnknownError',
      code: error instanceof NovaProviderError ||
            error instanceof NovaRoutingError
        ? error.code
        : undefined,
      provider: error instanceof NovaProviderError
        ? error.provider
        : undefined
    });

    if(!abort.signal.aborted){
    if(res.headersSent)res.end('{"error":"NOVA_UNAVAILABLE"}\n');
    else if(signal.aborted||error instanceof TypeError||error instanceof SyntaxError)res.sendStatus(503);
    else if(error instanceof NovaProviderError||error instanceof NovaRoutingError)res.sendStatus(503);else next(error);
   }
  }finally{res.off('close',disconnect);active.delete(key);}
 });
});
