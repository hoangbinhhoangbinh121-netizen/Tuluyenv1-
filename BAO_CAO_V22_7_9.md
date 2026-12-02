# BÁO CÁO V22.7.9 — Nâng trần chỉ số gốc để người chỉ số rất lớn không còn +0

## Vấn đề
Sau V22.7.5–V22.7.8 người dùng vẫn báo bảng Thuộc tính (Sinh mệnh/Công kích/Phòng ngự/Thân pháp/Lực chiến) không đổi sau đột phá. Chưa có kết quả `?chandoandotpha` từ host nên chưa khẳng định chắc, nhưng giả thuyết hợp lý nhất: tài khoản có chỉ số gốc **≥ 2e14** (công thức cấp số nhân cũ hoặc Admin chỉnh tay) vẫn bị trần chặn → đột phá cộng 0.

## Thay đổi
- `STAT_CAP` 2e14 → **1e17** (`src/data/growth227.js`). Lực Chiến cực đại (trần + mọi hệ số lớn nhất ≈ 4,1e18) vẫn nhỏ hơn giới hạn số nguyên 64-bit của SQLite (9,22e18). Lớp DB đã đọc được số > 2^53 về dạng Number (`src/db/index.js`).
- Người chỉ số gốc 3e16 nay đột phá vẫn tăng HP/ATK/DEF/SPD và Lực Chiến; `?budotpha` bù được cho họ.
- Test: Lực Chiến tối đa kiểm tra < 9,22e18 (thay vì số nguyên an toàn của JS); thêm test người 3e16; test "sát trần" dùng độ lệch 1e4 (ở 1e17 khoảng cách giữa hai số double là 16).

## Đánh đổi (cần biết)
Trên ~9e15 số JS không còn chính xác từng đơn vị (sai số tương đối ~1e-16). Với chỉ số game, hiển thị/tính toán vẫn dùng được; có thể lệch vài đơn vị ở chữ số cuối. Người chơi bình thường không bao giờ chạm mức này.

## Kiểm thử
`test_breakthrough227.js` 1627 kiểm tra đạt. Hồi quy: xem tin nhắn bàn giao.

## Giới hạn
- Chưa chạy trên Discord thật; chưa xác nhận nguyên nhân thật trên host của người dùng. Nếu sau bản này vẫn không đổi: gõ `?chandoandotpha` (V22.7.8) và gửi kết quả.
- Người có chỉ số gốc ≥ 1e17 vẫn không tăng (có dòng cảnh báo).
- Chưa đo cân bằng Boss/PvP với chỉ số lớn.
