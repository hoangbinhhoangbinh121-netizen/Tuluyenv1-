# BÁO CÁO V22.7.1 — vá chuẩn `?capchiso` cho người đã Chứng Đạo / Tiên Đế → Tiên Tổ

## Vấn đề (lỗi của V22.7.0)
Bảng chuẩn chỉ số của `?capchiso` đi qua cửa ải **Chuẩn Tiên Đế Viên Mãn → Tiên Đế Sơ Kỳ** bằng công thức đại cảnh giới thường.
Thực tế ải này BẮT BUỘC đi qua Chứng Đạo (thưởng riêng: nền ×6 + 105% Lực Chiến). Hệ quả: người ở Tiên Đế, Chuẩn Tiên Tổ, Tiên Tổ trở lên
được bù THẤP hơn người cùng cảnh giới vừa chứng đạo sau V22.7 (thiếu cỡ ~3× phần tăng của riêng bước này; tại bước ải: +1,17e10 ATK so với +3,86e9).

## Sửa
- `src/game/breakthrough227.js` → `buildReference()`: bước 18/3 → 19/0 dùng `plan(..., 'chungdao')`. Mọi chuẩn từ Tiên Đế (19) trở lên tăng theo.
- `scripts/test_breakthrough227.js`: +3 kiểm tra (chuẩn 19/0 = chuẩn 18/3 + đúng thưởng Chứng Đạo; không dùng thưởng thường). Tổng 1538 PASS.
- Không đổi DB, không đổi công thức đột phá thật, không đổi lệnh.

## Với người chơi đã chứng đạo / đã lên Tiên Tổ
- Không bị đổi chỉ số hồi tố. Chạy `?capchiso <ID>` để bù theo chuẩn mới (chỉ nâng, không hạ; thêm `xem` để xem trước).
- Ai đã chạy `?capchiso` ở V22.7.0 và đang ≥ Tiên Đế: chạy lại — lệnh chỉ cộng phần còn thiếu so với chuẩn mới.
- Chuẩn mới (nhân vật Phàm Thể, không công pháp/trang bị): Tiên Đế Sơ Kỳ ATK ≈ 2,17e10; Chuẩn Tiên Tổ Sơ Kỳ ≈ 3,47e10; Tiên Tổ Sơ Kỳ ≈ 5,71e10; Tiên Tổ Viên Mãn ≈ 6,68e10.

## Chưa kiểm chứng
Chỉ test bằng discord.js giả + SQLite thật; chưa chạy trên Discord thật. Cân bằng chỉ mới mô phỏng.
