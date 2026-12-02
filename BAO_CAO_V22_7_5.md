# BÁO CÁO V22.7.5 — Sửa "Đột phá toàn +0" & lệnh bù `?budotpha`

## Nguyên nhân
Hạn mức an toàn chỉ số gốc `STAT_CAP = 1e13`. Người chơi có chỉ số gốc ≥ 1e13 (tài khoản lên cao theo công thức cấp số nhân cũ, hoặc do Admin chỉnh) có "chỗ trống" = 0 nên mọi lần đột phá tiểu/đại cảnh giới đều cộng 0 vào HP/ATK/DEF/SPD → Lực Chiến không đổi. Đã tái hiện bằng `BT.plan` với chỉ số gốc 1e13 / 3e13 / 2e15 → toàn 0.

## Thay đổi
- `src/data/growth227.js`: `STAT_CAP` 1e13 → **2e14** (gấp 20 lần). Giá trị này chọn để Lực Chiến cực đại (trần + mọi hệ số lớn nhất ≈ 8,2e15) vẫn nằm trong số nguyên an toàn của JS (< 9,007e15); thử 9e14 thì test an toàn số nguyên (mục 10) báo vượt nên không dùng.
- `src/game/breakthrough227.js`: khi chỉ số chạm trần, thông báo thành công có dòng cảnh báo "chạm trần an toàn" thay vì im lặng +0.
- `src/db/schema_v227.js`: bảng `bt227_comp` (ghi lần đột phá đã bù, chống bù trùng).
- `src/game/budotpha227.js` (mới): nhận diện lần đột phá trong `bt227_log` có chỉ số gain = 0, mô phỏng lại theo công thức hiện hành, chỉ bù phần đã bị 0, ghi nhật ký Admin.
- `src/game/autocap227.js` + `src/bot.js`: khi khởi động tự quét & bù (có sao lưu trước, chạy lại không bù trùng).
- `src/commands/basic.js`: lệnh `?budotpha [xem]` (tự bù cho mình), Admin: `?budotpha <ID…> [xem]` / `?budotpha all [xem]`. Lệnh `prefixOnly` nên không tăng số slash (vẫn 100).
- `src/data/guide.json`: thêm mục hướng dẫn `budotpha`.

## Kiểm thử
- `test_breakthrough227.js` mục 18 mới: trần mới, tiểu/đại cảnh giới với chỉ số gốc 3e13 đều tăng, cảnh báo chạm trần, nhận diện/bù/xem trước/không bù trùng, quét khởi động có sao lưu, lệnh (người thường không bù hộ, không dùng `all`; Admin theo ID). Kết quả: 1598 kiểm tra đạt.
- Hồi quy toàn bộ: xem phần cuối tệp / tin nhắn bàn giao.

## Giới hạn cần biết (trung thực)
- Chưa chạy trên Discord thật — chỉ mock discord.js + SQLite thật.
- Người có chỉ số gốc ≥ 2e14 vẫn không tăng thêm (nay có dòng cảnh báo rõ ràng). Muốn nâng nữa phải đổi cách lưu số (vượt số nguyên an toàn).
- `?budotpha` chỉ bù các lần đột phá có trong `bt227_log` (từ V22.7.0). Đột phá trước đó dùng công thức cũ nên không bù được; dùng `?capchiso` để kéo chỉ số về chuẩn cảnh giới.
- Chưa đo cân bằng trên người chơi thật.
