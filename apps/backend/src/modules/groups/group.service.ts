import { getPrismaClient } from "../../config/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CommunityActor } from "../community/community.types.js";
import { CommunityError } from "../../errors/community.error.js";
import { groupSession, groupAccess, requireGroupActor } from "./group.authorization.js";
import { groupDto, ruleDto, groupSelect } from "./group.dto.js";
import { validateReferences, logGroup, listGroups } from "./group.repository.js";
import { groupAdminCapabilities, groupModerationAvailable } from "./group-admin-capabilities.js";
import { countGroupMembers } from "./group-statistics.repository.js";
import type { CreateGroup, UpdateGroup, UpdateSettings, CreateRule, UpdateRule } from "./group.validator.js";
function enabled() { if (process.env.GROUP_MANAGEMENT_ENABLED !== "true" || !["development","test"].includes(process.env.NODE_ENV ?? "")) throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE"); }
function run<T>(actor:CommunityActor, work:(tx:Prisma.TransactionClient,userId:bigint)=>Promise<T>) {
  enabled(); requireGroupActor(actor);
  return getPrismaClient().$transaction(async tx=>{const userId=await groupSession(tx,actor); const result=await work(tx,userId); await groupSession(tx,actor); return result;},{isolationLevel:"Serializable"});
}
function forbid():never { throw new CommunityError("FORBIDDEN"); }
function runRead<T>(
  actor: CommunityActor,
  work: (tx: Prisma.TransactionClient, userId: bigint) => Promise<T>
) {
  if (process.env.NODE_ENV !== "production") {
    return run(actor, work);
  }

  function requireProductionRead(): void {
    if (
      process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
      process.env.GROUP_MANAGEMENT_ENABLED !== "true"
    ) {
      throw new CommunityError("COMMUNITY_SERVICE_UNAVAILABLE");
    }
  }

  requireProductionRead();
  requireGroupActor(actor);

  return getPrismaClient().$transaction(
    async tx => {
      const userId = await groupSession(tx, actor);
      const result = await work(tx, userId);

      await groupSession(tx, actor);
      requireProductionRead();

      return result;
    },
    { isolationLevel: "RepeatableRead" }
  );
}

/* FIX-PROD-06.01B-GROUP */

function requireProductionGroupWrite(): void {

  if (
    process.env.GROUP_MANAGEMENT_ENABLED !== "true" ||
    process.env.PROD_COMMUNITY_READ_ENABLED !== "true" ||
    process.env.PROD_GROUP_ADMIN_ENABLED !== "true" ||
    process.env.PROD_GROUP_MEMBERSHIP_ENABLED !== "true"
  ) {
    throw new CommunityError(
      "COMMUNITY_SERVICE_UNAVAILABLE"
    );
  }
}

async function runGroupWrite<T>(
  actor: CommunityActor,
  work: (
    tx: Prisma.TransactionClient,
    userId: bigint
  ) => Promise<T>
): Promise<T> {

  if (process.env.NODE_ENV !== "production") {
    return run(actor, work);
  }

  requireProductionGroupWrite();

  const expectedUserId = requireGroupActor(actor);

  try {

    return await getPrismaClient().$transaction(
      async tx => {

        const userId = await groupSession(tx, actor);

        if (userId !== expectedUserId) {
          throw new CommunityError("FORBIDDEN");
        }

        const result = await work(tx, userId);

        const currentUserId = await groupSession(tx, actor);

        if (currentUserId !== userId) {
          throw new CommunityError("FORBIDDEN");
        }

        requireProductionGroupWrite();

        return result;
      },
      {
        isolationLevel: "ReadCommitted",
        timeout: 20000,
        maxWait: 5000
      }
    );

  } catch (error) {

    console.error("[PROD GROUP WRITE ERROR]", {
      type: error instanceof Error
        ? error.name
        : "UNKNOWN",
      code: error instanceof Error &&
        "code" in error &&
        typeof error.code === "string"
          ? error.code
          : "UNKNOWN"
    });

    throw error;
  }
}


export const groupService = {

  // QA-GROUP-002

  // FIX-PROD-06.02
  removePermanently(actor:CommunityActor,id:bigint) {

    return runGroupWrite(actor,async(tx,uid)=>{

      const access=await groupAccess(tx,id,uid);

      if(!access.owner||
         access.group.owner_id!==uid){
        forbid();
      }

      const locked=await tx.$queryRaw<{id:bigint}[]>`
        SELECT id
        FROM community_groups
        WHERE id=${id}
          AND owner_id=${uid}
          AND status='ACTIVE'
          AND deleted_at IS NULL
        FOR UPDATE
      `;

      if(locked.length!==1){
        throw new CommunityError("CONFLICT");
      }

      // Scope all deletions to this group.

      const posts=await tx.posts.findMany({
        where:{group_id:id},
        select:{id:true,organization_id:true},
        take:1001
      });

      if(posts.length>1000||
         posts.some(p=>p.organization_id!==null)){
        throw new CommunityError("CONFLICT");
      }

      const postIds=posts.map(p=>p.id);

      const comments=await tx.comments.findMany({
        where:{post_id:{in:postIds}},
        select:{id:true},
        take:5001
      });

      if(comments.length>5000){
        throw new CommunityError("CONFLICT");
      }

      const commentIds=comments.map(c=>c.id);

      const affected={
        OR:[
          {post_id:{in:postIds}},
          {comment_id:{in:commentIds}}
        ]
      };

      // Preserve safety reports and moderation records.

      if(await tx.group_content_reports.findFirst({
        where:{
          OR:[
            {group_id:id},
            ...affected.OR
          ]
        },
        select:{id:true}
      })){
        throw new CommunityError("CONFLICT");
      }

      if(await tx.reports.findFirst({
        where:affected,
        select:{id:true}
      })){
        throw new CommunityError("CONFLICT");
      }

      if(await tx.moderation_logs.findFirst({
        where:affected,
        select:{id:true}
      })){
        throw new CommunityError("CONFLICT");
      }

      if(await tx.ai_classifications.findFirst({
        where:affected,
        select:{id:true}
      })){
        throw new CommunityError("CONFLICT");
      }

      // Never delete posts outside the selected group.

      if(await tx.posts.findFirst({
        where:{
          shared_post_id:{in:postIds},
          id:{notIn:postIds}
        },
        select:{id:true}
      })){
        throw new CommunityError("CONFLICT");
      }

      if(await tx.comments.findFirst({
        where:{
          parent_id:{in:commentIds},
          id:{notIn:commentIds}
        },
        select:{id:true}
      })){
        throw new CommunityError("CONFLICT");
      }

      // Remove internal references.

      if(commentIds.length){

        await tx.comments.updateMany({
          where:{
            id:{in:commentIds},
            parent_id:{in:commentIds}
          },
          data:{parent_id:null}
        });

        await tx.comments.deleteMany({
          where:{
            id:{in:commentIds},
            post_id:{in:postIds}
          }
        });

      }

      if(postIds.length){

        await tx.posts.updateMany({
          where:{
            group_id:id,
            id:{in:postIds},
            shared_post_id:{in:postIds}
          },
          data:{shared_post_id:null}
        });

        await tx.post_likes.deleteMany({
          where:{post_id:{in:postIds}}
        });

        await tx.post_saves.deleteMany({
          where:{post_id:{in:postIds}}
        });

        await tx.post_shares.deleteMany({
          where:{post_id:{in:postIds}}
        });

        await tx.post_media.deleteMany({
          where:{post_id:{in:postIds}}
        });

        await tx.posts.deleteMany({
          where:{
            id:{in:postIds},
            group_id:id
          }
        });

      }

      // Remove group-owned records.

      await tx.group_invitations.deleteMany({
        where:{group_id:id}
      });

      await tx.group_rules.deleteMany({
        where:{group_id:id}
      });

      const members=await tx.group_members.deleteMany({
        where:{group_id:id}
      });

      const logs=await tx.group_moderation_logs.deleteMany({
        where:{group_id:id}
      });

      // Keep a system-level audit entry.

      await tx.audit_logs.create({

        data:{
          actor_id:uid,
          action:"COMMUNITY_GROUP_PERMANENT_DELETE",
          entity_type:"COMMUNITY_GROUP",
          entity_id:id,
          details:{
            posts:postIds.length,
            comments:commentIds.length,
            members:members.count,
            groupLogs:logs.count
          }
        },

        select:{id:true}

      });

      const deleted=await tx.community_groups.deleteMany({

        where:{
          id,
          owner_id:uid,
          status:"ACTIVE",
          deleted_at:null
        }

      });

      if(deleted.count!==1){
        throw new CommunityError("CONFLICT");
      }

    });

  },

  categories(actor:CommunityActor) { return runRead(actor,async tx=>(await tx.group_categories.findMany({where:{is_active:true},select:{id:true,name:true,description:true},orderBy:{id:"asc"},take:100})).map(c=>({...c,id:String(c.id)}))); },
  list(actor:CommunityActor,limit:number,cursor:string|null,mine:boolean) {return runRead(actor,async(tx,uid)=>{const rows=await listGroups(tx,uid,limit,cursor,mine);const items=rows.slice(0,limit).map(g=>groupDto(g,true));return {items,nextCursor:rows.length>limit?items[items.length-1]!.id:null};});},
  create(actor:CommunityActor,input:CreateGroup) {return runGroupWrite(actor,async(tx,uid)=>{
    if ((input.visibility ?? "PRIVATE") === "PRIVATE" && input.joinPolicy === "DIRECT") {
      throw new CommunityError("INVALID_REQUEST_BODY");
    }
    await validateReferences(tx,input.categoryId,input.areaId);
    const g=await tx.community_groups.create({data:{owner_id:uid,category_id:BigInt(input.categoryId),name:input.name,description:input.description??null,area_id:input.areaId?BigInt(input.areaId):null,visibility:input.visibility??"PRIVATE",join_policy:input.joinPolicy??"REVIEW_REQUIRED",post_policy:input.postPolicy??"REVIEW_REQUIRED"},select:groupSelect});
    await tx.group_members.create({data:{group_id:g.id,user_id:uid,role:"OWNER",status:"ACTIVE",joined_at:new Date()},select:{id:true}});
    await logGroup(tx,g.id,uid,"CREATE_GROUP");return groupDto(g,true);
  });},
  detail(actor:CommunityActor,id:bigint) {return runRead(actor,async(tx,uid)=>{
    const a=await groupAccess(tx,id,uid);
    const full=a.active||a.group.visibility==="PUBLIC";
    const counts=await countGroupMembers(tx,full?[id]:[]);
    return {...groupDto(a.group,full),memberCount:full?counts.get(id)??0:null,membership:a.member?{role:a.member.role,status:a.member.status}:null,canManage:a.manager,adminCapabilities:groupAdminCapabilities(a,groupModerationAvailable()),advancedSettingsAvailable:process.env.GROUP_ADVANCED_SETTINGS_ENABLED==="true"&&a.permissions.SETTINGS_MANAGE,postControlsAvailable:process.env.GROUP_POST_CONTROLS_ENABLED==="true",activityCapabilities:{post:a.permissions.POST_CREATE,comment:a.permissions.COMMENT_CREATE,...(full?{requiresReview:a.postPolicy==="REVIEW_REQUIRED"}:{}),postBlocked:a.restrictions.postBlocked,commentBlocked:a.restrictions.commentBlocked}};
  });},
  update(actor:CommunityActor,id:bigint,input:UpdateGroup) {return runGroupWrite(actor,async(tx,uid)=>{const a=await groupAccess(tx,id,uid);if(!a.permissions.SETTINGS_MANAGE)forbid();await validateReferences(tx,input.categoryId,input.areaId);const g=await tx.community_groups.update({where:{id},data:{...(input.name!==undefined?{name:input.name}:{}),...(input.description!==undefined?{description:input.description}:{}),...(input.categoryId!==undefined?{category_id:BigInt(input.categoryId)}:{}),...(input.areaId!==undefined?{area_id:input.areaId===null?null:BigInt(input.areaId)}:{}),updated_at:new Date()},select:groupSelect});await logGroup(tx,id,uid,"UPDATE_GROUP");return groupDto(g,true);});},
  settings(actor:CommunityActor,id:bigint,input:UpdateSettings) {return runGroupWrite(actor,async(tx,uid)=>{const a=await groupAccess(tx,id,uid);if(!a.permissions.SETTINGS_MANAGE)forbid();if((input.visibility??a.group.visibility)==="PRIVATE"&&(input.joinPolicy??a.group.join_policy)!=="REVIEW_REQUIRED")throw new CommunityError("INVALID_REQUEST_BODY");const g=await tx.community_groups.update({where:{id},data:{...(input.visibility!==undefined?{visibility:input.visibility}:{}),...(input.joinPolicy!==undefined?{join_policy:input.joinPolicy}:{}),...(input.postPolicy!==undefined?{post_policy:input.postPolicy}:{}),updated_at:new Date()},select:groupSelect});await logGroup(tx,id,uid,"UPDATE_SETTINGS");return groupDto(g,true);});},
  archive(actor:CommunityActor,id:bigint) {return run(actor,async(tx,uid)=>{const a=await groupAccess(tx,id,uid);if(!a.owner)forbid();await tx.community_groups.update({where:{id},data:{status:"ARCHIVED",updated_at:new Date()},select:{id:true}});await logGroup(tx,id,uid,"ARCHIVE_GROUP");});},
  rules(actor:CommunityActor,id:bigint) {return runRead(actor,async(tx,uid)=>{const a=await groupAccess(tx,id,uid);if(!a.active)forbid();return (await tx.group_rules.findMany({where:{group_id:id},orderBy:[{sort_order:"asc"},{id:"asc"}],take:100})).map(ruleDto);});},
  addRule(actor:CommunityActor,id:bigint,input:CreateRule) {return runGroupWrite(actor,async(tx,uid)=>{const a=await groupAccess(tx,id,uid);if(!a.permissions.RULE_MANAGE)forbid();if(await tx.group_rules.count({where:{group_id:id}})>=100)throw new CommunityError("CONFLICT");const r=await tx.group_rules.create({data:{group_id:id,title:input.title,content:input.content,sort_order:input.sortOrder}});await logGroup(tx,id,uid,"CREATE_RULE","RULE",r.id);return ruleDto(r);});},
  editRule(actor:CommunityActor,id:bigint,rid:bigint,input:UpdateRule) {return runGroupWrite(actor,async(tx,uid)=>{const a=await groupAccess(tx,id,uid);if(!a.permissions.RULE_MANAGE)forbid();const r=await tx.group_rules.findFirst({where:{id:rid,group_id:id},select:{id:true}});if(!r)throw new CommunityError("NOT_FOUND");const updated=await tx.group_rules.update({where:{id:rid},data:{...(input.title!==undefined?{title:input.title}:{}),...(input.content!==undefined?{content:input.content}:{}),...(input.sortOrder!==undefined?{sort_order:input.sortOrder}:{}),updated_at:new Date()}});await logGroup(tx,id,uid,"UPDATE_RULE","RULE",rid);return ruleDto(updated);});},
  deleteRule(actor:CommunityActor,id:bigint,rid:bigint) {return runGroupWrite(actor,async(tx,uid)=>{const a=await groupAccess(tx,id,uid);if(!a.permissions.RULE_MANAGE)forbid();const r=await tx.group_rules.deleteMany({where:{id:rid,group_id:id}});if(r.count!==1)throw new CommunityError("NOT_FOUND");await logGroup(tx,id,uid,"DELETE_RULE","RULE",rid);});},
};
