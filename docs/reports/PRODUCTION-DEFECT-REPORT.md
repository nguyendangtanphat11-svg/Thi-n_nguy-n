# Sổ lỗi và giới hạn còn lại

| ID | Phát hiện | Trạng thái hoặc điều kiện tiếp tục |
| --- | --- | --- |
| PROD-02-01 | Đích ADMIN vẫn được dùng ngay sau khi USER đăng nhập thường. | Có bản sửa và test trong [báo cáo bản sửa](PRODUCTION-FIX-REPORT.md). |
| PROD-07-01 | Ngoại lệ theo cấu hình cho phép hiển thị hồ sơ thử nghiệm trong danh mục Production. | Có bản sửa và test trong [báo cáo bản sửa](PRODUCTION-FIX-REPORT.md). |
| PROD-06-01 | Hủy bài V2 gặp guard dành cho bản ghi V1 và route hủy vật phẩm thiếu trên Production. | TEST PASS trên Local cho quyền sở hữu, đăng ký, trạng thái bị giữ và thao tác hủy. Chờ kiểm thử ghi tự động có xác thực ở Production. |
| PROD-01-01 | Health xác nhận kết nối TiDB, chưa có chứng cứ về đối chiếu schema và quyền truy vấn đầy đủ. | BLOCKED. Cần kết nối đọc TiDB được cấp hợp lệ. |
| PROD-02-02 | Chưa xác minh cấp tài khoản ADMIN, OTP và các quyền sau MFA trong Production. | BLOCKED. Cần phiên quản trị hoặc quy trình cấp quyền có hộp thư QA kiểm soát được. |
| PROD-07-02 | Production chưa có chiến dịch công khai qua API. Baseline Local chỉ hiển thị chiến dịch thử nghiệm. | BLOCKED. Cần xác minh dữ liệu thật đủ điều kiện qua luồng nghiệp vụ. |
| PROD-09-01 | Chưa xác minh bucket, upload, Range và riêng tư từng loại media. | BLOCKED. Cần quyền bucket và người dùng QA Production. |
| PROD-10-01 | Các route địa điểm hiện giới hạn ở development. | BLOCKED cho rollout. Cần dữ liệu địa điểm đã xác minh và quyền kiểm tra cấu hình. |
| PROD-12-02 | Chưa có browser E2E Production đa kích thước và đủ vai trò. | BLOCKED với các ca có xác thực. Phân biệt kết quả QA Local và smoke Production trong checklist. |


## Kiểm tra lại quyền và dữ liệu sau e81b11f

- PROD-02-02 cần hộp thư QA kiểm soát được và quy trình cấp ADMIN đã xác thực MFA. Các ca USER Production cũng cần xác minh email hợp lệ.
- PROD-01-01 và PROD-07-02 cần kết nối TiDB chỉ đọc có quyền đọc metadata schema và trạng thái tổ chức/chiến dịch. MySQL Local không có chiến dịch ACTIVE để dùng làm bản ghi tham chiếu Production.
- PROD-09-01 có bằng chứng ảnh công khai. Video Range, truy cập object, quyền upload/xóa và dữ liệu riêng vẫn chờ fixture và quyền thích hợp.

## Xử lý bổ sung từ `86cecb4` · 11/12/2026

- Maps trả 404 do route đọc bị buộc vào cờ Development. Đã sửa đăng ký route và thêm kiểm thử HTTP với dữ liệu đủ điều kiện, hồ sơ Local, thiếu chấp thuận và giới hạn độ chính xác vị trí.
- Nova status có thể báo khả dụng khi `NOVA_PROVIDER_ORDER` loại hết provider đủ điều kiện. Đã sửa trạng thái AUTO và thêm hồi quy cho thứ tự, Ollama Local và fallback có chấp thuận.
- Sự cố tiềm ẩn ở Messenger, Notifications, AI thực tế và đường ghi R2 Production vẫn cần tái hiện bằng tài khoản QA có xác minh và quyền sử dụng hợp lệ. Hiện có bằng chứng Local cho quyền sở hữu media, HTTP Range và thu hồi quyền đọc sau xóa.


## Bàn giao bản sửa biểu mẫu · 11/12/2026

- Nhóm trả 503 khi lưu form quản lý trên Production. Đã đưa các thao tác lưu vào giao dịch hỗ trợ Production và giữ khóa nhóm, kiểm tra phiên và quyền.
- Mạng tải cấu hình đính kèm chậm hoặc lỗi có thể khiến nút đăng vật phẩm chỉ lưu bản nháp. Đã tách khả năng đăng và cho chủ hồ sơ tiếp tục từ bản nháp hợp lệ.
- MFA cắt mật khẩu Unicode hợp lệ. Hồ sơ tổ chức tính sai phần mô tả đi kèm. Chỉnh chiến dịch có thể gửi ngày bắt đầu đã qua. Đã đồng bộ kiểm tra dữ liệu với chính sách backend.
- Form Production ghi rõ tình trạng ảnh hồ sơ tổ chức trước khi lưu. Đường upload và liên kết ảnh trên R2 vẫn là hạng mục phụ thuộc quyền và chính sách media.
