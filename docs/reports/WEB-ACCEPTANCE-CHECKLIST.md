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


## Tiêu chí có bằng chứng bổ sung sau e81b11f

| Task | Triển khai chức năng | Rà mã | QA Local | QA Production | Rollout | Nghiệm thu còn lại |
| --- | --- | --- | --- | --- | --- | --- |
| PROD-02-03 Xoay refresh cookie | Luồng hiện có | Controller phiên | TEST PASS cho xoay cookie HttpOnly, đọc phiên và đăng xuất | Chờ QA xác minh email | Hành vi giữ nguyên | Kiểm thử USER và ADMIN Production |
| PROD-04-01 Quyền sở hữu nội dung | Luồng hiện có | Route và chính sách chủ sở hữu | TEST PASS cho đăng, đọc, sửa, xóa và quyền giữa hai tài khoản | Chờ QA xác minh email | Hành vi giữ nguyên | Like, chia sẻ, media và CRUD Production |
| PROD-07-02 Hiển thị chiến dịch | Điều kiện hiện có | Trạng thái và dấu xác minh | Hồi quy HTTP có fixture đủ điều kiện, thử nghiệm và hết hạn | HTTP 200, danh mục rỗng | Hành vi giữ nguyên | Dữ liệu thật đủ điều kiện và quyền đọc TiDB |
| PROD-09-01 Media | Đọc công khai hiện có | Kiểm tra cấu hình quyền theo bucket | Chưa thêm ca upload | Ảnh trả 200 và MIME khớp | Hành vi giữ nguyên | Private media, upload, xóa object QA và video Range |
| PROD-10-01 Maps và Nova | Route hiện có | Cờ địa điểm và route Nova | Giữ bằng chứng trước | Trang Maps 200, API địa điểm 404, Nova status 401 cho khách | Hành vi giữ nguyên | Kiểm tra cấu hình Maps và xác thực Nova |

## Tiến độ từ `86cecb4` · 11/12/2026

| Hạng mục | Thay đổi đã kiểm thử | Nghiệm thu Production |
| --- | --- | --- |
| Maps | Route đọc theo cờ Production; hồi quy HTTP kiểm tra hồ sơ đủ điều kiện, thiếu chấp thuận và ẩn vị trí chính xác | Kiểm tra HTTP sau rollout. Cần địa điểm thực có quyền công bố để xác minh kết quả hiển thị |
| Nova | AUTO dựa trên thứ tự provider; mock fallback và kiểm tra chấp thuận | Cần phiên QA đã xác minh để kiểm tra chat và lịch sử. Gọi provider thật cần quyền và cấu hình phù hợp |
| Media | Local qua API cho avatar, cover, ảnh và MP4, quyền riêng tư, Range 206/416 và dọn fixture | Ảnh công khai có bằng chứng. Upload, video và xóa object QA cần tài khoản Production |
| Auth, Admin, Messenger và các luồng thành viên | Giữ bằng chứng của các đợt Local trước | Cần hai tài khoản QA xác minh email, thêm ADMIN đã MFA cho chức năng quản trị |
| Tổ chức, chiến dịch và TiDB | Hồi quy lọc hồ sơ đủ điều kiện có bằng chứng | Danh mục rỗng tại mốc bắt đầu. Cần đọc TiDB để xác định trạng thái hồ sơ và đối chiếu schema |


## Bàn giao bản sửa biểu mẫu · 11/12/2026

| Hạng mục | Bằng chứng kiểm thử | Tiêu chí Production còn lại |
| --- | --- | --- |
| Form cài đặt và nội quy nhóm | MySQL Local, nhánh cấu hình Production cho ghi nhóm, có kiểm tra sai quyền và cờ tắt | Kiểm tra lưu với chủ nhóm QA Production |
| Form đăng và tiếp tục đăng vật phẩm | Kiểm tra route HTTP và luồng có hai tài khoản Local | Kiểm tra upload kèm ảnh và workflow có xác thực Production |
| Form MFA | Edge Local và API kiểm soát được cho cả ba chế độ, 128/129 điểm mã | Đăng nhập, thiết lập và khôi phục bằng ADMIN QA Production |
| Form tổ chức và chiến dịch | Kiểm tra giới hạn mô tả, ngày bắt đầu và hành vi ảnh theo môi trường | Chạy workflow có xác thực và đối chiếu quyền media R2 |
