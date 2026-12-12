# Community Connect V2.0 · ADMIN, tổ chức và chiến dịch

Ngày kiểm tra 12/12/2026, giờ Việt Nam. Render và Vercel đang phục vụ mốc `484cef9` khi xác minh health. TiDB trả trạng thái kết nối. Phần dưới ghi bằng chứng từ MySQL Local và giới hạn phát hành.

## Lỗi và kết quả xử lý

| Mức | Phát hiện | Kết quả |
| --- | --- | --- |
| Cao | Đăng chiến dịch chính thức trả 500 khi tài khoản ứng dụng thiếu quyền ghi dấu xác minh | API trả 503, giao dịch rollback và chiến dịch giữ trạng thái PENDING. MySQL Local xác nhận thiếu quyền INSERT cho `reviewed_at`, `expires_at`, `review_note` của `campaign_verifications`. |
| Cao | ADMIN có `verification.submit` trong role Local và có thể gọi API tạo hồ sơ | API yêu cầu phiên người dùng đủ điều kiện, từ chối ADMIN ở luồng chủ hồ sơ và giữ quyền xét duyệt độc lập. |
| Cao | MANAGER tạo được bản nháp nhưng danh sách quản lý và route sửa dùng điều kiện OWNER | Trang quản lý dùng API theo tổ chức được phân quyền. Tạo, sửa và điều kiện đăng trực tiếp dùng cùng phạm vi OWNER/MANAGER. |
| Cao | Gmail không gửi được OTP quản trị dẫn đến lỗi 500 | Trả `MFA_SERVICE_UNAVAILABLE` và giữ yêu cầu xác thực ở trạng thái chưa có phiên. |
| Trung bình | MFA bỏ mục đích ban đầu khi quay lại trang quản trị. Nút xét duyệt phụ thuộc cấu hình build frontend | Dùng đường dẫn đã đăng ký và quyền của phiên. Trang xét duyệt lấy khả năng kiểm tra, duyệt và từ chối từ API có xác thực. |
| Trung bình | Form từ chối mô tả sai rằng chủ hồ sơ không gửi lại được | Khôi phục hướng dẫn đúng với quy trình gửi lại đã kiểm tra qua API. |

## Ma trận RBAC theo API

| Vai trò hoặc quan hệ | Quyền đã đọc từ MySQL Local | API | Bằng chứng |
| --- | --- | --- | --- |
| ADMIN | 24 quyền, gồm `role.manage`, `community.moderate`, `verification.review`, `verification.submit` | `/auth/mfa/*`, `/admin/dashboard/overview`, `/admin/organizations/review/*` | Local HTTP qua thiết lập MFA và OTP trong bộ gửi thư giả lập cô lập. Dashboard, từ chối hồ sơ độc lập và từ chối phát lại OTP đạt. |
| USER | 12 quyền, gồm `verification.submit` | `/me/organizations`, `/me/organizations/:id/verifications`, `/admin/organizations/review/*` | Local HTTP tạo, gửi và gửi lại hồ sơ mẫu đạt. USER bị từ chối khi truy cập API xét duyệt. |
| COORDINATOR | 16 quyền, gồm `verification.submit` | Cùng ranh giới quyền chủ hồ sơ và xét duyệt | Đã đối chiếu role mapping. Còn thiếu phiên kiểm thử riêng. |
| SPONSOR | 12 quyền, gồm `verification.submit` | Cùng ranh giới quyền chủ hồ sơ và xét duyệt | Đã đối chiếu role mapping. Còn thiếu phiên kiểm thử riêng. |
| VOLUNTEER | 12 quyền, gồm `verification.submit` | Cùng ranh giới quyền chủ hồ sơ và xét duyệt | Đã đối chiếu role mapping. Còn thiếu phiên kiểm thử riêng. |
| OWNER hoặc MANAGER đang hoạt động | Quyền theo bản ghi thành viên của đúng tổ chức | `/me/campaign-organizations`, `/me/organizations/:id/campaigns` | Local HTTP tìm tổ chức, tạo, sửa và từ chối phiên bản cũ đạt. Thử công bố với nhánh Production trên MySQL Local trả 503 và rollback. |
| MEMBER hoặc người ngoài tổ chức | Thành viên thường không có quyền quản lý chiến dịch | Các API quản lý ở trên | Kiểm thử chính sách từ chối MEMBER và tổ chức sai. Local HTTP từ chối người ngoài tổ chức. |

Fixture được tạo riêng trên loopback. Các tổ chức và chiến dịch QA đã được dọn. Đã thu hồi vai trò ADMIN QA, vô hiệu hóa tài khoản và xác nhận không còn phiên QA hiệu lực. TypeScript, build frontend/backend, Prisma validate và 58/58 bài test đạt trên workspace V2. Kết quả Gmail Live, R2 Live, TiDB schema và E2E Production có xác thực còn thiếu bằng chứng.

## Điều kiện phát hành

