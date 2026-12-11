# Bản sửa sau mốc 5604bb5

| Task ID | Vấn đề và nguyên nhân | Tệp và cách sửa | Test case | Việc còn lại |
| --- | --- | --- | --- | --- |
| PROD-02-01 | USER đăng nhập thành công từ đích ADMIN bị chuyển tới trang quản trị trước khi UI từ chối. Đích sau đăng nhập chưa đối chiếu policy route. | `apps/web/src/routes/return-target.ts`, `AppRouter.tsx`. Dùng policy đã đăng ký để chọn đích tương ứng vai trò. | `apps/web/tests/return-target.test.mts` kiểm tra USER, ADMIN, đích hợp lệ và URL ngoài ứng dụng. | Chạy browser E2E Production với tài khoản thật. |
| PROD-07-01 | Danh mục Production trả tổ chức chỉ xác minh thử nghiệm do có ngoại lệ theo ID cấu hình. | `apps/backend/src/modules/organizations/public-directory.routes.ts`. Danh sách và chi tiết dùng cùng điều kiện xác minh hiện hành. | `apps/backend/tests/integration/public-organization-directory.test.mts` dùng fixture route và kiểm tra bản ghi hợp lệ ở lô tiếp theo. | Xác minh xuất bản bằng tổ chức và chiến dịch đủ điều kiện. |
| PROD-06-01 | Menu đang gọi endpoint hủy, nhưng hỗ trợ và vật phẩm V2 bị chặn ở guard V1. Production thiếu route hủy bài cho tặng. | `apps/backend/src/modules/support/service.ts`, `resources/service.ts`, `resources/routes.ts`. Hủy trong transaction đang dùng cho xuất bản, khóa bản ghi và giữ cam kết đang xử lý hoặc đã giao. | QA Local hai người dùng kiểm tra cả trường hợp hủy thành công, sai chủ sở hữu và có đăng ký đang xử lý. Test route kiểm tra cờ Production và HTTP 401 của khách. | Xác minh thao tác hủy bằng người dùng QA Production. |
| PROD-12-01 | Kiểm tra khách ở mốc bàn giao chưa xác minh thao tác của USER và sự kiện gửi/nhận. | `apps/backend/tests/integration/local-account-realtime.qa.mts`. Tái sử dụng đăng ký, xác minh, phiên và socket của ứng dụng trong QA Local. | Kịch bản chạy opt-in và dọn các phiên, tài khoản cùng dữ liệu riêng do kịch bản tạo. | Bổ sung ma trận ADMIN, COORDINATOR, SPONSOR, VOLUNTEER và browser Production khi có quyền phù hợp. |

[Kết quả kiểm thử](PRODUCTION-TEST-REPORT.md) · [Commit và rollout](PRODUCTION-DEPLOYMENT-REPORT.md)


## Bổ sung sau e81b11f

PROD-02-03, PROD-04-01 và PROD-07-02 bổ sung kiểm thử, không đổi hành vi ứng dụng. Tệp kiểm thử là `local-account-realtime.qa.mts` và `public-organization-directory.test.mts` trong `apps/backend/tests/integration/`. Kết quả và giới hạn theo môi trường nằm trong [báo cáo kiểm thử](PRODUCTION-TEST-REPORT.md).

## Bản sửa chức năng từ `86cecb4` · 11/12/2026

- Maps dùng cờ đọc công khai Production cho danh mục, danh sách và chi tiết. Service kiểm tra tổ chức xác minh độc lập đang còn hiệu lực, chứng cứ kiểm duyệt và chấp thuận. Dữ liệu API dừng ở khu vực hành chính. Frontend dùng cờ ghi riêng để quyết định hiển thị nút đề xuất và báo cáo.
- Nova lấy danh sách provider runtime và áp dụng `NOVA_PROVIDER_ORDER` khi tính khả dụng của AUTO. Trên Local, kiểm tra model Ollama đã cấu hình qua metadata loopback. Hồi quy bao gồm fallback provider giả lập và từ chối gọi provider ngoài khi thiếu chấp thuận.


## Bàn giao bản sửa biểu mẫu · 11/12/2026

- Lưu thông tin, quyền riêng tư, chính sách và nội quy nhóm dùng giao dịch có xác thực lại phiên và kiểm tra quyền để chạy được khi cờ quản trị Production mở. Nhóm riêng tư yêu cầu xét duyệt người tham gia ngay từ lúc tạo.
- Form vật phẩm lấy cờ ghi và tự đăng từ API availability. Bản nháp có dấu cho phép đăng trực tiếp có thể được đăng tiếp từ chi tiết của chủ hồ sơ.
- Form MFA giữ mật khẩu Unicode theo giới hạn 128 điểm mã. Hồ sơ tổ chức tính giới hạn theo nội dung gửi và tải hai ảnh độc lập ở Local. Form chiến dịch báo ngày không hợp lệ trước khi gửi.
