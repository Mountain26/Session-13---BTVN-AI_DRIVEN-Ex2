# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | "Cùng mình viết docs/release-gate.md cho starter-booking-app: 4 phép kiểm (sập vì dữ liệu hỏng, dữ liệu quá lớn, múi giờ, mất dữ liệu khi hủy/sửa), mỗi cái có lý do, cách chạy, tiêu chí đạt. Chạy bằng một lệnh, không đụng DB thật." | Bảng G1–G4 và lệnh `npm run gate` | Đọc lại; xác nhận `server-helper.js` dùng `DB_PATH` tạm |
| 2 | "Viết các phép kiểm thành test trong tests/gate, chạy và báo cái nào trượt." | `release-gate.test.js`; báo G1, G2, G4 trượt | Xem log: G4 trượt do `fetch failed`, tức máy chủ đã chết từ G1 |
| 3 | "Sửa G1, chỉ một commit, chạy lại cổng." | Kiểm kiểu `roomId` trong `roomExists` | `npm run gate`: 30/31, G4 hết trượt |
| 4 | "Sửa G2 bằng giới hạn body và trả 413, một commit." | Hàm `readBody` giới hạn 100KB | `npm run gate`: 31/31 |
| 5 | "Trên nhánh nháp, cố tình làm G3 hỏng để chứng minh cổng bắt được." | Đổi sang dùng múi giờ máy chủ | Cổng báo G3 trượt, 30/31 |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Agent báo "G4 trượt, hủy/sửa làm mất dữ liệu", nhưng thật ra G4 trượt vì máy chủ đã sập ở G1. Ngoài ra, lần chạy đầu `node --test tests/` không tìm thấy test trên Windows.
- Phát hiện bằng cách nào: Đọc log, thấy lỗi là `fetch failed` chứ không phải sai giá trị; `# tests 1` cho thấy không có test nào được chạy.
- Đã xử lý và kiểm lại ra sao: Sửa G1 trước rồi chạy lại thì G4 đạt, nên không tạo commit sửa G4 giả. Đổi script thành `node --test "tests/**/*.test.js"`.