- Kiểm tra quyền thực tế của tài khoản chạy backend trên TiDB trước khi mở nghiệm thu công bố. Nếu cần bổ sung, phạm vi của thao tác này là INSERT cho cột dấu xác minh trên `campaign_verifications`, giữ danh sách cấp quyền theo phiên bản engine. [Quyền theo cột của TiDB](https://docs.pingcap.com/tidb/stable/column-privilege-management/)
- Hồ sơ đăng nhập DBA Local đã được thử bằng cấu hình lưu sẵn và MySQL từ chối. Chủ hệ thống cần khôi phục phiên DBA hợp lệ, hoặc tự áp dụng quyền đúng cột trên MySQL Local và xác minh cấu hình TiDB theo phạm vi riêng. [Quyền theo cột của MySQL](https://dev.mysql.com/doc/refman/8.0/en/grant.html#grant-column-privileges)
- Cần tài khoản ADMIN QA với MFA và tài khoản tổ chức QA qua hộp thư kiểm soát được để kiểm tra luồng có xác thực trên Production. Tài khoản nhận quyên góp và cơ chế đối soát vẫn là hạng mục chưa nghiệm thu.

## Nghiệm thu bổ sung tổ chức và chiến dịch

| Phạm vi | Kết quả | Môi trường |
| --- | --- | --- |
| Cảnh báo React key `468` | Đã tái hiện bằng hai bản ghi cùng mã trong danh sách chiến dịch trên hồ sơ tổ chức. Sau sửa, mỗi mã có một thẻ hoặc một hàng theo thứ tự API. | Edge trên máy phát triển. Kiểm tra danh sách tổ chức, danh sách chiến dịch, hồ sơ tổ chức và hai danh sách ADMIN sau MFA bằng phản hồi hồi quy có bản ghi lặp. |
| Xét duyệt tổ chức | Chủ hồ sơ gửi ba minh chứng. ADMIN xác thực MFA, đọc bộ tài liệu và phê duyệt độc lập. Người dùng thường bị từ chối ở API xét duyệt. | API thực trên MySQL cô lập, Gmail và lưu trữ minh chứng dùng bộ kiểm thử trong tiến trình. |
| Công bố và đăng ký | MANAGER tạo, sửa và công bố trực tiếp trong đúng tổ chức. Chiến dịch xuất hiện ở danh sách công khai và hồ sơ tổ chức. Người dùng đăng ký, MANAGER duyệt, người dùng hủy. Đăng ký trùng và truy cập chéo tổ chức bị từ chối. | API thực với các cấu hình nghiệp vụ Production trên MySQL cô lập. |
| Theo dõi và giám sát | MANAGER thêm cột mốc, hoàn thành chiến dịch và ghi báo cáo. ADMIN đình chỉ chiến dịch và chiến dịch rời trang công khai. Danh sách ADMIN dùng lượt đăng ký chính thức ở cấu hình Production. | API thực trên cùng MySQL cô lập. Bản ghi kiểm thử được đặt thời gian để đi qua thời điểm kết thúc. Đã kiểm tra hộp thoại đình chỉ, yêu cầu theo đúng tổ chức và phản hồi giao diện trên Edge với dữ liệu kiểm soát. |
| Chiến dịch gây quỹ | Công bố được khi chưa có tài khoản ngân hàng. Tiếp nhận tiền và đối soát Production chưa nghiệm thu. | API thực trên MySQL cô lập. |

Build frontend, build backend, Prisma validate và 59 bài kiểm thử tự động đã đạt. Form nhật ký và báo cáo dùng quyền thao tác trả về từ API. Nhật ký và báo cáo được kiểm tra trong trang quản lý tổ chức. Trang chi tiết công khai chưa hiển thị các bản ghi chính thức này.

MySQL cô lập được khởi tạo riêng để xác thực nghiệp vụ khi có đủ quyền ghi. Kết quả này không xác nhận quyền của tài khoản ứng dụng đang chạy trên TiDB. Chưa triển khai bản sửa. Cần xác nhận quyền ghi dấu công bố và chạy lại luồng có xác thực trên Production, gồm Gmail MFA và R2 thật.

## Xóa bản nháp và rút hồ sơ đang chờ duyệt

Cả bản nháp và hồ sơ đang chờ ADMIN dùng trạng thái tổ chức `PENDING`. API danh sách và chi tiết của chủ sở hữu giờ trả về thao tác khả dụng dựa trên hồ sơ xác minh và dữ liệu liên quan. Bản nháp đủ điều kiện có thể xóa trên Local. Production dùng lưu trữ bản nháp để giữ dữ liệu.

Chủ sở hữu có thể chọn **Rút hồ sơ xác minh** khi hồ sơ còn chờ. Một giao dịch thu hồi lượt xác minh, lưu trữ tổ chức và ghi nhật ký. Minh chứng vẫn gắn với lượt xác minh. Hồ sơ rời hàng đợi ADMIN và có thể tìm lại bằng bộ lọc **Đã lưu trữ**. API từ chối quyền sai, phiên bản cũ và yêu cầu lặp.

Kiểm thử trên trình duyệt với dữ liệu Local xác nhận thao tác rút và việc cập nhật danh sách hai phía. Kiểm thử MySQL cô lập với cấu hình Production xác nhận lưu trữ bản nháp và giữ minh chứng khi rút. Kiểm thử trang đã đăng nhập cũng tái hiện một nguồn cảnh báo key khác tại header. Chuông thông báo và menu tài khoản giờ dùng key riêng theo thành phần.
