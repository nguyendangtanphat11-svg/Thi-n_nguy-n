import type { GroupNotificationType } from "./group-notification.types.js";
// Intentionally no group name, user name, content, media, or moderation reason.
export const groupNotificationMessages = {
  GROUP_JOIN_REQUESTED: ["Yêu cầu tham gia nhóm", "Có yêu cầu tham gia nhóm đang chờ xử lý."],
  GROUP_JOIN_APPROVED: ["Yêu cầu được chấp nhận", "Yêu cầu tham gia nhóm của bạn đã được duyệt."],
  GROUP_JOIN_REJECTED: ["Yêu cầu bị từ chối", "Yêu cầu tham gia nhóm của bạn đã bị từ chối."],
  GROUP_INVITATION_RECEIVED: ["Lời mời tham gia nhóm", "Bạn nhận được lời mời tham gia một nhóm."],
  GROUP_INVITATION_ACCEPTED: ["Lời mời được chấp nhận", "Lời mời tham gia nhóm của bạn đã được chấp nhận."],
  GROUP_INVITATION_REJECTED: ["Lời mời bị từ chối", "Lời mời tham gia nhóm của bạn đã bị từ chối."],
  GROUP_MEMBER_REMOVED: ["Thay đổi tư cách thành viên", "Bạn đã được loại khỏi một nhóm."],
  GROUP_MEMBER_BANNED: ["Hạn chế tham gia nhóm", "Quyền tham gia một nhóm của bạn đã bị hạn chế."],
  GROUP_MEMBER_UNBANNED: ["Gỡ hạn chế tham gia", "Hạn chế tham gia một nhóm của bạn đã được gỡ."],
  GROUP_ROLE_CHANGED: ["Thay đổi chức vụ", "Chức vụ của bạn trong nhóm đã thay đổi."],
  GROUP_OWNERSHIP_TRANSFERRED: ["Chuyển quyền sở hữu", "Bạn đã trở thành chủ sở hữu của một nhóm."],
  GROUP_POST_PENDING: ["Bài viết chờ duyệt", "Có bài viết mới cần được kiểm duyệt trong nhóm."],
  GROUP_POST_APPROVED: ["Bài viết đã được duyệt", "Bài viết nhóm của bạn đã được phê duyệt."],
  GROUP_POST_REJECTED: ["Bài viết bị từ chối", "Bài viết nhóm của bạn không được phê duyệt."],
  GROUP_POST_HIDDEN: ["Bài viết đã bị ẩn", "Một bài viết nhóm của bạn đã bị ẩn."],
  GROUP_POST_LIKED: ["Lượt thích mới", "Có người thích bài viết của bạn trong nhóm."],
  GROUP_POST_COMMENTED: ["Bình luận mới", "Có bình luận mới trên bài viết nhóm của bạn."],
  GROUP_COMMENT_REPLIED: ["Phản hồi mới", "Có người phản hồi bình luận của bạn trong nhóm."],
  GROUP_COMMENT_HIDDEN: ["Bình luận đã bị ẩn", "Một bình luận nhóm của bạn đã bị ẩn."],
  GROUP_COMMENT_DELETED: ["Bình luận đã bị xóa", "Một bình luận nhóm của bạn đã bị xóa khỏi giao diện."],
} as const satisfies Record<GroupNotificationType, readonly [string,string]>;
