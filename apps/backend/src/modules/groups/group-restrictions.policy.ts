export const restrictionTypes = ["POST_BLOCK","COMMENT_BLOCK","REQUIRE_POST_REVIEW"] as const;
export type RestrictionType = typeof restrictionTypes[number];
export const durations = [1,12,24,72,168,720] as const;
export function restrictionsEnabled(){return process.env.GROUP_MEMBER_RESTRICTIONS_ENABLED==="true";}
export function restrictionState(types:readonly RestrictionType[]){return {postBlocked:types.includes("POST_BLOCK"),commentBlocked:types.includes("COMMENT_BLOCK"),requireReview:types.includes("REQUIRE_POST_REVIEW")};}
export function effectivePostPolicy(policy:"DIRECT"|"REVIEW_REQUIRED",requireReview:boolean,bypass:boolean):"DIRECT"|"REVIEW_REQUIRED"{return requireReview?"REVIEW_REQUIRED":bypass?"DIRECT":policy;}
export function canRestrictTarget(actor:bigint,owner:bigint,target:bigint,role:string){return actor!==target&&owner!==target&&role==="MEMBER";}
