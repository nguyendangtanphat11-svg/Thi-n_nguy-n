import type {Prisma} from "../../generated/prisma/client.js";
import {CommunityError} from "../../errors/community.error.js";
import {restrictionTypes,restrictionState,restrictionsEnabled,type RestrictionType} from "./group-restrictions.policy.js";
type Tx=Prisma.TransactionClient;
export async function readRestrictions(tx:Tx,gid:bigint,uid:bigint){
 if(!restrictionsEnabled())return restrictionState([]);
 const rows=await tx.$queryRaw<{restriction_type:RestrictionType}[]>`SELECT DISTINCT restriction_type FROM group_member_restrictions WHERE group_id=${gid} AND user_id=${uid} AND starts_at<=CURRENT_TIMESTAMP AND expires_at>CURRENT_TIMESTAMP AND revoked_at IS NULL`;
 if(rows.some(r=>!restrictionTypes.includes(r.restriction_type)))throw new CommunityError("CONFLICT");
 return restrictionState(rows.map(r=>r.restriction_type));
}
