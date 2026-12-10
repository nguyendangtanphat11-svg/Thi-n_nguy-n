# Community Connect V1.2 · Kiểm tra Production

Ngày kiểm tra 10/12/2026, giờ Việt Nam. Checkout ban đầu là `a052f94`. Không tìm thấy Master Development Plan, Acceptance Checklist hoặc báo cáo Production trong các tệp được theo dõi trên nhánh `main`.

| Hạng mục | Phát hiện và nguyên nhân | Tệp sửa và commit | Kiểm thử và trạng thái |
| --- | --- | --- | --- |
| Hoạt động của tôi | Trang tổng quan đợi toàn bộ lượt tải tuần tự. Chi tiết vẫn tải danh sách đang ẩn. | `apps/web/src/pages/community/MutualAidWorkspace.tsx` · `73f0d37` | IMPLEMENTED, BUILD PASS, DEPLOYED. Đã xác minh bundle Vercel chứa mã giới hạn thời gian đọc. Tải độc lập theo danh mục, hiện số liệu đã tải và đánh dấu tổng tạm thời. Chờ kiểm thử bằng tài khoản Production. |
| Tổ chức và chiến dịch | Danh mục lọc điều kiện xác minh sau khi lấy tối đa 60 ứng viên, nên có thể bỏ sót hồ sơ hợp lệ. | `apps/backend/src/modules/organizations/public-directory.routes.ts` · `73f0d37` | IMPLEMENTED, BUILD PASS, TEST PASS, DEPLOYED. Kiểm thử route đi qua lô đầu và giữ nguyên việc loại hồ sơ bị từ chối. Tiếp tục chờ dữ liệu thật đủ điều kiện để kiểm tra công khai. |
| Ảnh tổ chức | Mục thử nghiệm trong Production báo có ảnh, nhưng endpoint ảnh từ chối xác minh thử nghiệm. | `apps/backend/src/modules/organizations/public-directory.routes.ts` · `5604bb5` | IMPLEMENTED, BUILD PASS, TEST PASS, PRODUCTION VERIFIED. Kiểm thử cả danh sách và chi tiết với tổ chức thử nghiệm và tổ chức được xác minh. Hai cờ ảnh của mục thử nghiệm đã nhất quán ở API danh sách và chi tiết Production. |
| MySQL và Prisma | Lệnh `db:check` đọc các tệp DDL ngoài checkout. | `apps/backend/src/scripts/db-check.ts` · `73f0d37` | TEST PASS. Đối chiếu 121 bảng với các model Prisma, đủ 5 vai trò và đọc được 24 quyền trên MySQL 8.0.46. Lệnh Prisma `migrate diff` kiểm tra chỉ đọc trả về `No difference detected` giữa schema được theo dõi và MySQL Local. |
| Health và triển khai | Health chỉ cho biết dịch vụ đang nghe, nên khó xác minh commit thực tế. | `apps/backend/src/routes/health.routes.ts` · `73f0d37` | TEST PASS, PRODUCTION VERIFIED. Vercel báo thành công cho `5604bb5`. Render trả SHA đầy đủ của cùng commit qua cả URL trực tiếp và Vercel. Health của TiDB trả HTTP 200 trên cả hai đường gọi. |

## Bằng chứng chạy thực tế

- Build và TypeScript cho frontend và backend, Prisma validate, 30 kiểm thử auth/media/crop sẵn có và kiểm thử hồi quy danh mục, branding, health đều pass.
- Smoke trình duyệt ở chế độ khách đã mở trang chủ, đăng nhập ADMIN và Tương trợ trên hai môi trường. Trang Hoạt động của tôi, Tổ chức và Chiến dịch yêu cầu đăng nhập.
- API công khai đọc được bảng tin, danh mục tổ chức, tương trợ và khu vực. Tìm kiếm bài viết trả HTTP 200 theo đúng định dạng danh sách và con trỏ. API riêng của cả năm danh mục Hoạt động của tôi, Messenger, thông báo và ADMIN từ chối khách với HTTP 401. Smoke này kiểm tra ranh giới xác thực, còn quyền theo vai trò, quyền sở hữu, MFA và các thao tác ghi cần tài khoản kiểm thử.
- Local chỉ có một tổ chức `APPROVED` và hai chiến dịch có trạng thái `PENDING` và `CANCELLED`. Chiến dịch thấy trong danh mục Local mang cờ `isTest`. Danh mục Production trả một tổ chức thử nghiệm và không có chiến dịch công khai. Chưa xác nhận trạng thái các bản ghi TiDB ngoài phần API công khai.
- API ảnh công khai của một bài viết Production trả dữ liệu với MIME khớp metadata. Engine.IO bắt tay được trực tiếp qua Render. Đường dẫn Socket.IO trên Vercel trả HTML, trong khi bundle Production dùng origin Render cho runtime thông báo. Giao nhận Messenger và thông báo giữa các tài khoản vẫn cần kiểm thử.
- Ba module hỗ trợ, vật phẩm và tình nguyện đều được báo khả dụng trong Production. Route đọc V2 của hỗ trợ và vật phẩm yêu cầu đăng nhập. Các cờ ghi ảnh, tương tác và toàn bộ quy trình V1/V2 vẫn cần xác minh có xác thực. Không có giao dịch tài chính, lần gọi Nova AI hoặc thao tác ghi Production trong đợt kiểm tra.

## Phạm vi còn chờ xác minh

| Module | Trạng thái | Phần còn lại |
| --- | --- | --- |
| ADMIN và tài khoản | BLOCKED | Phải có tài khoản kiểm thử với vai trò thích hợp để chạy MFA, quản trị người dùng, vận hành báo cáo và audit log, xác minh độc lập, CRUD và kiểm tra quyền sở hữu. |
| Tương trợ, nhóm, bảng tin, Messenger và thông báo | BLOCKED | Phải có tài khoản kiểm thử kiểm soát được để chạy luồng đăng, duyệt, hủy, upload và realtime với nhiều vai trò. |
| Tổ chức, chiến dịch và đồng bộ dữ liệu | BLOCKED | Cần hồ sơ thật đủ điều kiện và quyền đọc TiDB để kiểm tra trạng thái mới nhất, đối chiếu cấu trúc, khóa, quyền DB và lập phạm vi đồng bộ. Dữ liệu xác minh thử nghiệm ở Local không đủ điều kiện xuất bản Production. |
| R2 | BLOCKED | Chưa có quyền bucket để đối chiếu metadata và kiểm tra upload, quyền đọc riêng tư, video và tệp minh chứng. |
| Bản đồ, Google Maps, tìm kiếm và Nova | TODO / BLOCKED | Danh mục địa điểm và route `/locations` vẫn được giới hạn ở development. Cần kiểm tra dữ liệu địa điểm và điều kiện công khai trước khi mở luồng tương ứng. Google Maps và Nova cần kiểm thử theo cấu hình của tài khoản. |
| Render và Vercel | BLOCKED đối với log nội bộ | Xác minh rollout bằng trạng thái commit của GitHub, bundle và endpoint public. Quyền dashboard/log chưa được xác lập. |
