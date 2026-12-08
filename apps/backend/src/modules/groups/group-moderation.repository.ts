import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { communityPageQuerySchema } from "../community/community.validator.js";
import { z } from "zod";
import { requireGroupModerator, requireGroupModerationTarget } from "./group-moderation.authorization.js";

type Tx = Prisma.TransactionClient;
export const moderationQueueQuery = communityPageQuerySchema.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "HIDDEN"]).default("PENDING"),
});
type QueueQuery = z.output<typeof moderationQueueQuery>;
const select = { id:true, group_id:true, author_id:true, title:true, content:true,
  category_id:true, area_id:true, status:true, created_at:true, updated_at:true } as const;
type Row = Prisma.postsGetPayload<{select:typeof select}>;
function dto(row:Row,gid:bigint) {
  if(row.group_id!==gid || !["PENDING","APPROVED","REJECTED","HIDDEN"].includes(row.status)) throw new CommunityError("CONFLICT");
  return {id:String(row.id),groupId:String(gid),authorId:String(row.author_id),categoryId:String(row.category_id),
    areaId:row.area_id?.toString()??null,title:row.title,content:row.content,status:row.status,
    createdAt:row.created_at.toISOString(),updatedAt:row.updated_at.toISOString(),
    canApprove:false,canReject:row.status==="PENDING",canHide:row.status==="APPROVED"};
}
// Internal only: call inside withGroupModerationTransaction.
export function groupNegativeDecisionFingerprint(post: unknown, links: unknown): string {
  return createHash("sha256").update(JSON.stringify({post,links}, (_key,value:unknown)=>typeof value === "bigint" ? String(value) : value)).digest("hex");
}
export const groupModerationRepository = {
  async list(tx:Tx,gid:bigint,uid:bigint,q:QueueQuery) {
    await requireGroupModerator(tx,gid,uid);
    const rows=await tx.posts.findMany({where:{group_id:gid,organization_id:null,deleted_at:null,
      author_id:{not:uid},status:q.status,users:{is:{status:"ACTIVE",deleted_at:null,email_verified_at:{not:null}}},
      ...(q.cursor===null?{}:{id:{lt:BigInt(q.cursor)}})},select,orderBy:{id:"desc"},take:q.limit+1});
    if(rows.some(r=>r.status!==q.status || r.author_id===uid)) throw new CommunityError("CONFLICT");
    const visibleRows=rows.slice(0,q.limit);

    const authorIds=[
      ...new Set(visibleRows.map(r=>r.author_id))
    ];

    const authors=await tx.users.findMany({

      where:{
        id:{in:authorIds},
        status:"ACTIVE",
        deleted_at:null,
        email_verified_at:{not:null},

        user_profiles:{
          is:{profile_visibility:"PUBLIC"}
        },

        user_blocks_user_blocks_blocker_idTousers:{
          none:{blocked_id:uid}
        },

        user_blocks_user_blocks_blocked_idTousers:{
          none:{blocker_id:uid}
        }
      },

      select:{
        id:true,
        user_profiles:{
          select:{display_name:true}
        }
      }

    });

    const identities=new Map(
      authors.map(a=>[
        String(a.id),
        {
          userId:String(a.id),
          displayName:a.user_profiles?.display_name??null,
          canViewProfile:true as const
        }
      ])
    );

    const items=visibleRows.map(r=>({
      ...dto(r,gid),
      authorIdentity:
        identities.get(String(r.author_id))??null
    }));
    return {items,nextCursor:rows.length>q.limit?items.at(-1)!.id:null};
  },
  async detail(tx:Tx,gid:bigint,uid:bigint,pid:bigint) {
    const a=await requireGroupModerationTarget(tx,gid,uid,pid);
    const links=await tx.post_media.findMany({where:{post_id:pid},select:{media_id:true,sort_order:true},orderBy:[{sort_order:"asc"},{id:"asc"}],take:11});
    if(links.length>10 || links.some((r,i)=>r.sort_order!==i) || new Set(links.map(r=>r.media_id)).size!==links.length) throw new CommunityError("MEDIA_UNAVAILABLE");
    const member=await tx.group_members.findFirst({where:{group_id:gid,user_id:a.post.author_id,status:"ACTIVE"},select:{id:true}});
    return {...dto(a.post,gid),authorActiveMember:member!==null,canApprove:false,
      decisionFingerprint:groupNegativeDecisionFingerprint(a.post,links), attachments:links.map(r=>({id:String(r.media_id),sortOrder:r.sort_order})),mediaVerified:false};
  },
};
