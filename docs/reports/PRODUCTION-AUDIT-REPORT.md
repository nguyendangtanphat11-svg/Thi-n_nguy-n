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


## Kiểm kê lại sau e81b11f

GitHub, Render và Vercel khớp mốc bắt đầu. Không tìm thấy CLI Render, Vercel, Cloudflare hoặc GitHub đã cài trong PATH, hay tên cấu hình QA hoặc TiDB/R2 riêng trong các nguồn cấu hình được kiểm tra. Kết nối MySQL hiện có là Local. Thiếu hộp thư QA có thể nhận thư xác minh và phiên ADMIN hợp lệ để cấp quyền.

Local có một tổ chức APPROVED, không có lượt xác minh độc lập Production còn hiệu lực, và có hai chiến dịch ở trạng thái PENDING và CANCELLED. Production trả HTTP 200 với hai danh mục rỗng và cờ danh mục tổ chức đang bật. Lọc xác minh và hết hạn được kiểm tra qua fixture. Các API công khai không cho biết số hồ sơ TiDB chưa đủ điều kiện, nên nguyên nhân dữ liệu ở TiDB vẫn cần quyền đọc.

## Kiểm kê bổ sung từ `86cecb4` · 11/12/2026

- Route danh mục và địa điểm trả 404 trên cả Render và URL qua Vercel vì cùng dùng cờ chỉ dành cho Development. Rewrite Vercel đã chuyển tiếp đúng. Bản sửa sử dụng `PROD_COMMUNITY_READ_ENABLED` đã có.
- Lọc tổ chức và chiến dịch công khai yêu cầu dấu xác minh độc lập còn hiệu lực. Hai API trả HTTP 200 với danh sách rỗng trên Production. API chỉ trả dữ liệu thỏa bộ lọc, nên cần TiDB chỉ đọc để phân biệt thiếu dữ liệu, trạng thái, hết hạn và quan hệ bản ghi.
- Transport email hiện có hỗ trợ SMTP và Gmail API gửi thư. Các nguồn quyền đã dùng không có hộp thư chuyên dụng để nhận thư QA hoặc phiên quản trị Render để đọc trạng thái cấu hình và nhật ký gửi Production.
- Cấp ADMIN QA qua đường quản trị hiện có yêu cầu tài khoản ACTIVE đã xác minh email, quản trị viên có `role.manage` và MFA gần đây. Script bootstrap MFA dùng cho tài khoản ADMIN đủ điều kiện.


## Bàn giao bản sửa biểu mẫu · 11/12/2026

- Lưu thông tin, chính sách và nội quy nhóm gọi giao dịch chỉ dành cho Local dù các form đã có trên Production. Bản sửa dùng cờ và giao dịch Production đang áp dụng cho tạo nhóm, kiểm tra `SETTINGS_MANAGE` hoặc `RULE_MANAGE` trong giao dịch.
- Khả năng đăng vật phẩm trước đây phụ thuộc kết quả tải cấu hình đính kèm. Trạng thái đọc, ghi và đăng ngay nay xuất phát từ cùng chính sách route và service.
- API quản lý ảnh logo/cover hồ sơ tổ chức đang dùng bộ lưu trữ Local. Để mở trên Production cần adapter R2 giới hạn theo chủ hồ sơ và loại ảnh, cùng bằng chứng duyệt nội dung media.
