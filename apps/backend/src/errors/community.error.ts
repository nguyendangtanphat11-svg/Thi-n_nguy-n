// COMMUNITY CONNECT V1.2 — TASK 8.2.5
// Only fixed, public-safe messages may cross the HTTP boundary.
// Repository errors must be interpreted in their business context.

export const COMMUNITY_ERROR_DEFINITIONS = Object.freeze({
  AID_STALE: { statusCode: 409, message: "Dữ liệu vừa thay đổi. Hãy đóng chi tiết và làm mới danh sách." },
  AID_ACTIVE_REGISTRATION: { statusCode: 409, message: "Còn đăng ký đã tiếp nhận, đang thực hiện hoặc đã hoàn thành. Cần xử lý các đăng ký liên quan trước khi xóa." },
  AID_PROTECTED_AGREEMENT: { statusCode: 409, message: "Còn thỏa thuận chưa hủy, đã xác nhận hoặc có báo cáo hoàn thành." },
  AID_PROTECTED_TRANSFER: { statusCode: 409, message: "Còn dữ liệu bàn giao, số lượng giữ chỗ hoặc số lượng đã nhận." },
  AID_PROTECTED_REPORT: { statusCode: 409, message: "Còn báo cáo vi phạm hoặc khiếu nại liên quan." },
  AID_PROTECTED_ACTIVITY: { statusCode: 409, message: "Còn công việc, phân công hoặc cuộc trò chuyện nghiệp vụ liên kết." },
  AID_PROTECTED_HISTORY: { statusCode: 409, message: "Lịch sử vật phẩm có hoạt động chưa đủ điều kiện xóa." },
  AID_FOREIGN_KEY: { statusCode: 409, message: "Database còn quan hệ phụ thuộc chưa được xử lý. Chưa có dữ liệu nào bị xóa." },
  AID_RETRY: { statusCode: 409, message: "Có thao tác đồng thời. Hãy làm mới danh sách và thử lại." },
  INVALID_REQUEST_BODY: { statusCode: 400, message: "Dữ liệu yêu cầu không hợp lệ." },
  INVALID_JSON: { statusCode: 400, message: "JSON không hợp lệ." },
  FORBIDDEN: { statusCode: 403, message: "Bạn không có quyền thực hiện thao tác này." },
  NOT_FOUND: { statusCode: 404, message: "Không tìm thấy tài nguyên yêu cầu." },
  CONFLICT: { statusCode: 409, message: "Dữ liệu bị xung đột." },
  CATEGORY_UNAVAILABLE: { statusCode: 409, message: "Danh mục bài viết không khả dụng." },
  INVALID_PARENT_COMMENT: { statusCode: 400, message: "Bình luận cha không hợp lệ." },
  MEDIA_UNAVAILABLE: { statusCode: 409, message: "Tệp đính kèm không khả dụng." },
  INVALID_RELATIONSHIP: { statusCode: 400, message: "Quan hệ người dùng không hợp lệ." },
  PAYLOAD_TOO_LARGE: { statusCode: 413, message: "Dữ liệu gửi lên vượt quá giới hạn cho phép." },
  UNSUPPORTED_MEDIA_TYPE: { statusCode: 415, message: "Định dạng dữ liệu không được hỗ trợ." },
  RATE_LIMIT_EXCEEDED: { statusCode: 429, message: "Quá nhiều yêu cầu. Vui lòng thử lại sau." },
  COMMUNITY_SERVICE_UNAVAILABLE: { statusCode: 503, message: "Dịch vụ cộng đồng tạm thời không khả dụng." },
} as const);

export type CommunityErrorCode = keyof typeof COMMUNITY_ERROR_DEFINITIONS;

export class CommunityError extends Error {
  readonly code: CommunityErrorCode;
  readonly statusCode: number;

  constructor(code: CommunityErrorCode) {
    const definition = COMMUNITY_ERROR_DEFINITIONS[code];
    super(definition.message);
    this.name = "CommunityError";
    this.code = code;
    this.statusCode = definition.statusCode;
  }
}
