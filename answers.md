# Answers – Session 13 Ex15 (CNTT2): Cổng kiểm trước khi đưa web lên mạng

Dự án: bản sao `starter-booking-app`. Tài liệu cổng: [docs/release-gate.md](docs/release-gate.md). Chạy bằng một lệnh: `npm run gate` (dùng DB tạm, không đụng `server/data.db`).

## 1. Kết quả chạy cổng lần đầu

| Phép kiểm | Lần đầu | Nguyên nhân | Commit sửa | Sau sửa |
|---|---|---|---|---|
| G1 Máy chủ không tắt vì dữ liệu hỏng | **Trượt**: `roomId: true` làm tiến trình chết, các request sau báo `fetch failed` | `Number(true) = 1` nên qua kiểm phòng, rồi `node:sqlite` ném TypeError khi bind giá trị boolean; lỗi trong handler async không được bắt nên Node thoát | `fix(G1): reject non-scalar roomId instead of crashing server` | Đạt |
| G2 Dữ liệu quá lớn bị từ chối | **Trượt**: body 2 MB vẫn được đọc hết, trả 201 | Đọc body không có giới hạn | `fix(G2): reject request bodies over 100KB with 413` | Đạt (413) |
| G3 Không phụ thuộc múi giờ máy chủ | Đạt | `getCurrentLocalDateTime` cộng cố định UTC+7, `addDaysISO` dùng UTC | – | Đạt |
| G4 Không mất dữ liệu khi hủy/sửa | Trượt lần đầu, nhưng chỉ vì máy chủ đã chết từ G1 | Không phải lỗi riêng; chạy lại sau khi sửa G1 thì đạt | (sửa kèm G1) | Đạt |

Số test: lần đầu 31 test, 28 pass, 3 fail (`evidence/01-gate-first-run.txt`) → sau sửa G1: 30/31 (`02`) → sau sửa G2: 31/31 (`03`).

## 2. Chứng minh cổng bắt được lỗi

Nhánh nháp `draft/break-gate` (đã đẩy lên GitHub, không merge): đổi `getCurrentLocalDateTime` sang dùng múi giờ máy chủ (`getTimezoneOffset`). Chạy `npm run gate` thì **G3 trượt**, 30/31 (`evidence/04-gate-on-draft-break-branch.txt`) → kết luận "chưa cho lên".

## 3. Rủi ro còn lại và quyết định

| Rủi ro | Mức | Quyết định |
|---|---|---|
| Không có đăng nhập: ai cũng hủy/đổi được lịch của người khác, `?owner=` gõ tên nào cũng xem được | Cao | Chấp nhận cho bản nội bộ chạy trong mạng LAN công ty; bắt buộc thêm đăng nhập (SSO công ty) trước khi mở ra Internet |
| Cho đặt lịch ở ngày đã qua | Thấp | Chấp nhận, ghi lại; test cũ đang dựa vào hành vi này |
| SQLite một file, chưa có sao lưu | Trung bình | Cho lên kèm điều kiện: cron sao lưu `data.db` mỗi ngày |
| Không giới hạn tần suất request (rate limit) | Trung bình | Chấp nhận trong LAN; thêm reverse proxy có rate limit nếu mở rộng |
| Lỗi chưa lường trước ở chỗ khác vẫn có thể làm sập tiến trình | Trung bình | Chạy bằng trình quản lý tiến trình tự khởi động lại (pm2/systemd) |

**Quyết định cuối:** cổng 4/4 đạt (31/31 test) → **cho lên bản nội bộ** với các điều kiện ở bảng trên, **chưa cho lên Internet công khai** khi chưa có đăng nhập.
