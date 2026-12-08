import type { Prisma } from "../../generated/prisma/client.js";
import { CommunityError } from "../../errors/community.error.js";
import { audiences,defaultSettings,type AdvancedSettings,type Audience } from "./group-settings.policy.js";
export function groupAdvancedSettingsEnabled(){return process.env.GROUP_ADVANCED_SETTINGS_ENABLED==="true";}
export async function readAdvancedSettings(tx:Prisma.TransactionClient,gid:bigint):Promise<AdvancedSettings>{
 const rows=await tx.$queryRaw<{postAudience:Audience;commentAudience:Audience;inviteAudience:Audience;allowContentReports:number|bigint|boolean}[]>`SELECT post_audience AS postAudience,comment_audience AS commentAudience,invite_audience AS inviteAudience,allow_content_reports AS allowContentReports FROM group_settings WHERE group_id=${gid}`;
 const row=rows[0];if(!row)return {...defaultSettings};
 if(rows.length!==1||![row.postAudience,row.commentAudience,row.inviteAudience].every(v=>audiences.includes(v))||![0,1,0n,1n,true,false].some(v=>v===row.allowContentReports))throw new CommunityError("CONFLICT");
 return {...row,allowContentReports:row.allowContentReports===1||row.allowContentReports===1n||row.allowContentReports===true};
}
export async function writeAdvancedSettings(tx:Prisma.TransactionClient,gid:bigint,uid:bigint,s:AdvancedSettings){
 await tx.$executeRaw`INSERT INTO group_settings (group_id,post_audience,comment_audience,invite_audience,allow_content_reports,updated_by) VALUES (${gid},${s.postAudience},${s.commentAudience},${s.inviteAudience},${s.allowContentReports?1:0},${uid}) ON DUPLICATE KEY UPDATE post_audience=${s.postAudience},comment_audience=${s.commentAudience},invite_audience=${s.inviteAudience},allow_content_reports=${s.allowContentReports?1:0},updated_by=${uid},updated_at=CURRENT_TIMESTAMP`;
}
