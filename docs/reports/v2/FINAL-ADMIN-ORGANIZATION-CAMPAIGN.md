# Community Connect V2.0 · ADMIN, tổ chức và chiến dịch

Ngày kiểm tra 12/12/2026, giờ Việt Nam. Render và Vercel đang phục vụ mốc `484cef9` khi xác minh health. TiDB trả trạng thái kết nối. Phần dưới ghi bằng chứng từ MySQL Local và giới hạn phát hành.

## Lỗi và kết quả xử lý

| Mức | Phát hiện | Kết quả |
| --- | --- | --- |
| Cao | Đăng chiến dịch chính thức trả 500 khi tài khoản ứng dụng thiếu quyền ghi dấu xác minh | API trả 503, giao dịch rollback và chiến dịch giữ trạng thái PENDING. MySQL Local xác nhận thiếu quyền INSERT cho `reviewed_at`, `expires_at`, `review_note` của `campaign_verifications`. |
| Cao | ADMIN có `verification.submit` trong role Local và có thể gọi API tạo hồ sơ | API yêu cầu phiên người dùng đủ điều kiện, từ chối ADMIN ở luồng chủ hồ sơ và giữ quyền xét duyệt độc lập. |
| Cao | MANAGER tạo được bản nháp nhưng danh sách quản lý và route sửa dùng điều kiện OWNER | Trang quản lý dùng API theo tổ chức được phân quyền. Tạo, sửa và điều kiện đăng trực tiếp dùng cùng phạm vi OWNER/MANAGER. |
| Cao | Gmail không gửi được OTP quản trị dẫn đến lỗi 500 | Trả `MFA_SERVICE_UNAVAILABLE` và giữ yêu cầu xác thực ở trạng thái chưa có phiên. |
| Trung bình | MFA bỏ mục đích ban đầu khi quay lại trang quản trị. Nút xét duyệt phụ thuộc cấu hình build frontend | Dùng đường dẫn đã đăng ký và quyền của phiên. Trang xét duyệt lấy khả năng kiểm tra, duyệt và từ chối từ API có xác thực. |
| Trung bình | Form từ chối mô tả sai rằng chủ hồ sơ không gửi lại được | Khôi phục hướng dẫn đúng với quy trình gửi lại đã kiểm tra qua API. |

## Ma trận RBAC theo API

| Vai trò hoặc quan hệ | Quyền đã đọc từ MySQL Local | API | Bằng chứng |
| --- | --- | --- | --- |
| ADMIN | 24 quyền, gồm `role.manage`, `community.moderate`, `verification.review`, `verification.submit` | `/auth/mfa/*`, `/admin/dashboard/overview`, `/admin/organizations/review/*` | Local HTTP qua thiết lập MFA và OTP trong bộ gửi thư giả lập cô lập. Dashboard, từ chối hồ sơ độc lập và từ chối phát lại OTP đạt. |
| USER | 12 quyền, gồm `verification.submit` | `/me/organizations`, `/me/organizations/:id/verifications`, `/admin/organizations/review/*` | Local HTTP tạo, gửi và gửi lại hồ sơ mẫu đạt. USER bị từ chối khi truy cập API xét duyệt. |
| COORDINATOR | 16 quyền, gồm `verification.submit` | Cùng ranh giới quyền chủ hồ sơ và xét duyệt | Đã đối chiếu role mapping. Còn thiếu phiên kiểm thử riêng. |
| SPONSOR | 12 quyền, gồm `verification.submit` | Cùng ranh giới quyền chủ hồ sơ và xét duyệt | Đã đối chiếu role mapping. Còn thiếu phiên kiểm thử riêng. |
| VOLUNTEER | 12 quyền, gồm `verification.submit` | Cùng ranh giới quyền chủ hồ sơ và xét duyệt | Đã đối chiếu role mapping. Còn thiếu phiên kiểm thử riêng. |
| OWNER hoặc MANAGER đang hoạt động | Quyền theo bản ghi thành viên của đúng tổ chức | `/me/campaign-organizations`, `/me/organizations/:id/campaigns` | Local HTTP tìm tổ chức, tạo, sửa và từ chối phiên bản cũ đạt. Thử công bố với nhánh Production trên MySQL Local trả 503 và rollback. |
| MEMBER hoặc người ngoài tổ chức | Thành viên thường không có quyền quản lý chiến dịch | Các API quản lý ở trên | Kiểm thử chính sách từ chối MEMBER và tổ chức sai. Local HTTP từ chối người ngoài tổ chức. |

Fixture được tạo riêng trên loopback. Các tổ chức và chiến dịch QA đã được dọn. Đã thu hồi vai trò ADMIN QA, vô hiệu hóa tài khoản và xác nhận không còn phiên QA hiệu lực. TypeScript, build frontend/backend, Prisma validate và 58/58 bài test đạt trên workspace V2. Kết quả Gmail Live, R2 Live, TiDB schema và E2E Production có xác thực còn thiếu bằng chứng.

## Điều kiện phát hành

- Kiểm tra quyền thực tế của tài khoản chạy backend trên TiDB trước khi mở nghiệm thu công bố. Nếu cần bổ sung, phạm vi của thao tác này là INSERT cho cột dấu xác minh trên `campaign_verifications`, giữ danh sách cấp quyền theo phiên bản engine. [Quyền theo cột của TiDB](https://docs.pingcap.com/tidb/stable/column-privilege-management/)
- Hồ sơ đăng nhập DBA Local đã được thử bằng cấu hình lưu sẵn và MySQL từ chối. Chủ hệ thống cần khôi phục phiên DBA hợp lệ, hoặc tự áp dụng quyền đúng cột trên MySQL Local và xác minh cấu hình TiDB theo phạm vi riêng. [Quyền theo cột của MySQL](https://dev.mysql.com/doc/refman/8.0/en/grant.html#grant-column-privileges)
- Cần tài khoản ADMIN QA với MFA và tài khoản tổ chức QA qua hộp thư kiểm soát được để kiểm tra luồng có xác thực trên Production. Tài khoản nhận quyên góp và cơ chế đối soát vẫn là hạng mục chưa nghiệm thu.
