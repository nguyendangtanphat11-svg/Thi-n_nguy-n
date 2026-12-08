import {randomUUID,createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat,open,realpath,unlink} from 'node:fs/promises';
import path from 'node:path';
import {CommunityError} from '../../errors/community.error.js';
import {MAX_MESSENGER_FILE,validMessengerKey} from './messenger-media.policy.js';
const fail=():never=>{throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');};
const digest=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
// Must be an existing dedicated directory outside the web root, writable only by the service account.
async function rootPath(){
 const root=process.env.MESSENGER_MEDIA_ROOT;if(!root||!path.isAbsolute(root))return fail();
 const canonical=path.resolve(root);const base=path.parse(canonical).root;if(canonical===base)return fail();
 let current=base;
 for(const part of path.relative(base,canonical).split(path.sep)){
  current=path.join(current,part);const s=await lstat(current);
  if(!s.isDirectory()||s.isSymbolicLink()||path.relative(current,await realpath(current))!=='')return fail();
 }
 const stat=await lstat(canonical);if(process.platform!=='win32'&&((stat.mode&0o077)!==0||(process.getuid&&stat.uid!==process.getuid())))return fail();
 return canonical;
}
async function filePath(key:string){if(!validMessengerKey(key))return fail();return path.join(await rootPath(),key);}
export async function storeMessengerBytes(bytes:Buffer){
 if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>MAX_MESSENGER_FILE)return fail();
 const key=randomUUID()+'.'+digest(bytes),file=await filePath(key);const handle=await open(file,'wx',0o600);
 try{await handle.writeFile(bytes);await handle.sync();await handle.close();return key;}
 catch(e){await handle.close().catch(()=>{});await unlink(file).catch(()=>{});throw e;}
}
export async function readMessengerBytes(key:string,size:bigint){
 if(size<1n||size>BigInt(MAX_MESSENGER_FILE))return fail();const file=await filePath(key),before=await lstat(file);
 if(!before.isFile()||before.isSymbolicLink()||before.nlink!==1||BigInt(before.size)!==size)return fail();
 const handle=await open(file,constants.O_RDONLY|(process.platform==='win32'?0:constants.O_NOFOLLOW));
 try{const s=await handle.stat();if(!s.isFile()||s.ino!==before.ino||s.dev!==before.dev||s.size!==before.size||s.nlink!==1)return fail();
 const bytes=Buffer.alloc(Number(size));let offset=0;while(offset<bytes.length){const r=await handle.read(bytes,offset,bytes.length-offset,offset);if(!r.bytesRead)return fail();offset+=r.bytesRead;}
 const extra=await handle.read(Buffer.alloc(1),0,1,offset);if(extra.bytesRead!==0||digest(bytes)!==key.split('.')[1])return fail();return bytes;
 }finally{await handle.close();}
}
