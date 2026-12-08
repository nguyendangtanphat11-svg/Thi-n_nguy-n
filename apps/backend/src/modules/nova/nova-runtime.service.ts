import {buildNovaContext, isNovaGuideKey, type NovaGuideKey} from './nova-fixture.provider.js';
export type RuntimeEnv = Readonly<Record<string,string|undefined>>;
export type RuntimeConfig = Readonly<{model:'qwen3:8b';timeoutMs:number}>;
export function runtimeConfig(env:RuntimeEnv):RuntimeConfig|null {
  if(env.NODE_ENV!=='development'||env.NOVA_RUNTIME_GUIDE_ENABLED!=='true'||env.NOVA_PROVIDER!=='OLLAMA'||env.OLLAMA_BASE_URL!=='http://127.0.0.1:11434'||env.OLLAMA_MODEL!=='qwen3:8b')return null;
  const raw=env.NOVA_REQUEST_TIMEOUT_MS??'120000';
  if(!/^[0-9]{4,6}$/.test(raw))return null;
  const timeoutMs=Number(raw);if(timeoutMs<1000||timeoutMs>120000)return null;
  return Object.freeze({model:'qwen3:8b',timeoutMs});
}
export function parseGuideBody(body:unknown):NovaGuideKey|null {
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||!Object.hasOwn(body,'guideKey'))return null;
  const key=(body as Record<string,unknown>).guideKey;
  return isNovaGuideKey(key)?key:null;
}
const concise:Readonly<Record<NovaGuideKey,string>>=Object.freeze({
 SYSTEM_OVERVIEW:'Community Connect gồm các phân hệ cộng đồng, hỗ trợ và tổ chức. Hãy phân biệt tính năng thử nghiệm với tính năng đã triển khai.',
 PRIVACY:'Bảo vệ mật khẩu, mã xác thực và thông tin cá nhân. Dùng cài đặt quyền riêng tư và chức năng báo cáo phù hợp.',
 REPORT_HELP:'Dùng chức năng báo cáo đã mở hoặc kênh hỗ trợ chính thức. Không tự đi xác minh sự cố nguy hiểm.',
 ACCOUNT_HELP:'Quản lý hồ sơ trong cài đặt tài khoản. Không chia sẻ mật khẩu hoặc mã xác thực với Nova.'
});
export type RuntimeReply=Readonly<{guideKey:NovaGuideKey;answer:string;mode:'OLLAMA_SELECTED_GUIDE'|'OFFLINE_GUIDE';previewOnly:true}>;
async function boundedJson(res:Response):Promise<unknown>{
 if(!res.ok||!res.body||!res.headers.get('content-type')?.toLowerCase().includes('application/json')){await res.body?.cancel();throw new Error('MODEL_UNAVAILABLE');}
 const reader=res.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,text='';
 try{for(;;){const item=await reader.read();if(item.done)break;size+=item.value.byteLength;if(size>65536)throw new Error('MODEL_RESPONSE_LIMIT');text+=decoder.decode(item.value,{stream:true});}text+=decoder.decode();return JSON.parse(text) as unknown;}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export function approvedReply(key:NovaGuideKey,mode:'FULL'|'SHORT'|'FALLBACK'):RuntimeReply{
 const ctx=buildNovaContext(key);if(!ctx)throw new Error('INVALID_GUIDE');
 return Object.freeze({guideKey:key,answer:mode==='SHORT'?concise[key]:ctx.answer,mode:mode==='FALLBACK'?'OFFLINE_GUIDE':'OLLAMA_SELECTED_GUIDE',previewOnly:true});
}
export function createRuntimeGuide(config:RuntimeConfig,transport:typeof fetch=fetch){
 let active=false;let nextAt=0;
 return async (key:NovaGuideKey):Promise<RuntimeReply>=>{
  const ctx=buildNovaContext(key);if(!ctx)throw new Error('INVALID_GUIDE');
  if(active||Date.now()<nextAt)return approvedReply(key,'FALLBACK');
  active=true;nextAt=Date.now()+5000;
  try{
   const response=await transport('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(config.timeoutMs),body:JSON.stringify({model:config.model,stream:false,think:false,messages:[{role:'system',content:'Choose FULL or SHORT for a curated software guide. Return only one of those words.'},{role:'user',content:JSON.stringify({question:ctx.question,FULL:ctx.answer,SHORT:concise[key]})}],options:{temperature:0,num_predict:16,num_ctx:2048}})});
   const raw=await boundedJson(response);
   if(!raw||typeof raw!=='object')return approvedReply(key,'FALLBACK');
   const r=raw as {done?:unknown;message?:{role?:unknown;content?:unknown}};
   if(r.done!==true||r.message?.role!=='assistant'||typeof r.message.content!=='string')return approvedReply(key,'FALLBACK');
   const choice=r.message.content.trim();return approvedReply(key,choice==='FULL'||choice==='SHORT'?choice:'FALLBACK');
  }catch{return approvedReply(key,'FALLBACK');}finally{active=false;nextAt=Date.now()+5000;}
 };
}
