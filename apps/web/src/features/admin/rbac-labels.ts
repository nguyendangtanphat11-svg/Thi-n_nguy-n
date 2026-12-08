const permissionLabels: Readonly<Record<string,string>> = Object.freeze({
  "appeal.review": "Xét duyệt khiếu nại",
  "appeal.submit": "Gửi khiếu nại",
  "community.moderate": "Kiểm duyệt cộng đồng",
  "coordination.assign": "Phân công điều phối",
  "coordination.manage_handover": "Quản lý bàn giao",
  "coordination.review_incident": "Xét duyệt sự cố",
  "coordination.review_pledge": "Xét duyệt cam kết hỗ trợ",
  "coordination.review_support": "Xét duyệt yêu cầu hỗ trợ",
  "handover.participate": "Tham gia bàn giao",
  "incident.confirm": "Xác nhận sự cố",
  "incident.submit": "Báo cáo sự cố",
  "message.report": "Báo cáo tin nhắn",
  "message.review_report": "Xử lý báo cáo tin nhắn",
  "message.use": "Sử dụng tin nhắn",
  "permission.manage": "Quản lý quyền hạn",
  "profile.read": "Xem hồ sơ",
  "profile.update": "Cập nhật hồ sơ",
  "role.manage": "Quản lý vai trò",
  "session.manage": "Quản lý phiên đăng nhập",
  "support.pledge": "Cam kết hỗ trợ",
  "user.block": "Chặn người dùng",
  "user.manage": "Quản lý người dùng",
  "verification.review": "Xét duyệt xác minh",
  "verification.submit": "Gửi yêu cầu xác minh"
});
const roleLabels: Readonly<Record<string,string>> = Object.freeze({
  "ADMIN": "Quản trị viên",
  "COORDINATOR": "Điều phối viên",
  "SPONSOR": "Nhà tài trợ",
  "USER": "Thành viên",
  "VOLUNTEER": "Tình nguyện viên"
});
export function permissionLabel(code:string, fallback=code):string { return Object.hasOwn(permissionLabels,code) ? permissionLabels[code]! : fallback; }
export function roleLabel(code:string, fallback=code):string { return Object.hasOwn(roleLabels,code) ? roleLabels[code]! : fallback; }
