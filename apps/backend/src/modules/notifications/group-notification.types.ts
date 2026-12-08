export type GroupMemberEvent = "GROUP_JOIN_REQUESTED" | "GROUP_JOIN_APPROVED" | "GROUP_JOIN_REJECTED" | "GROUP_MEMBER_REMOVED" | "GROUP_MEMBER_BANNED" | "GROUP_MEMBER_UNBANNED" | "GROUP_ROLE_CHANGED" | "GROUP_OWNERSHIP_TRANSFERRED";
export type GroupInvitationEvent = "GROUP_INVITATION_RECEIVED" | "GROUP_INVITATION_ACCEPTED" | "GROUP_INVITATION_REJECTED";
export type GroupPostEvent = "GROUP_POST_PENDING" | "GROUP_POST_APPROVED" | "GROUP_POST_REJECTED" | "GROUP_POST_HIDDEN" | "GROUP_POST_LIKED";
export type GroupCommentEvent = "GROUP_POST_COMMENTED" | "GROUP_COMMENT_REPLIED" | "GROUP_COMMENT_HIDDEN" | "GROUP_COMMENT_DELETED";
export type GroupNotificationType = GroupMemberEvent | GroupInvitationEvent | GroupPostEvent | GroupCommentEvent;
type Base = {groupId: bigint; actorId: bigint};
// Internal input only: IDs from an authorized, successful business mutation.
export type GroupNotificationEvent = Base & (
  | {type:GroupMemberEvent; memberId:bigint}
  | {type:GroupInvitationEvent; invitationId:bigint}
  | {type:GroupPostEvent; postId:bigint}
  | {type:GroupCommentEvent; postId:bigint; commentId:bigint}
);
