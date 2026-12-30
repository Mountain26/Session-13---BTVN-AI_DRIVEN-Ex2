# Cổng kiểm trước khi đưa web lên mạng (Release gate)

Chạy toàn bộ cổng bằng **một lệnh**:

```
npm run gate
```

Lệnh chạy mọi test trong `tests/` (gồm test cũ và `tests/gate/release-gate.test.js`). Mỗi test API khởi động máy chủ thật với `DB_PATH` trỏ vào thư mục tạm (`tests/server-helper.js`), nên **không đụng `server/data.db`**.

**Quy tắc quyết định:** tất cả test pass (`# fail 0`) → **cho lên**. Chỉ cần một test trượt → **chưa cho lên**.

| Mã | Phép kiểm | Lý do | Cách chạy | Thế nào là đạt |
|---|---|---|---|---|
| G1 | Máy chủ không tắt vì dữ liệu hỏng | Một request lỗi mà làm sập tiến trình Node thì cả công ty mất web | Gửi JSON hỏng (`{`, `null`, `[]`, `123`), `roomId` sai kiểu (`true`, `[1]`, `{}`, chuỗi SQL), body hỏng cho cancel/reschedule, rồi gọi `/api/health` | Mọi phản hồi < 500 và `/api/health` vẫn trả 200 |
| G2 | Dữ liệu quá lớn bị từ chối | Body không giới hạn bị đọc hết vào RAM, dễ bị làm cạn bộ nhớ | POST body khoảng 2 MB | Trả **413**, máy chủ vẫn sống |
| G3 | Kết quả không phụ thuộc múi giờ máy chủ | Máy chủ thuê có thể chạy UTC, giờ Việt Nam phải tính đúng | Chạy `src/date.js` với `TZ` = UTC, Los_Angeles, Ho_Chi_Minh, Kiritimati tại cùng một thời điểm | Bốn kết quả giống nhau và đúng giờ Việt Nam (UTC+7) |
| G4 | Dữ liệu người dùng không mất khi hủy hoặc sửa | Hủy hoặc đổi giờ không được xóa hay làm sai thông tin khác | Tạo lịch, đổi giờ sai (phải bị từ chối, không đổi gì), đổi giờ đúng, hủy, thử đổi giờ lịch đã hủy | Chỉ trường được sửa thay đổi; hủy chỉ đổi `status`, bản ghi vẫn còn; lịch đã hủy không sửa được (409) |
