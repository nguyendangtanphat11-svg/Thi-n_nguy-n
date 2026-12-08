// Explicit grants are independent of legacy role defaults; owner-only actions are not configurable.
export const groupPermissionCodes = ["POST_CREATE","COMMENT_CREATE","MEMBER_INVITE","MEMBER_REVIEW","POST_MODERATE","COMMENT_MODERATE","POST_PIN","POST_FEATURE","POST_LOCK_COMMENTS","MEMBER_RESTRICT","MEMBER_REMOVE","MEMBER_BAN","RULE_MANAGE","SETTINGS_MANAGE","AUDIT_READ","REPORT_REVIEW","BYPASS_POST_REVIEW"] as const;
export const configurableRoles = ["ADMIN","MODERATOR","MEMBER"] as const;
export const permissionDecisions = ["INHERIT","ALLOW","DENY"] as const;
export type GroupPermission = typeof groupPermissionCodes[number];
export type ConfigurableRole = typeof configurableRoles[number];
export type PermissionDecision = typeof permissionDecisions[number];
export type PermissionRow = {role:ConfigurableRole;permission:GroupPermission;decision:PermissionDecision};
const common: readonly GroupPermission[] = ["POST_CREATE","COMMENT_CREATE"];
const moderator: readonly GroupPermission[] = ["POST_MODERATE","COMMENT_MODERATE","AUDIT_READ","REPORT_REVIEW"];
const admin: readonly GroupPermission[] = ["MEMBER_INVITE","MEMBER_REVIEW","MEMBER_REMOVE","MEMBER_BAN","RULE_MANAGE","SETTINGS_MANAGE","POST_PIN","POST_FEATURE","POST_LOCK_COMMENTS","MEMBER_RESTRICT"];
export function isImplemented(code:GroupPermission) {return code==="BYPASS_POST_REVIEW"||[...common,...moderator,...admin].includes(code);}
export function roleDefault(role:ConfigurableRole,code:GroupPermission):boolean {
  return common.includes(code)||(role!=="MEMBER"&&moderator.includes(code))||(role==="ADMIN"&&admin.includes(code));
}
export function isEditable(role:ConfigurableRole,code:GroupPermission):boolean {return configurableRoles.includes(role)&&isImplemented(code);}
export function effectivePermission(role:ConfigurableRole,code:GroupPermission,decision:PermissionDecision):boolean {
  return isEditable(role,code)&&(decision==="ALLOW"||(decision==="INHERIT"&&roleDefault(role,code)));
}
export function resolvePermissions(active:boolean,owner:boolean,role:string|undefined,rows:readonly PermissionRow[]):Readonly<Record<GroupPermission,boolean>> {
  return Object.freeze(Object.fromEntries(groupPermissionCodes.map(code=>[code,active&&(owner?isImplemented(code)&&code!=="BYPASS_POST_REVIEW":configurableRoles.includes(role as ConfigurableRole)&&effectivePermission(role as ConfigurableRole,code,rows.find(r=>r.role===role&&r.permission===code)?.decision??"INHERIT"))])) as Record<GroupPermission,boolean>);
}
