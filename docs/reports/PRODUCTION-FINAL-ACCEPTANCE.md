# Bàn giao nghiệm thu

**Trạng thái hiện tại.** Dự án chưa sẵn sàng nghiệm thu toàn bộ. Checklist có 15 giai đoạn. Đã đóng 1 giai đoạn về tài liệu, còn 14 giai đoạn cần thêm bằng chứng theo các tiêu chí hoàn tất. Tỷ lệ theo giai đoạn là 6,7%. Kết quả kiểm thử theo test case được ghi riêng.

[Kế hoạch](COMMUNITY-CONNECT-V1.2-MASTER-DEVELOPMENT-PLAN.md) · [Checklist](WEB-ACCEPTANCE-CHECKLIST.md) · [Kiểm kê](PRODUCTION-AUDIT-REPORT.md) · [Bản sửa](PRODUCTION-FIX-REPORT.md) · [Kiểm thử](PRODUCTION-TEST-REPORT.md) · [Triển khai](PRODUCTION-DEPLOYMENT-REPORT.md) · [Lỗi còn lại](PRODUCTION-DEFECT-REPORT.md)

Điều kiện còn lại gồm toàn bộ ma trận ADMIN và người dùng, kiểm thử ghi Production bằng dữ liệu QA cách ly, đối chiếu schema TiDB, xác minh các quyền và dữ liệu R2, cùng các luồng Google Maps/Nova theo cấu hình được cấp. Việc nghiệm thu của chủ hệ thống chưa được ghi nhận.

Checkpoint để tiếp tục từ commit `b31e7ac`. Chạy bộ hồi quy `npm test` và QA Local qua lệnh opt-in ghi trong [báo cáo kiểm thử](PRODUCTION-TEST-REPORT.md). Các bước cần quyền hệ thống gồm lấy log triển khai, truy cập TiDB chỉ đọc, kiểm tra bucket R2 và cấp tài khoản QA Production bằng quy trình xác thực hiện có.


## Checkpoint bổ sung sau e81b11f

Giữ mốc lịch sử ở trên. Bằng chứng mới gồm refresh, sở hữu bài viết, CRUD bình luận trên Local, hồi quy hiển thị chiến dịch và đọc ảnh công khai Production. [Ma trận theo tiêu chí](WEB-ACCEPTANCE-CHECKLIST.md) tách riêng sáu loại tiến độ. Trạng thái toàn bộ vẫn chưa sẵn sàng nghiệm thu. Các blocker đã được kiểm tra lại bằng các nguồn quyền hiện có.

## Tiến độ từ `86cecb4` · 11/12/2026

Bản sửa địa điểm giới hạn dữ liệu ở cơ sở công khai có xác minh độc lập, bằng chứng hợp lệ và chấp thuận. Bản sửa Nova đồng bộ trạng thái AUTO với router. Build, TypeScript, 38 bài kiểm thử và xác thực schema Prisma đạt. QA media Local đã dọn nội dung và vô hiệu hóa tài khoản thử nghiệm.

Nghiệm thu toàn bộ còn chờ các quyền tối thiểu bên dưới.

- Cho phép nhận thư tại hộp thư QA riêng để xác minh hai USER và kiểm thử khôi phục mật khẩu. Sau QA, vô hiệu hóa tài khoản và thu hồi phiên.
- Quản trị viên có `role.manage` và phiên MFA hợp lệ cấp quyền cho một tài khoản QA đã xác minh qua luồng hiện có, rồi thu hồi quyền và phiên sau kiểm thử.
- Cấp quyền xem cấu hình/trạng thái gửi email và log Production trong Render, kèm phiên đọc TiDB giới hạn ở metadata schema, quyền truy cập và bảng nghiệp vụ cần đối chiếu.
- Dùng phiên QA Production để kiểm thử upload/download qua ứng dụng. Việc đối chiếu bucket, metadata và xóa vật lý dùng quyền giới hạn theo object QA.


## Bàn giao bản sửa biểu mẫu · 11/12/2026

Form nhóm, vật phẩm, MFA, tổ chức và chiến dịch có bằng chứng mới trong [báo cáo kiểm thử](PRODUCTION-TEST-REPORT.md). Các bước có tài khoản Production còn cần hộp thư QA riêng và ADMIN MFA hợp lệ. Việc đối chiếu dữ liệu cần quyền đọc TiDB. Logo/cover hồ sơ tổ chức Production còn cần tích hợp quyền theo chủ sở hữu và duyệt media trên R2.
