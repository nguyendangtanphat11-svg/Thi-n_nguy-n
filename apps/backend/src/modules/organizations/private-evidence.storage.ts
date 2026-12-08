import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { open, realpath, lstat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { MAX_EVIDENCE_BYTES, validEvidenceKey, evidenceBytes, sha256 } from './private-evidence.policy.js';
function inside(a:string,b:string){const r=relative(a,b);return r===''||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));}
async function rootPath(){
  const raw=process.env.ORGANIZATION_EVIDENCE_ROOT;
  const media=process.env.STORAGE_LOCAL_ROOT;
  if(process.env.NODE_ENV!=='development'&&process.env.NODE_ENV!=='test') throw new Error('EVIDENCE_DISABLED');
  if(!raw||!media||!isAbsolute(raw)||!isAbsolute(media)) throw new Error('EVIDENCE_DISABLED');
  const root=await realpath(raw),shared=await realpath(media);
  if(inside(root,shared)||inside(shared,root)||inside(resolve(process.cwd()),root)) throw new Error('EVIDENCE_ROOT_UNSAFE');
  if(!(await lstat(raw)).isDirectory()||(await lstat(raw)).isSymbolicLink()) throw new Error('EVIDENCE_ROOT_UNSAFE');
  return root;
}
// The root must be created by the operator and writable only by the backend account.
export async function writePrivateEvidence(text:string){
  const bytes=evidenceBytes(text),root=await rootPath(),key=randomBytes(16).toString('hex')+'.txt';
  const fd=await open(resolve(root,key),'wx',0o600);
  try{await fd.writeFile(bytes);await fd.sync();}finally{await fd.close();}
  return {key,size:BigInt(bytes.length)};
}
export async function readPrivateEvidence(key:string,expectedSize:bigint){
  if(!validEvidenceKey(key)||expectedSize<=0n||expectedSize>BigInt(MAX_EVIDENCE_BYTES)) throw new Error('INVALID_EVIDENCE');
  const root=await rootPath(),path=resolve(root,key),stat=await lstat(path);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||await realpath(path)!==path) throw new Error('INVALID_EVIDENCE');
  const fd=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
  try{
    const opened=await fd.stat();
    if(!opened.isFile()||opened.nlink!==1||opened.dev!==stat.dev||opened.ino!==stat.ino||BigInt(opened.size)!==expectedSize) throw new Error('INVALID_EVIDENCE');
    const buffer=Buffer.alloc(MAX_EVIDENCE_BYTES+1);
    let offset=0;while(offset<buffer.length){const {bytesRead}=await fd.read(buffer,offset,buffer.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
    const bytes=buffer.subarray(0,offset);
    if(BigInt(bytes.length)!==expectedSize)throw new Error('INVALID_EVIDENCE');
    const content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);evidenceBytes(content);
    return {content,digest:sha256(bytes)};
  }finally{await fd.close();}
}
