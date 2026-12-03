# BÁO CÁO V22.8.2 — Lệnh `?xembu` (ai được bù bao nhiêu)

## Thêm
- `?xembu` (prefix `?` hoặc `!`, không tăng số slash): người chơi xem **lịch sử bù của chính mình** — số lần đột phá đã bù, tổng ❤️/⚔️/🛡️/⚡ được bù, 8 lần gần nhất (thời gian giờ VN, cảnh giới từ → đến, mức bù từng lần).
- Admin: `?xembu <ID>` xem một người; `?xembu all [trang]` bảng toàn server, 10 người/trang, **xếp theo tổng chỉ số được bù (nhiều nhất trước)**, kèm tổng toàn server.
- `?chandoandotpha` (V22.8.1+) nay gắn nhãn từng lần trong 5 lần đột phá gần nhất: `✔ đã bù (HP +… · ATK +…)` hoặc `⚠️ +0 chưa bù`, để biết lần +0 nào đã được xử lý.
- Dữ liệu lấy từ bảng `bt227_comp` (mỗi lần bù được ghi khi bù thật; lần xem trước `xem` không ghi).

## Kiểm thử
`scripts/test_budotpha228.js` mục 22 (12 kiểm tra): quyền (người thường không xem người khác/all), tổng & số chữ số với chỉ số cực lớn, bảng xếp đúng thứ tự, trang vượt quá, nhãn "đã bù" trong chẩn đoán. Tổng 69 kiểm tra đạt (chạy với bản thay thế discord.js rỗng — không kiểm tra giao diện thật).

## Giới hạn
Chưa chạy trên Discord thật. Chỉ liệt kê các lần bù từ V22.7.5 trở đi (khi bảng `bt227_comp` ra đời). Lực Chiến trước/sau của từng lần bù không được lưu nên bảng chỉ hiện 4 chỉ số gốc.
