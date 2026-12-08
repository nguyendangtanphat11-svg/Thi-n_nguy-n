import {
  getVideoUploadMaxBytes,
  getVideoUploadMaxSeconds,
} from "./media-file.limits.js";
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, readFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CommunityError } from '../../errors/community.error.js';

const run=promisify(execFile);
let active=false;
export function isMp4(bytes:Buffer):boolean{return bytes.length>=16&&bytes.toString('ascii',4,8)==='ftyp'&&bytes.readUInt32BE(0)>=16&&bytes.readUInt32BE(0)<=bytes.length;}
function invalid():never{throw new CommunityError('INVALID_REQUEST_BODY');}
const bounded={maxBuffer:1024*1024,windowsHide:true,timeout:15_000};
async function probe(file:string,format:string){
 const args=['-v','error','-protocol_whitelist','file,pipe','-f',format,'-show_entries','format=duration:stream=codec_type,width,height,avg_frame_rate,duration','-of','json',file];
 const {stdout}=await run('ffprobe',args,bounded);
 const data=JSON.parse(stdout) as {format?:{duration?:string};streams?:{codec_type?:string;width?:number;height?:number;avg_frame_rate?:string;duration?:string}[]};
 const duration=Number(data.format?.duration);const streams=data.streams??[];const video=streams.filter(s=>s.codec_type==='video');
 if(!Number.isFinite(duration)||duration<=0||duration>getVideoUploadMaxSeconds()||video.length!==1||streams.length>3)invalid();
 const v=video[0]!;const width=v.width??0,height=v.height??0;const [a,b]=String(v.avg_frame_rate??'0/0').split('/').map(Number);const fps=Number(a)/Number(b);
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||width>3840||height>3840||width*height>3840*2160||!Number.isFinite(fps)||fps<=0||fps>60)invalid();
 return {duration,width,height};
}
// Native decoder is opt-in, bounded and re-encodes instead of storing untrusted input.
export async function canonicalVideo(input:Buffer, mime:string){
 if(input.length>getVideoUploadMaxBytes())throw new CommunityError('PAYLOAD_TOO_LARGE');
 const format=mime==='video/mp4'&&isMp4(input)?'mov':mime==='video/webm'&&input.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))?'matroska':null;
 if(!format)throw new CommunityError('UNSUPPORTED_MEDIA_TYPE');
 if(active)throw new CommunityError('RATE_LIMIT_EXCEEDED');active=true;
 let dir:string|undefined;
 try{
  dir=await mkdtemp(path.join(tmpdir(),'cc-video-'));const source=path.join(dir,'input'),output=path.join(dir,'output.mp4');
  await writeFile(source,input,{flag:'wx',mode:0o600});const before=await probe(source,format);
  await run('ffmpeg',['-nostdin','-v','error','-xerror','-max_alloc','134217728','-protocol_whitelist','file,pipe','-threads','2','-f',format,'-i',source,'-map','0:v:0','-map','0:a:0?','-map_metadata','-1','-map_chapters','-1','-sn','-dn','-filter_threads','1','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-c:v','libx264','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-threads','2','-c:a','aac','-b:a','128k','-movflags','+faststart','-t',String(getVideoUploadMaxSeconds()),'-fs',String(getVideoUploadMaxBytes()),'-f','mp4','-n',output],{...bounded,timeout:180_000});
  const size=(await stat(output)).size;if(size<16||size>getVideoUploadMaxBytes())throw new CommunityError('PAYLOAD_TOO_LARGE');
  const after=await probe(output,'mov');if(Math.abs(after.duration-before.duration)>1)invalid();
  const bytes=await readFile(output);if(!isMp4(bytes)||bytes.length!==size)invalid();
  return {bytes,width:after.width,height:after.height};
 }catch(e){if(e instanceof CommunityError)throw e;if((e as NodeJS.ErrnoException)?.code==='ENOENT')throw new CommunityError('COMMUNITY_SERVICE_UNAVAILABLE');throw new CommunityError('INVALID_REQUEST_BODY');}
 finally{try{if(dir)await rm(dir,{recursive:true,force:true});}finally{active=false;}}
}
