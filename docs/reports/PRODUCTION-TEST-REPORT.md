# Báo cáo kiểm thử

| ID | Kiểm thử | Phạm vi | Kết quả |
| --- | --- | --- | --- |
| PROD-01 | `npm run db:check` | MySQL Local, cấu trúc tên bảng và quyền nền | TEST PASS |
| PROD-02 / PROD-06 / PROD-07 | `npm test` | 30 test sẵn có, 4 test hồi quy về đích đăng nhập, danh mục và guard route hủy bài vật phẩm | TEST PASS, 34/34 |
| PROD-13 | Kiểm tra TypeScript, build và Prisma validate | Frontend/backend | BUILD PASS |
| PROD-02 / PROD-05 / PROD-06 / PROD-08 | QA với hai tài khoản riêng trong MySQL Local | Xác minh email, USER login và HttpOnly, từ chối ADMIN, 5 danh mục hoạt động, kết bạn, đọc thông báo, người nhận Messenger và đăng xuất | TEST PASS |
| PROD-06 | Tương trợ V2 qua HTTP với hai tài khoản | Đăng bài hỗ trợ và cho tặng, chặn tự đăng ký và đăng ký trùng, duyệt/từ chối/hủy đăng ký, chặn người khác hoặc khi có cam kết đang xử lý, hủy bài và xác minh chi tiết công khai trả 404 | TEST PASS trên Local |
| PROD-12 | Edge headless đang là khách | Trang chủ, đăng nhập ADMIN và Tương trợ tại 1440, 1280, 768 và 390 px trên Local và Production | TEST PASS, 24/24 kiểm tra hiển thị và tràn ngang |
| PROD-02 / PROD-12 | Browser E2E với USER trong MySQL Local | Khách vào thẳng `/admin`, đăng nhập bằng form thường về trang chủ, sau đó vào trực tiếp `/admin` và thấy từ chối 403 | TEST PASS |
| PROD-08 | Bắt tay công khai Render | Engine.IO qua polling và WebSocket trực tiếp | PRODUCTION VERIFIED cho tầng truyền tải. Chưa xác minh giao nhận với tài khoản Production. |

Bộ QA chạy opt-in bằng `npm run test:qa:local -- --allow-test-data --confirm-local-development-db`. Cấu hình MFA giả lập chỉ tồn tại trong tiến trình QA Local và chặn HTTP ngoài loopback, để ca từ chối ADMIN chạy đến bước xác minh vai trò mà không gửi mail. Đã vô hiệu hóa 17 tài khoản Local có ID 258–274. Không còn phiên, tin nhắn, thông báo chưa đọc, bài tương trợ hoặc đăng ký QA đang hoạt động. Audit xác thực được giữ lại. Không tạo dữ liệu QA trong Production, gọi Nova AI hoặc thực hiện giao dịch tài chính.


## Bổ sung sau e81b11f

- QA Local tài khoản 275 và 276 đã kiểm tra tạo và đọc bài công khai, quyền sửa và xóa giữa hai tài khoản, tạo và xóa bình luận, xóa bài khỏi luồng công khai, xoay cookie HttpOnly, đọc phiên mới và đăng xuất. Kịch bản pass và xác minh hai tài khoản đã bị vô hiệu hóa, không còn phiên hiệu lực.
- Fixture HTTP chỉ hiển thị chiến dịch ACTIVE có tổ chức được xác minh độc lập và dấu xuất bản Production còn hiệu lực. Hồ sơ thử nghiệm và xác minh hết hạn bị loại.
- API ảnh bài viết Production trả 200, MIME khớp metadata và có dữ liệu ảnh. Mẫu 20 bài công khai không có video để kiểm tra Range. Trang Maps trả 200, hai API địa điểm trả 404 và Nova status trả 401 cho khách. Không gọi provider AI.

## Kết quả bổ sung từ `86cecb4` · 11/12/2026

- `npm run typecheck`, `npm run build`, `npm test` (38/38) và `npm run db:validate` đạt.
- Hồi quy HTTP Maps kiểm tra cờ công khai, danh mục, danh sách, chi tiết, giới hạn vị trí đến khu vực và loại hồ sơ thử nghiệm hoặc không có chấp thuận. Kiểm tra route ghi tắt trên Production.
- Hồi quy Nova kiểm tra thứ tự có hiệu lực, metadata Ollama, chấp thuận trước khi gọi provider ngoài và fallback bằng provider giả lập. Không gọi cloud AI.
- Hai tài khoản QA Local kiểm tra avatar PNG, cover JPEG, ảnh bài viết và video MP4. Xác minh quyền đọc profile riêng tư, MIME, Range 206, Range ngoài tệp 416 và quyền đọc sau xóa bài. Đã dọn media cùng tệp thử nghiệm, vô hiệu hóa hai tài khoản và kiểm tra phiên.
- Phần có xác thực trên Production và việc đối chiếu bên trong bucket R2 còn chờ quyền. Bằng chứng Local được ghi riêng khỏi kết quả Production.


## Bàn giao bản sửa biểu mẫu · 11/12/2026

- Bản sửa biểu mẫu có 43 bài kiểm thử tự động. Các ca mới bao phủ độ dài Unicode của MFA, giới hạn mô tả tổ chức, ngày chiến dịch và cờ ghi/đăng vật phẩm.
- QA MySQL Local bật nhánh kiểm tra Production trong tiến trình riêng cho quản lý nhóm. Đã kiểm tra tạo nhóm, cập nhật thông tin, chính sách, CRUD nội quy, cờ tắt, khách và tài khoản ngoài nhóm. Edge Local tạo nhóm riêng tư và xác minh mô tả đã lưu trên giao diện. Đã xóa nhóm thử và thu hồi phiên.
- QA vật phẩm Local với hai người dùng xác minh bản nháp riêng tư, quyền đăng của chủ hồ sơ và quyền từ chối người khác. Edge Local xác minh form đăng thành công khi cấu hình đính kèm trả 503 và khôi phục bản nháp khi lần đăng đầu trả 503. Tài khoản và dữ liệu thử nghiệm đã được dọn.
- Edge Local với phản hồi API kiểm soát được xác minh ba chế độ MFA gửi đủ 128 điểm mã Unicode và chặn 129 điểm mã trước khi gọi API.
- Lệnh tái hiện phần nhóm là `node --env-file=apps/backend/.env --import=tsx apps/backend/tests/integration/group-settings.qa.mts --allow-test-data --confirm-local-development-db`.
