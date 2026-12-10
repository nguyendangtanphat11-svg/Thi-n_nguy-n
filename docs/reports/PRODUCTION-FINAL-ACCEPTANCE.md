# Bàn giao nghiệm thu

**Trạng thái hiện tại.** Dự án chưa sẵn sàng nghiệm thu toàn bộ. Checklist có 15 giai đoạn. Đã đóng 1 giai đoạn về tài liệu, còn 14 giai đoạn cần thêm bằng chứng theo các tiêu chí hoàn tất. Tỷ lệ theo giai đoạn là 6,7%. Kết quả kiểm thử theo test case được ghi riêng.

[Kế hoạch](COMMUNITY-CONNECT-V1.2-MASTER-DEVELOPMENT-PLAN.md) · [Checklist](WEB-ACCEPTANCE-CHECKLIST.md) · [Kiểm kê](PRODUCTION-AUDIT-REPORT.md) · [Bản sửa](PRODUCTION-FIX-REPORT.md) · [Kiểm thử](PRODUCTION-TEST-REPORT.md) · [Triển khai](PRODUCTION-DEPLOYMENT-REPORT.md) · [Lỗi còn lại](PRODUCTION-DEFECT-REPORT.md)

Điều kiện còn lại gồm toàn bộ ma trận ADMIN và người dùng, kiểm thử ghi Production bằng dữ liệu QA cách ly, đối chiếu schema TiDB, xác minh các quyền và dữ liệu R2, cùng các luồng Google Maps/Nova theo cấu hình được cấp. Việc nghiệm thu của chủ hệ thống chưa được ghi nhận.

Checkpoint để tiếp tục từ commit `b31e7ac`. Chạy bộ hồi quy `npm test` và QA Local qua lệnh opt-in ghi trong [báo cáo kiểm thử](PRODUCTION-TEST-REPORT.md). Các bước cần quyền hệ thống gồm lấy log triển khai, truy cập TiDB chỉ đọc, kiểm tra bucket R2 và cấp tài khoản QA Production bằng quy trình xác thực hiện có.


## Checkpoint bổ sung sau e81b11f

Giữ mốc lịch sử ở trên. Bằng chứng mới gồm refresh, sở hữu bài viết, CRUD bình luận trên Local, hồi quy hiển thị chiến dịch và đọc ảnh công khai Production. [Ma trận theo tiêu chí](WEB-ACCEPTANCE-CHECKLIST.md) tách riêng sáu loại tiến độ. Trạng thái toàn bộ vẫn chưa sẵn sàng nghiệm thu. Các blocker đã được kiểm tra lại bằng các nguồn quyền hiện có.
