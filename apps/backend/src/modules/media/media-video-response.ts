import type {Request,Response} from 'express';
import { CommunityError } from '../../errors/community.error.js';
import { VIDEO_MAX_BYTES } from './media-file.limits.js';
let active=0;
// Authenticated delivery uses a bounded complete response, not an unprotected static URL.
// Range reads still go through the same authorization/hash verification.
export async function sendCommunityVideo(req:Request,res:Response,read:()=>Promise<Buffer>):Promise<void>{
 if(active>=2)throw new CommunityError('RATE_LIMIT_EXCEEDED');active++;
 try{
  const bytes=await read();if(bytes.length<1||bytes.length>VIDEO_MAX_BYTES)throw new CommunityError('MEDIA_UNAVAILABLE');
  if(res.destroyed)return;
  res.set({'Content-Type':'video/mp4','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'});
  let start=0,end=bytes.length-1;const range=req.headers.range;
  if(range!==undefined){
   const m=/^bytes=(\d*)-(\d*)$/.exec(range);let valid=!!m&&!!(m[1]||m[2]);
   if(m&&valid){if(!m[1]){const suffix=Number(m[2]);valid=Number.isSafeInteger(suffix)&&suffix>0;start=Math.max(0,bytes.length-suffix);}else{start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),end):end;valid=Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<bytes.length&&end>=start;}}
   if(!valid){res.status(416).set('Content-Range',`bytes */${bytes.length}`).end();return;}
   res.status(206).set('Content-Range',`bytes ${start}-${end}/${bytes.length}`);
  }else res.status(200);
  res.set('Content-Length',String(end-start+1));
  await new Promise<void>((resolve)=>{const done=()=>{res.off('finish',done);res.off('close',done);resolve();};res.once('finish',done);res.once('close',done);res.end(bytes.subarray(start,end+1));});
 }finally{active--;}
}
