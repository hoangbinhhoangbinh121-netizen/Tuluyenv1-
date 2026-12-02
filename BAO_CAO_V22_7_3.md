# BÁO CÁO V22.7.3 — sửa `?capchiso` (và mọi lệnh chỉ-gõ-bằng-tiền-tố) im lặng khi host đặt COMMAND_PREFIX khác

## Triệu chứng
Gõ `?capchiso …` bot không trả lời gì.

## Nguyên nhân (đã tái hiện bằng test)
Bot chỉ nhận tiền tố trong biến môi trường `COMMAND_PREFIX` (mặc định `?,!`). Host của bạn đặt `COMMAND_PREFIX=!` (đã thấy ở các lần gửi danh sách biến trước), nên `?capchiso` không khớp tiền tố nào → bot bỏ qua hoàn toàn, không báo lỗi.
Báo cáo/hướng dẫn của mình ghi `?lenh` cho các lệnh mới (capchiso, thongkedotpha, các lệnh gifcode…) nên người dùng host đặt `!` bị hụt.

## Sửa (`src/commands/framework.js` → `handlePrefix`)
Lệnh có cờ `prefixOnly` (25 lệnh không có slash) luôn nhận CẢ `?` lẫn `!`, bất kể COMMAND_PREFIX.
Lệnh thường vẫn đúng theo COMMAND_PREFIX của host (không mở rộng). Tiền tố lạ (`.`…) vẫn không nhận (trừ `.od` như cũ).

## Test
`test_breakthrough227` mục 17 (+10 kiểm tra, tổng 1571 PASS): `?capchiso` với COMMAND_PREFIX=`!` chạy; `!capchiso` với `?` chạy; người không phải admin bị từ chối rõ ràng, không ghi gì; lệnh thường không bị mở rộng; lệnh không tồn tại/tiền tố lạ bị bỏ qua.

## Nếu vẫn không thấy bot trả lời sau khi cập nhật
1. ID của bạn phải nằm trong `ADMIN_CODE_APPROVER_IDS` (nếu không, bot SẼ trả lỗi E006 "chỉ dành riêng cho admin được chỉ định" — nếu thấy lỗi này thì đúng là thiếu ID).
2. Bật **Message Content Intent** trong Discord Developer Portal → Bot.
3. Bot cần quyền Xem kênh + Gửi tin nhắn trong kênh đó; gõ sát tiền tố (`?capchiso 123…`, không có dấu cách sau `?`).
4. Bot đang bảo trì (`/baotri`) sẽ chặn mọi lệnh.
Chưa thử trên Discord thật.
