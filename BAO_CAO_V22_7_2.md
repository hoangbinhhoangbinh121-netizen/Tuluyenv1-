# BÁO CÁO V22.7.2 — TỰ ĐỘNG BÙ CHỈ SỐ THEO CHUẨN CẢNH GIỚI

## Yêu cầu
"Tự động bù nhận diện": không bắt admin chạy `?capchiso` từng người — bot tự nhận diện ai thiếu chỉ số so với cảnh giới và bù.

## Cách hoạt động (`src/game/autocap227.js`, gọi trong `src/bot.js` lúc khởi động)
1. Tính **chữ ký** bảng chuẩn (cùng bảng chuẩn của `?capchiso`, gồm thưởng Chứng Đạo từ V22.7.1).
2. Nếu chữ ký khác lần đã bù trước (lần đầu hoặc sau khi chỉnh hệ số trong `growth227.js`) → quét MỌI người chơi.
3. Ai có chỉ số gốc (HP/ATK/DEF/SPD) thấp hơn chuẩn của (cảnh giới, tầng) hiện tại → nâng đúng bằng chuẩn. **Chỉ nâng, không hạ**; từng chỉ số xét riêng; thưởng Độ Kiếp cộng thẳng chỉ bù phần thiếu. Sinh mệnh hồi đầy.
4. **Sao lưu VACUUM INTO trước khi ghi** (`db_backups/tutien_PRE_V22_7_2_*.db`). Không sao lưu được → không ghi gì, không đánh dấu, lần khởi động sau thử lại.
5. Mỗi người được bù ghi 1 dòng `admin_log17` (admin `AUTO`, action `capchiso`). Khởi động lần sau (cùng chữ ký) → bỏ qua, không quét.

## Điều khiển
- Tắt ngay từ lần khởi động đầu: biến môi trường `AUTO_CAPCHISO=off`.
- Tắt/bật lúc đang chạy: `?capchiso auto tat|bat` (xem trạng thái: `?capchiso auto`).
- Quét tay toàn server: `?capchiso all` (thêm `xem` để chỉ đếm, không ghi). `?capchiso <ID…>` vẫn như cũ.

## Test
`scripts/test_breakthrough227.js` +23 kiểm tra (mục 16): nhận diện đúng người thiếu / bỏ qua người đủ, Tiên Tổ + người đã chứng đạo lên đúng chuẩn, không hạ ai, từng chỉ số xét riêng, sao lưu, nhật ký, đánh dấu chữ ký, chạy lại không cộng trùng, công tắc (cài đặt + biến môi trường), chữ ký đổi → bù lại, lệnh `all`/`auto`. Tổng 1561 PASS.

## Lưu ý cân bằng (chưa đo trên người chơi thật)
- Người chơi cũ có chỉ số kiểu cũ sẽ được nâng MẠNH ngay lần khởi động đầu (mô phỏng: chuẩn Phàm Đạo ≈ 3,5× chỉ số cũ; các cảnh giới cao chưa đo mức chênh với từng người cụ thể). Boss Thế Giới (HP cố định) và PvP có thể bị lệch.
- Chuẩn dùng thể chất thường, không công pháp/trang bị; người có thể chất tốt vẫn giữ lợi thế thật nhờ hệ số thể chất.
- Chỉ test bằng discord.js giả + SQLite thật; chưa chạy trên Discord thật.
