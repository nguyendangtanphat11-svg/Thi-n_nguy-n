# Community Connect V1.2 · Kế hoạch thực hiện

Mốc bàn giao là `5604bb5` ngày 10/12/2026. Local là chuẩn giao diện và nghiệp vụ. Báo cáo này sử dụng các ID PROD-00 đến PROD-14 trong chỉ thị nghiệm thu.

| ID | Phạm vi | Điều kiện đóng |
| --- | --- | --- |
| PROD-00 | Kiểm kê repo, routes, dịch vụ, cấu hình và môi trường | Ghi nhận hiện trạng, ưu tiên lỗi và giới hạn truy cập |
| PROD-01 | MySQL, Prisma, TiDB và dữ liệu tham chiếu | Đối chiếu schema thực tế và quyền đọc, kiểm tra thay đổi dữ liệu nếu có |
| PROD-02 | Xác thực, phiên, RBAC và MFA | Xác minh USER và ADMIN qua các đường đăng nhập và API tương ứng |
| PROD-03 | Quản trị từng module | Kiểm thử thao tác bằng tài khoản ADMIN đã qua MFA |
| PROD-04 | Bảng tin | Kiểm thử đăng, sửa, xóa, phân trang, tương tác và media |
| PROD-05 | Hồ sơ, bạn bè và nhóm | Kiểm thử quyền chủ sở hữu và thao tác giữa nhiều tài khoản |
| PROD-06 | Tương trợ và Hoạt động của tôi | Kiểm thử quy trình hai tài khoản, danh mục và số lượng/trạng thái |
| PROD-07 | Tổ chức và chiến dịch | Kiểm thử hồ sơ xác minh hợp lệ, xuất bản và chiến dịch |
| PROD-08 | Messenger và thông báo | Xác minh người nhận thực tế nhận sự kiện và đọc dữ liệu |
| PROD-09 | Media và R2 | Xác minh upload, quyền đọc/xóa, video và dọn dữ liệu QA |
| PROD-10 | Maps, Search và Nova | Xác minh những luồng đã mở theo cấu hình Production |
| PROD-11 | Bảo mật và hiệu suất | Kiểm thử phòng vệ, quyền sở hữu, lỗi đồng thời và giới hạn |
| PROD-12 | Kiểm thử toàn hệ thống | Chạy API, realtime, browser E2E đa kích thước và hồi quy |
| PROD-13 | Triển khai | Đối chiếu SHA, Render, Vercel, health và API sau rollout |
| PROD-14 | Báo cáo và bàn giao | Ghi chứng cứ từng hạng mục và cập nhật tiêu chí nghiệm thu |

[Checklist](WEB-ACCEPTANCE-CHECKLIST.md) ghi trạng thái thực tế. [Báo cáo lỗi](PRODUCTION-DEFECT-REPORT.md) ghi lỗi cần xử lý tiếp. [Báo cáo Production ở mốc bàn giao](../PRODUCTION-STATUS.md) lưu bằng chứng của phiên trước.


## Cách theo dõi từ e81b11f

Theo dõi riêng triển khai chức năng, rà mã, kiểm thử Local, kiểm thử Production, rollout và nghiệm thu trong checklist. Các điều kiện đóng giai đoạn ở bảng trên tiếp tục áp dụng.

### Tiến độ tiếp nối từ `86cecb4` · 11/12/2026

Đợt này sửa hai hành vi. Maps đăng ký route đọc danh mục và địa điểm theo cờ đọc công khai hiện có của Production. Nova tính trạng thái AUTO theo tập provider mà router thực sự có thể chọn. Ghi nhận kết quả theo từng môi trường trong [checklist](WEB-ACCEPTANCE-CHECKLIST.md) và [báo cáo kiểm thử](PRODUCTION-TEST-REPORT.md). Các điều kiện nghiệm thu có xác thực và đối chiếu dữ liệu TiDB vẫn áp dụng.


## Bàn giao bản sửa biểu mẫu · 11/12/2026

Bản sửa tiếp theo xử lý lưu cấu hình và nội quy nhóm, công bố vật phẩm từ bản nháp, độ dài mật khẩu MFA, mô tả hồ sơ tổ chức và ngày chiến dịch. Các chức năng giữ luồng API và điều kiện cấp quyền hiện có. Theo dõi bằng chứng và tiêu chí nghiệm thu trong [checklist](WEB-ACCEPTANCE-CHECKLIST.md).
