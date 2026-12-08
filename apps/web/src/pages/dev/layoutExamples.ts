import type { IconName } from '../../components/ui';
import type { NavigationGroup } from '../../layouts/WorkspaceShell';

type Entry = readonly [id: string, label: string, icon: IconName, detail: string, mobileLabel?: string];
type SampleGroup = readonly [label: string, entries: readonly Entry[]];
export type Space = 'community' | 'organization' | 'admin';
const menus: Record<Space, readonly SampleGroup[]> = {
  community: [
    ['Không gian cộng đồng', [
      ['feed', 'Bảng tin', 'groups', 'Hoạt động tình nguyện và những điểm tiếp nhận quanh khu phố.', 'Bảng tin'],
      ['support', 'Tương trợ', 'volunteer_activism', 'Danh sách nhu cầu hỗ trợ tại địa phương.', 'Tương trợ'],
      ['safety', 'Cảnh báo cộng đồng', 'emergency', 'Các cảnh báo an toàn do cộng đồng chia sẻ.', 'SOS'],
      ['notices', 'Thông báo', 'notifications', 'Thông báo về các hoạt động bạn đang theo dõi.', 'Thông báo'],
      ['profile', 'Trang cá nhân', 'person', 'Thông tin hiển thị của thành viên mẫu.', 'Cá nhân'],
    ]],
    ['Khám phá', [
      ['places', 'Bản đồ khu phố', 'map', 'Các điểm tiếp nhận trên địa bàn.'],
      ['messages', 'Tin nhắn', 'chat_bubble', 'Danh sách hội thoại điều phối mẫu.'],
    ]],
  ],
  organization: [
    ['Điều hành tổ chức', [
      ['overview', 'Tổng quan', 'groups', 'Hoạt động và lịch tiếp nhận của tổ chức đang chọn.', 'Tổng quan'],
      ['campaigns', 'Chiến dịch', 'campaign', 'Các đợt vận động hiện vật của tổ chức.', 'Chiến dịch'],
      ['coordination', 'Điều phối', 'volunteer_activism', 'Lịch phân công và tiếp nhận tại các điểm hẹn.', 'Điều phối'],
      ['reports', 'Báo cáo', 'folder_open', 'Các báo cáo hoạt động theo đợt tiếp nhận.', 'Báo cáo'],
    ]],
    ['Hồ sơ', [['org-profile', 'Thông tin tổ chức', 'verified', 'Thông tin liên hệ công khai của tổ chức mẫu.']]],
  ],
  admin: [
    ['Quản trị hệ thống', [['dashboard', 'Tổng quan', 'shield', 'Tổng hợp các hạng mục cần theo dõi.', 'Tổng quan']]],
    ['Kiểm duyệt & xác minh', [
      ['moderation', 'Kiểm duyệt', 'visibility', 'Hàng đợi nội dung cần đối chiếu.', 'Kiểm duyệt'],
      ['verification', 'Xác minh', 'verified_user', 'Hồ sơ đang chờ kiểm tra thông tin.', 'Xác minh'],
    ]],
    ['Theo dõi', [['audit', 'Nhật ký', 'schedule', 'Các sự kiện vận hành trong bộ dữ liệu mẫu.', 'Nhật ký']]],
  ],
};

export function layoutExample(space: Space, hash: string) {
  const groups = menus[space];
  const entries = groups.flatMap(([, items]) => items);
  const active = entries.find(([id]) => '#' + id === hash) ?? entries[0]!;
  const navigation: NavigationGroup[] = groups.map(([label, items]) => ({
    label, links: items.map(([id, name, icon, , mobileLabel]) => ({
      label: name, href: '#' + id, current: id === active[0], icon, mobileLabel,
    })),
  }));
  return { active, navigation };
}
