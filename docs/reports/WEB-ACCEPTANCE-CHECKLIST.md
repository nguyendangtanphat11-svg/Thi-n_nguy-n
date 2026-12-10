# Checklist nghiệm thu web

Mỗi dòng đại diện một giai đoạn, với điều kiện đóng trong [kế hoạch](COMMUNITY-CONNECT-V1.2-MASTER-DEVELOPMENT-PLAN.md). Tỷ lệ tổng kết chỉ tính các dòng đã đóng theo bằng chứng.

| ID | Giai đoạn | Trạng thái | Bằng chứng hoặc phần còn lại |
| --- | --- | --- | --- |
| PROD-00 | Kiểm kê | IN PROGRESS | Hiện trạng checkout, MySQL, health và danh mục đã có. Chưa đọc log/cấu hình dịch vụ nội bộ. |
| PROD-01 | Database | BLOCKED | MySQL TEST PASS. Chưa đối chiếu schema và quyền TiDB. |
| PROD-02 | Auth và RBAC | IN PROGRESS | Local TEST PASS cho xác minh email, USER, từ chối ADMIN và đăng xuất. Chờ ma trận ADMIN/MFA và phiên Production. |
| PROD-03 | ADMIN | BLOCKED | Cần ADMIN đã qua MFA để kiểm thử thao tác của các module. |
| PROD-04 | Community Feed | BLOCKED | Đọc công khai đã kiểm tra ở mốc bàn giao. Cần kiểm thử CRUD và tương tác bằng dữ liệu QA. |
| PROD-05 | Profile, Friends và Groups | IN PROGRESS | Local TEST PASS cho đổi quyền hiển thị hồ sơ, lời mời và chấp nhận kết bạn. Còn luồng nhóm và kiểm thử Production. |
| PROD-06 | Tương trợ và Hoạt động của tôi | IN PROGRESS | Local TEST PASS cho 5 danh mục và vòng đời V2 đang kiểm thử. Còn V1, hoàn tất giao nhận, giới hạn số lượng đồng thời và các ca ghi Production. |
| PROD-07 | Tổ chức và chiến dịch | IN PROGRESS | Hồi quy loại hồ sơ QA đã pass. Cần thử xuất bản thật hợp lệ. |
| PROD-08 | Messenger và thông báo | IN PROGRESS | Local TEST PASS cho người nhận tin WebSocket và nhận/đọc thông báo. Production đã kiểm tra tầng vận chuyển. Còn giao nhận xác thực, reconnect và đa tab. |
| PROD-09 | R2 và Media | BLOCKED | Cần quyền bucket, người dùng QA và kiểm tra media riêng tư. |
| PROD-10 | Maps, Search và Nova | BLOCKED | Tìm kiếm bài viết đã smoke ở mốc bàn giao. Cần cấu hình Maps và provider Nova để xác minh thêm. |
| PROD-11 | Security và Performance | IN PROGRESS | Có kiểm tra phiên, route guard và auth nền. Còn ma trận quyền sở hữu và độ trễ các luồng chính. |
| PROD-12 | Test toàn hệ thống | IN PROGRESS | 34/34 test Node, QA API có xác thực, browser E2E USER trên Local và 24/24 trang/viewport ở chế độ khách. Còn browser E2E có xác thực trên Production và ma trận vai trò. |
| PROD-13 | Deployment | IN PROGRESS | PRODUCTION VERIFIED cho SHA `bcc4cb5` và `b31e7ac`, health, TiDB và API công khai. Chưa chạy nghiệm thu có xác thực trên Production. |
| PROD-14 | Tài liệu | HOÀN THÀNH | Đã lưu tám tài liệu nghiệm thu, bằng chứng kiểm thử và các blocker còn lại. |
