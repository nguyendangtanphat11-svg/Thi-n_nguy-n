import type { Prisma } from '../../generated/prisma/client.js';
import { insertNotification } from '../notifications/notification.repository.js';

const messages = {

  // QA-MA-005.8

  AID_V2_SUPPORT_CREATED:
    'Có hồ sơ đăng ký hỗ trợ mới. Vui lòng kiểm tra hồ sơ trong Hoạt động của tôi.',

  AID_V2_RESOURCE_CREATED:
    'Có hồ sơ đăng ký nhận vật phẩm mới.',

  AID_V2_APPROVED:
    'Hồ sơ tương trợ đã được chấp nhận. Số lượng đăng ký đã được giữ chỗ.',

  AID_V2_REJECTED:
    'Hồ sơ đăng ký tương trợ chưa được lựa chọn.',

  AID_V2_CANCELLED:
    'Lượt đăng ký tương trợ đã được hủy.',

  AID_V2_SOURCE_FILLED:
    'Bài viết đã hoàn thành toàn bộ số lượng. Hồ sơ đang chờ của bạn đã kết thúc.',


  AID_V2_OWNER_COMPLETED:
    'Chủ bài đã xác nhận kết quả tương trợ. Bạn có thể xem số lượng đã ghi nhận trong hoạt động của mình.',

  AID_COMPLETION_RETRY_REQUESTED:
    'Có đề nghị đối chiếu lại kết quả tương trợ.',

  AID_COMPLETION_RETRY_READY:
    'Hai bên đã đồng ý đối chiếu lại. Có thể mở lượt xác nhận mới.',

  AID_COMPLETION_ROUND_OPENED:
    'Có lượt xác nhận kết quả tương trợ mới.',

  AID_COMPLETION_REPORT_SENT:
    'Đối phương đã gửi báo cáo. Đang chờ bạn xác nhận kết quả.',

  AID_COMPLETION_DISPUTED:
    'Hai báo cáo chưa thống nhất. Số lượng thực nhận chưa được cập nhật trong lượt này.',

  AID_COMPLETION_PARTIAL:
    'Đã đối chiếu và ghi nhận một phần kết quả tương trợ.',

  AID_COMPLETION_FULL:
    'Hai bên đã thống nhất kết quả và hoàn thành thỏa thuận.',

  AID_COMPLETION_NO_RECEIPT:
    'Chưa ghi nhận vật phẩm trong lượt xác nhận này.',

  AID_VOLUNTEER_REGISTERED: 'Có đăng ký tình nguyện mới.',
  AID_VOLUNTEER_APPROVED: 'Đăng ký tình nguyện đã được chấp nhận.',
  AID_VOLUNTEER_REJECTED: 'Đăng ký tình nguyện đã bị từ chối.',
  AID_VOLUNTEER_CANCELLED: 'Đăng ký tình nguyện đã được hủy.',
  AID_VOLUNTEER_COMPLETED: 'Hoạt động tình nguyện đã hoàn thành.',
  AID_VOLUNTEER_PROGRESS: 'Có cập nhật tiến độ tình nguyện.',
  AID_REPORT_UPHELD: 'Báo cáo tương trợ của bạn đã được xác nhận có căn cứ.',
  AID_REPORT_DISMISSED: 'Báo cáo tương trợ của bạn đã được xử lý và bác bỏ.',
  AID_SUPPORT_CREATED: 'Có cam kết hỗ trợ mới.',
  AID_RESOURCE_CREATED: 'Có đăng ký nhận vật phẩm mới.',
  AID_APPROVED: 'Đăng ký tương trợ đã được chấp nhận.',
  AID_REJECTED: 'Đăng ký tương trợ đã bị từ chối.',
  AID_CANCELLED: 'Đăng ký tương trợ đã được hủy.',
  AID_HANDOVER_CREATED: 'Hồ sơ bàn giao đã được tạo.',
  AID_HANDOVER_CANCELLED: 'Hồ sơ bàn giao đã được hủy.',
  AID_HANDOVER_CONFIRMED: 'Hồ sơ bàn giao có xác nhận mới.',
  AID_HANDOVER_COMPLETED: 'Hồ sơ bàn giao đã hoàn tất.',
  AID_HANDOVER_DISPUTED: 'Hồ sơ bàn giao có chênh lệch cần xử lý.',
} as const;

export async function recordAidNotice(
  tx: Prisma.TransactionClient, actor: bigint, recipient: bigint, type: keyof typeof messages,
): Promise<void> {
  if (process.env.MUTUAL_AID_NOTICES_ENABLED !== 'true' || actor === recipient) return;
  const block = await tx.user_blocks.findFirst({where: {OR: [
    {blocker_id: actor, blocked_id: recipient}, {blocker_id: recipient, blocked_id: actor},
  ]}, select: {id: true}});
  if (block) return;
  await insertNotification(tx, {userId: recipient, type, title: 'Hoạt động tương trợ', body: messages[type]});
}
