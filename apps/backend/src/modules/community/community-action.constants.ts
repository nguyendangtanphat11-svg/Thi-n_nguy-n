// COMMUNITY CONNECT V1.2 — D06.2 / D06.3
// Internal application actions, not database permission codes or feature flags.
export const COMMUNITY_ACTION = Object.freeze({
  CREATE_POST: "CREATE_POST",
  UPDATE_POST: "UPDATE_POST",
  DELETE_POST: "DELETE_POST",
  CREATE_COMMENT: "CREATE_COMMENT",
  REPLY_COMMENT: "REPLY_COMMENT",
  UPDATE_COMMENT: "UPDATE_COMMENT",
  DELETE_COMMENT: "DELETE_COMMENT",
} as const);
export type CommunityAction = (typeof COMMUNITY_ACTION)[keyof typeof COMMUNITY_ACTION];
export function isCommunityAction(value: unknown): value is CommunityAction {
  return Object.values(COMMUNITY_ACTION).some(action => action === value);
}
