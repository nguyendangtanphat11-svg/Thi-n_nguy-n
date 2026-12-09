import {CommunityError} from '../../errors/community.error.js';
import type {CommunityActor} from '../community/community.types.js';
import type {MediaRepositoryCandidate} from '../media/media-repository.types.js';
import {getCommunityStoragePurpose} from '../media/media-storage-key.js';
import {readVerifiedCommunityBytes} from '../media/media-storage.service.js';
import {sameMediaAccessSnapshot} from '../media/media-access.policy.js';
import {getRequest,readSupport as writeSupport} from './repository.js';
import {assertOwner} from './policy.js';

function candidate(actor:CommunityActor,requestId:bigint,mediaId:bigint) {
  return writeSupport(actor,async(tx,user):Promise<MediaRepositoryCandidate>=>{
    const request=await getRequest(tx,requestId);
    assertOwner(user.userId,request.requester_id);
    const link=await tx.support_request_media.findFirst({
      where:{support_request_id:requestId,media_id:mediaId},
      select:{media_files:{select:{id:true,uploaded_by:true,deleted_at:true,visibility:true,status:true,
        mime_type:true,file_size:true,original_name:true,created_at:true,storage_key:true,storage_provider:true}}},
    });
    const media=link?.media_files;
    if(!media||media.uploaded_by!==user.userId||media.deleted_at!==null||media.visibility!=='PRIVATE'||
       media.status!=='APPROVED'||!['image/png','image/jpeg'].includes(media.mime_type)||
       media.storage_provider!=='LOCAL'||getCommunityStoragePurpose(media.storage_key)!=='POST') {
      throw new CommunityError('NOT_FOUND');
    }
    return {
      metadata:{id:media.id,mime_type:media.mime_type,file_size:media.file_size,
        original_name:media.original_name,created_at:media.created_at,visibility:media.visibility,status:media.status},
      facts:{id:media.id,uploader:{id:user.userId,status:user.principal.user.status,deletedAt:null},
        deletedAt:media.deleted_at,visibility:media.visibility,status:media.status},
      storage:{key:media.storage_key,provider:'LOCAL'},purpose:'POST',
    };
  });
}

export async function readSupportImage(actor:CommunityActor,requestId:bigint,mediaId:bigint) {
  const before=await candidate(actor,requestId,mediaId);
  const bytes=await readVerifiedCommunityBytes(before);
  const after=await candidate(actor,requestId,mediaId);
  if(!sameMediaAccessSnapshot(before,after))throw new CommunityError('MEDIA_UNAVAILABLE');
  return {mimeType:before.metadata.mime_type,imageBase64:bytes.toString('base64')};
}
