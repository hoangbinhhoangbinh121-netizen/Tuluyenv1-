# BÁO CÁO V22.8.1 — Sửa đột phá +0 cho tài khoản chỉ số cực lớn + quét lịch sử khi khởi động

## Nguyên nhân (đã xác nhận bằng ảnh người dùng gửi)
Ảnh `!dotpha` ở bot **v22.8.0**: HP ≈ 6,7e17, ATK ≈ 6,8e17, Lực Chiến ≈ 1,7e19; mọi dòng "+0". Chỉ số gốc đã **vượt trần 1e17** của V22.7.9 nên `capRoom = 0` → mọi lần tăng bằng 0. Tái hiện bằng `BT.plan` với chỉ số gốc 1e17 / 1,5e17 / 6,7e17 → toàn 0.
Ngoài ra dòng cảnh báo "chạm trần" **không hiện** (lỗi của V22.7.5): cờ `capped` chỉ bật khi `total > room`, nhưng khi `room = 0` thì `total` cũng bị ép về 0 trước đó nên không bao giờ bật.

## Thay đổi
- `src/data/growth227.js`: `STAT_CAP` 1e17 → **1e24**, nay chỉ là hạn mức chống tràn số cho tài khoản bất thường, không phải trần cân bằng. Đã thử đọc/ghi lại 6,7e17 / 2e19 / 1e21 / 1e24 qua SQLite (lưu dạng REAL khi vượt int64): Lực Chiến và Stat Snapshot vẫn khớp.
- `src/game/breakthrough227.js`: cờ `capped` bật khi `total >= room` (gồm cả room = 0) → cảnh báo hiện đúng.
- `src/game/autocap227.js` + `src/bot.js`: quét lịch sử đột phá khi khởi động và in 1 dòng, ví dụ `🛠️ Quét lịch sử đột phá: N người / M lần có nhật ký, Z lần +0 → cần bù X người, đã bù Y.` (in cả khi X = 0 để biết đã quét).
- Giữ nguyên: tự bù mỗi 10 phút, bù ngay sau đột phá +0, công tắc `?budotpha auto`, lệnh `?budotpha`, `?chandoandotpha`.
- Tách test: mục 18–21 (bù đột phá) chuyển từ `test_breakthrough227.js` sang `test_budotpha228.js`; cập nhật số liệu theo trần mới.

## Kết quả mô phỏng (tài khoản 6,7e17, 3 lần đột phá +0 trong nhật ký)
Khởi động → bù 1 người: HP 6,70e17 → ≈1,03e18; Lực Chiến 4,69e18 → 7,20e18; chạy lại → 0 người cần bù (không bù trùng).

## Kiểm thử (đọc kỹ giới hạn)
Sandbox lần này **mất mock discord.js cũ và không tải được discord.js thật** (không ra npm registry), nên mình dùng một stub rỗng chỉ để nạp mã:
- `test_budotpha228.js`: 57 kiểm tra đạt (trần mới, cờ capped, bù, quét định kỳ/khởi động, công tắc, lệnh `?budotpha`/`?chandoandotpha`).
- `test_breakthrough227.js` mục 1–4, 6–10 (logic công thức, số học, Chứng Đạo): đạt; các mục đụng giao diện/Discord (5, 6 một phần, 8 một phần, 17) không kiểm chứng được với stub.
- So sánh toàn bộ 60 file test giữa bản 22.8.0 và 22.8.1 trên cùng stub: xem tin nhắn bàn giao.

## Giới hạn (trung thực)
- Chưa chạy trên Discord thật. Trên ~9e15 số JS không chính xác từng đơn vị; tài khoản 1e17+ hiển thị/tính có thể lệch ở chữ số cuối.
- Tài khoản này gần như chắc chắn do Admin chỉnh tay hoặc công thức cũ cực lớn; chỉ số +54% sau bù là theo công thức hiện hành (tiểu ~5%/lần, đại ~38%), có thể quá mạnh so với người khác — chưa đo cân bằng PvP/Boss.
- Chỉ bù được các lần đột phá đã ghi `bt227_log` (V22.7.0+); trước đó không có dữ liệu.
