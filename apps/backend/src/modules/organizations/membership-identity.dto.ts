// A membership identifier is not an authentication credential or a user profile identifier.
export interface OwnMembershipRow {id:bigint;organization_id:bigint;user_id:bigint;member_role:string;status:string;created_at:Date}
export function ownMembershipDto(row:OwnMembershipRow,viewerId:bigint){
 if(row.user_id!==viewerId)return null;
 return {membershipId:String(row.id),organizationId:String(row.organization_id),memberRole:row.member_role,status:row.status,createdAt:row.created_at.toISOString()};
}
