# Kiểm kê Production · 10/12/2026

| Hạng mục | Bằng chứng |
| --- | --- |
| Git | Local HEAD và `origin/main` khởi đầu cùng trỏ tới `5604bb5`. Báo cáo phiên trước đã có trong workspace. |
| Công cụ | Node 24.16.0 và npm 11.13.0. Root package có typecheck, build và Prisma validate. Không thấy script lint trong package. |
| Cơ sở dữ liệu | `npm run db:check` đọc được MySQL 8.0.46, đối chiếu 121 model với 121 bảng, đủ năm mã vai trò và đọc được 24 quyền. Prisma schema diff chỉ đọc ở mốc bàn giao không thấy khác biệt với Local. Prod health xác nhận TiDB kết nối. |
| Danh mục | Baseline Vercel có một tổ chức và mục đó mang `isTest`. Không có chiến dịch công khai. Đối chiếu source xác định ngoại lệ trong route công khai dùng biến `PROD_DEMO_ORGANIZATION_ID`. |
| Xác thực | UI kiểm tra chính sách route, MFA backend kiểm tra role trong transaction. Nhánh khôi phục đích sau đăng nhập có thể gửi USER tới trang ADMIN rồi mới bị guard chặn. |
| Vị trí | Route danh mục địa điểm và workflow xuất bản dùng cờ chỉ Local. Public DTO dùng độ chính xác khu vực. Chưa xác lập dữ liệu và cấu hình đủ điều kiện để mở trên Production. |
| Media và realtime | Mốc bàn giao xác minh một ảnh feed công khai và bắt tay Engine.IO trực tiếp qua Render. Quyền bucket, video, private media và giao nhận tài khoản Production vẫn cần xác minh. |
| Tích hợp | Không gửi yêu cầu tới provider Nova, không thử giao dịch tài chính thật. Google Maps chưa được xác nhận với cấu hình Production. |

[Kiểm thử](PRODUCTION-TEST-REPORT.md) · [Triển khai](PRODUCTION-DEPLOYMENT-REPORT.md)
