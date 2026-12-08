import type { groupAccess } from "./group.authorization.js";
export function groupAdminCapabilities(a:Awaited<ReturnType<typeof groupAccess>>, moderationEnabled:boolean){
 const staff=a.active;
 const p=a.permissions;
 const manager=staff;
 return {overview:staff&&(a.owner||(
  manager&&(p.SETTINGS_MANAGE||p.MEMBER_INVITE||p.MEMBER_REVIEW||p.MEMBER_REMOVE||p.MEMBER_BAN||p.RULE_MANAGE||process.env.GROUP_MEMBER_RESTRICTIONS_ENABLED==="true"&&p.MEMBER_RESTRICT)||
  moderationEnabled&&(p.POST_MODERATE||p.COMMENT_MODERATE||p.AUDIT_READ||groupReportsAvailable()&&p.REPORT_REVIEW))),
  settings:manager&&p.SETTINGS_MANAGE,roles:staff&&a.owner,rules:manager&&p.RULE_MANAGE,
  invite:manager&&p.MEMBER_INVITE,review:manager&&p.MEMBER_REVIEW,remove:manager&&p.MEMBER_REMOVE,ban:manager&&p.MEMBER_BAN,restrict:manager&&process.env.GROUP_MEMBER_RESTRICTIONS_ENABLED==="true"&&p.MEMBER_RESTRICT,
  posts:staff&&moderationEnabled&&p.POST_MODERATE,comments:staff&&moderationEnabled&&p.COMMENT_MODERATE,history:staff&&moderationEnabled&&p.AUDIT_READ, reports:staff&&moderationEnabled&&groupReportsAvailable()&&p.REPORT_REVIEW, reportSubmit:a.active&&a.settings?.allowContentReports!==false&&groupReportsAvailable()&&process.env.POST_WRITE_ENABLED==="true"};
}
export function groupModerationAvailable(){return process.env.GROUP_POST_ENABLED==="true"&&process.env.GROUP_MODERATION_ENABLED==="true";}

export function groupReportsAvailable(){return groupModerationAvailable()&&process.env.GROUP_MANAGEMENT_ENABLED==="true"&&process.env.GROUP_REPORTS_ENABLED==="true"&&["development","test"].includes(process.env.NODE_ENV??"");}
