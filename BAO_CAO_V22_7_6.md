# BÁO CÁO V22.7.6 — Tự động quét & tự động bù đột phá +0

## Thêm mới (3 lớp tự động)
1. **Khi khởi động**: quét mọi người có lần đột phá bị +0 trong `bt227_log` và bù (có từ V22.7.5, nay tôn trọng công tắc).
2. **Định kỳ mỗi 10 phút** (`autocap227.tick`, hẹn giờ trong `src/bot.js`): ai còn bị +0 thì được bù. Sao lưu `VACUUM INTO` tối đa 1 lần/6 giờ (cờ `v2276_budotpha_last_backup`); không sao lưu được → hoãn, không ghi.
3. **Ngay sau mỗi lần đột phá** có HP/ATK/DEF/SPD = +0 (`dotpha.js` → `compensateNow`): bù tức thì và thêm dòng "🛠️ Tự bù chỉ số" vào kết quả. Chứng Đạo Thành Đế dùng lớp 1–2.

Không bù trùng (bảng `bt227_comp`), chỉ NÂNG chỉ số, mỗi lần bù ghi nhật ký admin (admin_id `AUTO`).

## Công tắc
- `?budotpha auto` xem trạng thái · `?budotpha auto bat|tat` (Admin) · hoặc env `AUTO_BUDOTPHA=off`.
- Lệnh tay vẫn dùng: `?budotpha [xem]`, Admin `?budotpha <ID…>` / `all [xem]`.

## Kiểm thử
`test_breakthrough227.js` mục 19 mới: công tắc (setting + env), tick bù đủ + sao lưu lần đầu, không bù trùng, trong 6 giờ không sao lưu lại, bù ngay, đột phá +0 gọi bù-ngay và báo trong kết quả, đột phá bình thường không thêm dòng, lệnh `auto` (người thường bị từ chối). Tổng 1615 kiểm tra đạt.

## Giới hạn
- Chưa chạy trên Discord thật. Lớp 3 chỉ nối vào đột phá thường (`dotpha.js`), không nối vào Chứng Đạo.
- Người có chỉ số gốc ≥ 2e14 (trần) vẫn không tăng được; không tính là lỗi để bù.
- Chỉ bù các lần đột phá đã ghi trong `bt227_log` (V22.7.0+). Đột phá cũ hơn: dùng `?capchiso`.
- Có thể làm một số người cũ mạnh lên đột ngột; chưa đo cân bằng Boss/PvP.
