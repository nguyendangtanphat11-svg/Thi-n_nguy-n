import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { controlsEnabled, emptyControls, validDbBoolean, dbBoolean, type ControlState, type ControlKey } from "./group-post-controls.policy.js";
type Tx=Prisma.TransactionClient;
type Row={group_id:bigint;pinned_at:Date|null;featured_at:Date|null;comments_locked:unknown};
export async function readPostControls(tx:Tx,gid:bigint,pid:bigint):Promise<ControlState>{
 if(!controlsEnabled())return {...emptyControls};
 const rows=await tx.$queryRaw<Row[]>`SELECT group_id,pinned_at,featured_at,comments_locked FROM group_post_controls WHERE post_id=${pid}`;
 const row=rows[0];if(!row)return {...emptyControls};
 if(rows.length!==1||row.group_id!==gid||!validDbBoolean(row.comments_locked)||![row.pinned_at,row.featured_at].every(v=>v===null||v instanceof Date&&Number.isFinite(v.getTime())))throw new CommunityError("CONFLICT");
 return {pinned:row.pinned_at!==null,featured:row.featured_at!==null,commentsLocked:dbBoolean(row.comments_locked)};
}
export async function requireCommentsUnlocked(tx:Tx,gid:bigint,pid:bigint){if((await readPostControls(tx,gid,pid)).commentsLocked)throw new CommunityError("FORBIDDEN");}
export async function writePostControl(tx:Tx,gid:bigint,pid:bigint,uid:bigint,key:ControlKey,value:boolean){
 const now=value?new Date():null;
 if(key==="pinned")await tx.$executeRaw`INSERT INTO group_post_controls (post_id,group_id,pinned_at,updated_by) VALUES (${pid},${gid},${now},${uid}) ON DUPLICATE KEY UPDATE pinned_at=${now},updated_by=${uid},updated_at=CURRENT_TIMESTAMP`;
 else if(key==="featured")await tx.$executeRaw`INSERT INTO group_post_controls (post_id,group_id,featured_at,updated_by) VALUES (${pid},${gid},${now},${uid}) ON DUPLICATE KEY UPDATE featured_at=${now},updated_by=${uid},updated_at=CURRENT_TIMESTAMP`;
 else if(key==="commentsLocked")await tx.$executeRaw`INSERT INTO group_post_controls (post_id,group_id,comments_locked,updated_by) VALUES (${pid},${gid},${value?1:0},${uid}) ON DUPLICATE KEY UPDATE comments_locked=${value?1:0},updated_by=${uid},updated_at=CURRENT_TIMESTAMP`;
 else throw new CommunityError("INVALID_REQUEST_BODY");
}
