# Báo cáo triển khai

| Phiên bản | GitHub | Render | Vercel | Bằng chứng |
| --- | --- | --- | --- | --- |
| `5604bb50f3a38f8cdc40b1e2fc46f392d8491ec4` | Baseline `main` đã xác minh | PRODUCTION VERIFIED | PRODUCTION VERIFIED | Health HTTP 200 trên cả hai URL và header SHA khớp. Health database qua Vercel trả `connected`. |
| `bcc4cb56e98c1a58f9b2cf08eb12fe5b771b83a2` | DEPLOYED từ `main` | PRODUCTION VERIFIED | PRODUCTION VERIFIED | SHA khớp qua Render và Vercel. TiDB `connected`. Danh mục công khai không còn trả mục thử nghiệm. [Vercel deployment](https://vercel.com/phzt/community-connect/Gne2YYkaEUoSUbEgysMxqd6seKXU) |
| `b31e7ac8e23faea8351955791af890d6ecc4cf51` | DEPLOYED từ `main` | PRODUCTION VERIFIED | PRODUCTION VERIFIED | SHA khớp ở Render và qua proxy Vercel. TiDB `connected`. Hai route hủy từ chối khách bằng HTTP 401. Kiểm thử ghi V2 với hai tài khoản pass trên Local. [Vercel deployment](https://vercel.com/phzt/community-connect/97ATU2R248SfVkihJLFZCUrjLCdu) |

Lịch sử rollout nội bộ phụ thuộc quyền dashboard. Xác minh công khai dùng SHA từ health, GitHub status và hành vi API trên phiên bản đang phục vụ.


## Kiểm tra lại sau e81b11f

Mốc bắt đầu khớp GitHub `main` và header Production. Thay đổi trong đợt bổ sung chỉ gồm test và tài liệu, không thay đổi bundle nghiệp vụ hay schema. SHA đang phục vụ được xác minh sau push.

## Bản sửa từ `86cecb4` · 11/12/2026

Render trực tiếp và health qua Vercel cùng trả SHA `86cecb4e5b68fb7a1621e6caf16a787def7abaa8` ở mốc bắt đầu. Bản sửa Maps và Nova đi qua pipeline GitHub `main` hiện có. Không có thay đổi biến môi trường, schema hay migration. Xác minh rollout bằng SHA và mã trạng thái trên [Render](https://community-connect-backend-pr57.onrender.com/api/health) và [Vercel](https://community-connect-roan.vercel.app/api/health), cùng các endpoint địa điểm và cờ availability. Log nội bộ và phiên bản schema TiDB cần quyền xem riêng.


## Bàn giao bản sửa biểu mẫu · 11/12/2026

Mốc trước `104258c83533fe1f98f6eef50ba52054077b2d02` đã được xác minh qua health Render và Vercel. API Maps trả 200 ở hai origin và trình duyệt hiển thị danh mục trống ở 390 và 1440 px. Bản sửa biểu mẫu đi qua pipeline hiện có, không cần migration. Khi rollout hoàn tất, đối chiếu SHA trên cả hai URL, cờ vật phẩm, trang đăng nhập ADMIN và HTTP 401 của route thay đổi nhóm chưa có phiên.
