import type {RequestHandler} from 'express';
import {CommunityError} from '../../errors/community.error.js';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {withMediaUploadSlot} from '../media/media-upload-budget.js';
import {parseMediaMultipart} from '../media/media-upload.multipart.js';
import {MAX_MESSENGER_FILE} from './messenger-media.policy.js';
import {authorizeMessengerUpload,sendMessengerAttachment} from './messenger-media.service.js';
export const uploadMessengerAttachment:RequestHandler=async(req,res,next)=>{
 const controller=new AbortController();const abort=()=>controller.abort();const close=()=>{if(!res.writableFinished)abort();};req.once('aborted',abort);res.once('close',close);
 try{
  if(req.body!==undefined||Object.keys(req.query).length!==0||req.destroyed||res.destroyed)throw new CommunityError('INVALID_REQUEST_BODY');
  const length=req.headers['content-length'];if(typeof length!=='string'||!/^[0-9]{1,16}$/.test(length)||Number(length)<1)throw new CommunityError('INVALID_REQUEST_BODY');if(Number(length)>MAX_MESSENGER_FILE+65536)throw new CommunityError('PAYLOAD_TOO_LARGE');
  const actor=getCommunityActor(req);const receipt=await withMediaUploadSlot(async()=>{await authorizeMessengerUpload(actor,req.params);const file=await parseMediaMultipart(req,'POST',controller.signal);return sendMessengerAttachment(actor,req.params,file,controller.signal);});
  if(!controller.signal.aborted&&!res.destroyed)res.status(201).json(receipt);
 }catch(e){if(!res.destroyed&&!res.headersSent)next(e);}finally{req.off('aborted',abort);res.off('close',close);}
};
