import { enqueueR2MediaDelete } from "../media/media-r2-delete-queue.service.js";
import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client.js";
import { adminMediaStates, adminMediaActionAllowed } from "./admin-media-policy.js";
import { createHash } from "node:crypto";
import { getPrismaClient } from "../../config/prisma.js";
import { CommunityError } from "../../errors/community.error.js";
import type { CommunityActor } from "../community/community.types.js";
import { buildCommunityPageWindow, finishCommunityPage } from "../community/community-pagination.js";
import { communityPageQuerySchema, communityIdSchema } from "../community/community.validator.js";
import { requireModerationTransactionAuthorization } from "./moderation.authorization.js";
import { createMediaReadRepository } from "../media/media.repository.js";
import { readVerifiedCommunityBytes, deleteCommittedCommunityMedia } from "../media/media-storage.service.js";
import { mapInteractionDatabaseError } from "../interactions/interaction-error.policy.js";
// FIX-PROD-02.5.4D.1
function gate() {

  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_ADMIN_MEDIA_READ_ENABLED !== "true" ||
      process.env.PROD_R2_READ_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }

    return;
  }

  if (
    process.env.MODERATION_REVIEW_ENABLED !== "true" ||
    !["development", "test"].includes(process.env.NODE_ENV ?? "")
  ) {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
async function readAdminPostMedia(actor:CommunityActor,postInput:unknown,mediaInput:unknown,video:boolean){
 const postId=BigInt(communityIdSchema.parse(postInput)),mediaId=BigInt(communityIdSchema.parse(mediaInput));
 async function load(){gate();return getPrismaClient().$transaction(async tx=>{
  await requireModerationTransactionAuthorization(tx,actor);
  const post=await tx.posts.findFirst({where:{id:postId,organization_id:null, group_id: null,deleted_at:null},select:{author_id:true}});
  if(!post)throw new CommunityError("NOT_FOUND");
  const link=await createMediaReadRepository(tx).findPostLinkedCandidate(mediaId,postId,post.author_id);
  if(!link||!["APPROVED","PENDING","HIDDEN","REJECTED"].includes(link.media.facts.status))throw new CommunityError("NOT_FOUND");
  const audit=await tx.audit_logs.findFirst({where:{entity_type:"MEDIA_FILE",entity_id:mediaId,action:{in:["COMMUNITY_MODERATION_APPROVE","COMMUNITY_AUTO_PUBLISH_MEDIA"]}},orderBy:{id:"desc"},select:{details:true}});
  const d=audit?.details;const hash=d&&typeof d==="object"&&!Array.isArray(d)&&typeof d.mediaSha256==="string"?d.mediaSha256:null;
  if(link.media.facts.status==="APPROVED"&&(!hash||!(/^[a-f0-9]{64}$/).test(hash)))throw new CommunityError("MEDIA_UNAVAILABLE");
  await requireModerationTransactionAuthorization(tx,actor);gate();return {link,hash};
 },{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}
 try{const before=await load();const mime=before.link.media.metadata.mime_type;
 if(video && mime!=="video/mp4")throw new CommunityError("NOT_FOUND");
 if(!video&&mime==="video/mp4")return {mimeType:mime,bytes:null};
 if(!video&&mime!=="image/jpeg"&&mime!=="image/png")throw new CommunityError("MEDIA_UNAVAILABLE");
 const bytes=await readVerifiedCommunityBytes(before.link.media);const after=await load();const fingerprint=(v:unknown)=>JSON.stringify(v,(_k,x:unknown)=>typeof x==="bigint"?x.toString():x);const hash=createHash("sha256").update(bytes).digest("hex");
  if(fingerprint(before)!==fingerprint(after)||(before.hash!==null&&before.hash!==hash))throw new CommunityError("MEDIA_UNAVAILABLE");
  return {mimeType:after.link.media.metadata.mime_type,bytes};
 }catch(e){throw mapInteractionDatabaseError(e);}
}

export async function readAdminPostImage(actor:CommunityActor,postInput:unknown,mediaInput:unknown){const m=await readAdminPostMedia(actor,postInput,mediaInput,false);return m.bytes===null?{mimeType:m.mimeType}:{mimeType:m.mimeType,imageBase64:m.bytes.toString("base64")};}
export async function readAdminPostVideo(actor:CommunityActor,postInput:unknown,mediaInput:unknown){const m=await readAdminPostMedia(actor,postInput,mediaInput,true);if(!m.bytes)throw new CommunityError("NOT_FOUND");return m.bytes;}

const mimeTypes = ['image/jpeg','image/png','video/mp4'] as const;
const listSchema = communityPageQuerySchema.extend({
  q:z.string().trim().min(1).max(100).optional(),
  status:z.enum(adminMediaStates).optional(),
  type:z.enum(['IMAGE','VIDEO']).optional(),
  visibility:z.enum(['PUBLIC','PRIVATE']).optional(),
});
const manageSchema=z.strictObject({postId:communityIdSchema,action:z.enum(['HIDE','DELETE','REQUEUE']),
  revision:z.string().regex(/^[0-9a-f]{64}$/)});
function revision(value:unknown):string {
  return createHash('sha256').update(JSON.stringify(value,(_key,v:unknown)=>typeof v==='bigint'?v.toString():v)).digest('hex');
}
function writeGate() {

  gate();

  if (process.env.NODE_ENV === "production") {

    if (
      process.env.PROD_ADMIN_MEDIA_DELETE_ENABLED !== "true" ||
      process.env.PROD_R2_DELETE_QUEUE_ENABLED !== "true" ||
      process.env.PROD_R2_WRITE_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }

    return;
  }

  if (process.env.MODERATION_WRITE_ENABLED !== "true") {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }
}
// Reuse the canonical link repository: single personal-post attachment, active owner,
// canonical storage metadata and no unrelated or profile usage. No storage path in DTO.
async function loadLink(tx:Prisma.TransactionClient,postId:bigint,mediaId:bigint,moderator:bigint){
  const post=await tx.posts.findFirst({where:{id:postId,organization_id:null, group_id: null,deleted_at:null,author_id:{not:moderator}},
    select:{id:true,author_id:true,status:true,updated_at:true}});
  if(!post)return null;
  const link=await createMediaReadRepository(tx).findPostLinkedCandidate(mediaId,postId,post.author_id);
  if(!link||!adminMediaStates.some(s=>s===link.media.facts.status))return null;
  return {link,revision:revision({post,link})};
}
export async function listAdminPostMedia(actor:CommunityActor,input:unknown) {
  gate();const query=listSchema.parse(input),window=buildCommunityPageWindow(query);
  try{return await getPrismaClient().$transaction(async tx=>{
    const moderator=await requireModerationTransactionAuthorization(tx,actor);
    const term=query.q?.replace(/[\\%_]/g,c=>'\\'+c);
    const exact=communityIdSchema.safeParse(query.q);
    const search:Prisma.post_mediaWhereInput[]=term?[{media_files:{is:{original_name:{contains:term}}}},{posts:{is:{title:{contains:term}}}}]:[];
    if(exact.success)search.push({media_id:BigInt(exact.data)},{post_id:BigInt(exact.data)},{media_files:{is:{uploaded_by:BigInt(exact.data)}}});
    const rows=await tx.post_media.findMany({where:{AND:[
      {posts:{organization_id:null, group_id: null,deleted_at:null,author_id:{not:moderator},users:{is:{status:'ACTIVE',deleted_at:null}}},
       media_files:{deleted_at:null,status:query.status??{in:[...adminMediaStates]},mime_type:query.type==='VIDEO'?'video/mp4':{in:query.type==='IMAGE'?['image/jpeg','image/png']:[...mimeTypes]},
        ...(query.visibility?{visibility:query.visibility}:{})}},
      ...(window.beforeId===null?[]:[{id:{lt:window.beforeId}}]),...(search.length?[{OR:search}]:[])]},
      select:{id:true,post_id:true,media_id:true,posts:{select:{title:true,author_id:true}},media_files:{select:{users:{select:{user_profiles:{select:{display_name:true,profile_visibility:true}}}}}}},
      orderBy:{id:'desc'},take:window.take});
    const page=finishCommunityPage(rows,query,row=>row.id);
    const items=[];
    for(const row of page.items){
      const candidate=await loadLink(tx,row.post_id,row.media_id,moderator);
      if(!candidate)continue;
      const m=candidate.link.media.metadata,profile=row.media_files.users.user_profiles;
      items.push({id:String(row.id),postId:String(row.post_id),mediaId:String(m.id),ownerId:String(row.posts.author_id),
        owner:profile?.profile_visibility==='PUBLIC'?profile.display_name:null,postTitle:row.posts.title,originalName:m.original_name,
        mimeType:m.mime_type,sizeBytes:String(m.file_size),status:m.status,visibility:m.visibility,createdAt:m.created_at.toISOString(),revision:candidate.revision});
    }
    await requireModerationTransactionAuthorization(tx,actor);gate();return {items,nextCursor:page.nextCursor};
  },{isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable"});}catch(e){throw mapInteractionDatabaseError(e);}
}
export async function manageAdminMedia(
  actor:CommunityActor,
  mediaInput:unknown,
  input:unknown
){
  writeGate();

  const mediaId=BigInt(
    communityIdSchema.parse(mediaInput)
  );

  const body=manageSchema.parse(input);
  const postId=BigInt(body.postId);

  const production = process.env.NODE_ENV === "production";

  if (production && body.action !== "DELETE") {
    throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
  }

  try{

    const verified = production
      ? await (async () => {

          const snapshot = await getPrismaClient().$transaction(
            async tx => {

              const admin =
                await requireModerationTransactionAuthorization(tx, actor);

              const candidate =
                await loadLink(tx, postId, mediaId, admin);

              if (!candidate) {
                throw new CommunityError("NOT_FOUND");
              }

              if (
                candidate.revision !== body.revision ||
                !adminMediaActionAllowed(
                  candidate.link.media.facts.status,
                  body.action
                )
              ) {
                throw new CommunityError("CONFLICT");
              }

              await requireModerationTransactionAuthorization(tx, actor);

              return candidate;
            },
            { isolationLevel: "ReadCommitted" }
          );

          const hash = createHash("sha256")
            .update(await readVerifiedCommunityBytes(snapshot.link.media))
            .digest("hex");

          return { snapshot, hash };

        })()
      : null;

    const result=await getPrismaClient().$transaction(async tx=>{

      const admin=await requireModerationTransactionAuthorization(tx,actor);

      if (verified) {

        const owner = verified.snapshot.link.media.facts.uploader.id;

        await tx.$queryRaw`
          SELECT id FROM users
          WHERE id = ${owner}
          FOR UPDATE
        `;

        await tx.$queryRaw`
          SELECT id FROM posts
          WHERE id = ${postId}
          FOR UPDATE
        `;

        await tx.$queryRaw`
          SELECT id FROM media_files
          WHERE id = ${mediaId}
          FOR UPDATE
        `;

        const fk = await tx.$queryRaw<
          {enabled: bigint | number}[]
        >`SELECT @@foreign_key_checks AS enabled`;

        if (Number(fk[0]?.enabled) !== 1) {
          throw new CommunityError("CONFLICT");
        }

        const refs = await tx.$queryRaw<
          {table_name: string; delete_rule: string}[]
        >`
          SELECT k.TABLE_NAME AS table_name,
                 r.DELETE_RULE AS delete_rule
          FROM information_schema.KEY_COLUMN_USAGE k
          JOIN information_schema.REFERENTIAL_CONSTRAINTS r
            ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
           AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
           AND r.TABLE_NAME = k.TABLE_NAME
          WHERE k.REFERENCED_TABLE_SCHEMA = DATABASE()
            AND k.REFERENCED_TABLE_NAME = 'media_files'
        `;

        const expected: Record<string, number> = {
          campaign_media: 1,
          campaign_reports: 1,
          campaign_updates: 1,
          community_groups: 2,
          handover_media: 1,
          incident_media: 1,
          incident_updates: 1,
          locations: 1,
          message_attachments: 1,
          organizations: 2,
          post_media: 1,
          resource_images: 1,
          support_request_media: 1,
          support_requests: 1,
          support_updates: 1,
          user_profiles: 2,
          verification_documents: 1,
          volunteer_task_updates: 1,
        };

        const actual: Record<string, number> = {};

        for (const ref of refs) {

          if (
            !Object.hasOwn(expected, ref.table_name) ||
            !["RESTRICT", "NO ACTION"].includes(ref.delete_rule)
          ) {
            throw new CommunityError("CONFLICT");
          }

          actual[ref.table_name] =
            (actual[ref.table_name] ?? 0) + 1;
        }

        if (Object.entries(expected).some(
          ([name, count]) => actual[name] !== count
        )) {
          throw new CommunityError("CONFLICT");
        }
      }

      const candidate=await loadLink(tx,postId,mediaId,admin);

      if (
        verified &&
        candidate?.revision !== verified.snapshot.revision
      ) {
        throw new CommunityError("CONFLICT");
      }

      if(!candidate){
        throw new CommunityError('NOT_FOUND');
      }

      const m=candidate.link.media;

      if(
        candidate.revision!==body.revision||
        !adminMediaActionAllowed(m.facts.status,body.action)
      ){
        throw new CommunityError('CONFLICT');
      }

      // ADMIN-02C.3
      if(body.action==='DELETE'){

        // Prevent deletion if the file is used anywhere else.
        const exclusive:Prisma.media_filesWhereInput={
          id:mediaId,
          uploaded_by:m.facts.uploader.id,
          deleted_at:null,
          post_media:{
            some:{post_id:postId},
            every:{post_id:postId}
          },
          campaign_media:{is:null},
          campaign_reports:{none:{}},
          campaign_updates:{none:{}},
          handover_media:{none:{}},
          incident_media:{none:{}},
          incident_updates:{none:{}},
          locations:{none:{}},
          message_attachments:{none:{}},
          resource_images:{none:{}},
          support_request_media:{none:{}},
          support_requests:{none:{}},
          support_updates:{none:{}},
          verification_documents:{none:{}},
          volunteer_task_updates:{none:{}},
          organizations_organizations_logo_idTomedia_files:{none:{}},
          organizations_organizations_cover_idTomedia_files:{none:{}},
          community_groups_community_groups_avatar_idTomedia_files:{none:{}},
          community_groups_community_groups_cover_idTomedia_files:{none:{}},
          user_profiles_user_profiles_avatar_idTomedia_files:{none:{}},
          user_profiles_user_profiles_cover_idTomedia_files:{none:{}}
        };

        if(
          !await tx.media_files.findFirst({
            where:exclusive,
            select:{id:true}
          })
        ){
          throw new CommunityError('CONFLICT');
        }

        // Preserve reported content and appeal evidence.
        const reports=await tx.reports.count({
          where:{
            OR:[
              {post_id:postId},
              {comments:{is:{post_id:postId}}}
            ]
          }
        });

        const groupReports=await tx.group_content_reports.count({
          where:{
            OR:[
              {post_id:postId},
              {comments:{is:{post_id:postId}}}
            ]
          }
        });

        const appeals=await tx.appeals.count({
          where:{
            audit_logs:{
              is:{
                OR:[
                  {
                    entity_type:'MEDIA_FILE',
                    entity_id:mediaId
                  },
                  {
                    entity_type:'POST',
                    entity_id:postId
                  }
                ]
              }
            }
          }
        });

        if(reports||groupReports||appeals){
          throw new CommunityError('CONFLICT');
        }

        // Verify the canonical file before changing the database.
        if (!production) await readVerifiedCommunityBytes(m);

        const removedLink=await tx.post_media.deleteMany({
          where:{
            post_id:postId,
            media_id:mediaId
          }
        });

        if(removedLink.count!==1){
          throw new CommunityError('CONFLICT');
        }

        const removedMedia=await tx.media_files.deleteMany({
          where:{
            ...exclusive,
            post_media:{none:{}}
          }
        });

        if(removedMedia.count!==1){
          throw new CommunityError('CONFLICT');
        }

        // Restore contiguous media ordering.
        const remaining=await tx.post_media.findMany({
          where:{post_id:postId},
          select:{id:true,sort_order:true},
          orderBy:[
            {sort_order:'asc'},
            {id:'asc'}
          ]
        });

        for(let i=0;i<remaining.length;i++){

          const link=remaining[i];

          if(link&&link.sort_order!==i){
            await tx.post_media.update({
              where:{id:link.id},
              data:{sort_order:i}
            });
          }
        }

        await tx.posts.update({
          where:{id:postId},
          data:{updated_at:new Date()}
        });

        // Production: persist deletion job before committing.
        if (production) {

          if (!verified) {
            throw new CommunityError("CONFLICT");
          }

          await enqueueR2MediaDelete(
            tx,
            m,
            admin,
            verified.hash
          );

          await requireModerationTransactionAuthorization(tx,actor);
          writeGate();

          return {
            id: String(mediaId),
            status: "DELETED",
            cleanup: null
          };
        }

        // Cleanup metadata only; no media content or backup.
        const cleanup=await tx.audit_logs.create({
          data:{
            actor_id:admin,
            entity_type:'MEDIA_FILE',
            entity_id:mediaId,
            action:'COMMUNITY_ADMIN_MEDIA_HARD_DELETE',
            details:{
              postId:String(postId),
              storageCleanup:'PENDING',
              storageKey:m.storage.key
            }
          },
          select:{id:true}
        });

        await requireModerationTransactionAuthorization(tx,actor);
        writeGate();

        return {
          id:String(mediaId),
          status:'DELETED',
          cleanup:{
            auditId:cleanup.id,
            candidate:m
          }
        };
      }

      const next=body.action==='REQUEUE'
        ?'PENDING'
        :'HIDDEN';

      const updated=await tx.media_files.updateMany({
        where:{
          id:mediaId,
          uploaded_by:m.facts.uploader.id,
          deleted_at:null,
          status:m.facts.status,
          visibility:m.facts.visibility==="PUBLIC"
            ?"PUBLIC"
            :"PRIVATE"
        },
        data:{status:next}
      });

      if(updated.count!==1){
        throw new CommunityError('CONFLICT');
      }

      await tx.audit_logs.create({
        data:{
          actor_id:admin,
          entity_type:'MEDIA_FILE',
          entity_id:mediaId,
          action:'COMMUNITY_ADMIN_MEDIA_'+body.action,
          details:{
            postId:body.postId,
            previousStatus:m.facts.status,
            status:next
          }
        },
        select:{id:true}
      });

      await requireModerationTransactionAuthorization(tx,actor);
      writeGate();

      return {
        id:String(mediaId),
        status:next,
        cleanup:null
      };

    },{
      isolationLevel: process.env.NODE_ENV === "production" ? "ReadCommitted" : "Serializable",
      timeout:30000
    });

    // Filesystem changes occur only after confirmed DB commit.
    if(result.cleanup){

      try{

        await deleteCommittedCommunityMedia(
          result.cleanup.candidate
        );

      }catch{

        console.error(
          '[ADMIN_MEDIA] Storage cleanup pending',
          {mediaId:String(mediaId)}
        );

        return {
          id:result.id,
          status:result.status,
          storageCleanup:'PENDING'
        };
      }

      try{

        await getPrismaClient().audit_logs.update({
          where:{id:result.cleanup.auditId},
          data:{
            details:{
              postId:String(postId),
              storageCleanup:'DONE'
            }
          }
        });

      }catch{
        console.error(
          '[ADMIN_MEDIA] Cleanup audit update failed',
          {mediaId:String(mediaId)}
        );
      }

      return {
        id:result.id,
        status:result.status,
        storageCleanup:'DONE'
      };
    }

    return {
      id:result.id,
      status:result.status,
      ...(production && result.status === "DELETED"
        ? { storageCleanup: "QUEUED" }
        : {})
    };

  }catch(e){
    throw mapInteractionDatabaseError(e);
  }
}
