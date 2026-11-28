# BÁO CÁO V22.5.0 — Nâng cấp toàn diện Linh Căn – Thể Chất

## Kết quả
- **20 Thể Chất Biến Dị mới** (dùng chung ô `the_chat_bien_di` với 8 biến dị cổ; mỗi người 1 biến dị): có id, tên, mô tả, vai trò, độ hiếm (Hiếm 8 / Cực Phẩm 4 / Thần Thoại 1,5 / Tối Thượng 0,5; cổ điển 10), trọng số, điều kiện (phẩm Thể Chất, cảnh giới, hành Linh Căn, phẩm Linh Căn, thức tỉnh), hiệu ứng riêng (có đánh đổi). Nhận bằng `/thechat tienhoa` (Viên Mãn); `muc_tieu` để định hướng (×6 trọng số); người có biến dị cổ có thể **chuyển hóa** (chi phí ×2, thất bại giữ biến dị cũ).
- **20 Đạo Căn** (nhánh tiến hóa thêm của Linh Căn, KHÔNG phải hành mới; 15 hành giữ nguyên): cột mới `dao_can` (tối đa 4, có cặp xung đột: Phần Thiên⟂Cửu U Hàn Minh, Tịch Diệt⟂Vạn Sinh, Vô Tận Thâm Uyên⟂Chí Cao). Điều kiện theo hành/phẩm/độ tinh khiết/thức tỉnh/cảnh giới/Đạo Căn tiên quyết. Khai mở bằng `/linhcan daocan muc_tieu:…` (hạng A/B/C: chi phí + tỉ lệ + vận may; thất bại mất Linh Thạch + nửa Thiên Bảo, giữ Truyền Thừa).
- **10 Cộng Hưởng mới** (tổng 16): chỉ kích hoạt khi ĐỦ mọi thành phần; hiệu ứng riêng; **không lưu hiệu ứng** (tính lại từ trạng thái ⇒ không thể cộng dồn khi tải hồ sơ); bảng `talent225_seen` chỉ nhớ "đã thông báo" ⇒ thông báo mở khóa đúng 1 lần.
- **Nerf Vô Cực Đạo Thể**: hệ số ×1.5→×1.35 (`constants.json`), `TALENT_CAP` 9.0→8.1 (`balance.js`), thiên phú atk/def/hp 2.5%→1.5%, tu 3%→2%, crit 1%→0.5%, failKeep 1% giữ; cộng hưởng Vô Cực Hỗn Nguyên atk/def/hp 2%→1%, tu 4%→2%. Đã truy vết: `physiqueStatMult`, `talentBase`, bundle, UI, guide, test quét mã nguồn không còn số cũ.

## Đồng bộ (một cổng)
Mọi hệ thống đã đọc `talent.bundle` (tu luyện/Bế Quan, đột phá, Đấu Pháp, Bí Cảnh, Boss, Lôi Kiếp, chỉ số `stat21`, hấp thu, drop) nên hiệu ứng mới đi qua đúng 1 điểm, bị CAPS chặn, và test kiểm raw = Σ nguồn (mỗi hiệu ứng đúng 1 lần). Không thêm khoá hiệu ứng mới.

## Files
Mới: `src/data/talent225.js`, `src/db/schema_v225.js`, `scripts/test_talent225.js`.
Sửa: `src/game/talent.js`, `talentOps.js`, `adminTalent.js`, `balance.js`, `src/db/index.js`, `src/data/constants.json`, `src/data/guide.json`, `src/bot.js`, `src/commands/talent.js`, `adminTuChat.js`, `guideTalent.js`, `src/ui/templates/talent.js`, `package.json`, `README.md`, `KNOWN_ISSUES.md`.

## DB migration
Chỉ THÊM: cột `cultivators.dao_can TEXT DEFAULT ''`, `dao_can_pity INTEGER DEFAULT 0`, bảng `talent225_seen`. Trước lần thêm cột đầu tiên tự `VACUUM INTO db_backups/tutien_PRE_V22_5_0_*.db`. Dữ liệu cũ (Biến Dị, Tiến hóa, thức tỉnh, Linh Thạch…) không đổi — test đối chiếu từng cột. Cộng hưởng đang hoạt động của người cũ được "ghi nhớ" 1 lần lúc khởi động để không spam thông báo.

## Giao diện / Admin
`/thechat` & `/linhcan`: hồ sơ hiện Biến Dị (độ hiếm/vai trò), Đạo Căn đang có + hiệu ứng, cộng hưởng đang bật (+hiệu ứng) và chưa bật (+điều kiện thiếu); thêm hành động `danhmuc`, `chitiet`, `daocan` (không thêm lệnh mới; slash vẫn 99). `/huongdantuchat` thêm 3 trang. Admin: `/tangthechat … bien_di`, `/tanglinhcan … dao_can`; thu hồi/roll lại khôi phục/xoá đúng.

## Test
`test_talent225`: **2971 kiểm tra PASS** (nhân vật mới; dữ liệu Linh Căn/Thể Chất cũ; Tẩy Tủy lặp 12 lần; thức tỉnh; mở khóa đủ 20 Thể Chất + 20 Đạo Căn kèm đối chiếu hiệu ứng/chi phí; thành công/thất bại; 10 cộng hưởng + thiếu từng thành phần; tính lặp/tải lại; admin; CAPS + fuzz 400 trạng thái; chỉ số/Đấu Pháp/Bí Cảnh/Lôi Kiếp thật/đột phá/tu luyện; migration + sao lưu + khôi phục; UI/lệnh/hướng dẫn). Hồi quy toàn bộ: xem cuối báo cáo.

## Còn tồn tại / lưu ý
- Chưa thử trên Discord thật (mock discord.js + SQLite thật).
- Cân bằng chưa mô phỏng PvP/Boss như Chứng Đạo (xem KNOWN_ISSUES).
- Tên "Hư Không Linh Căn" (Đạo Căn) trùng tên Tiến hóa thường hành Không Gian — giữ đúng tên spec, lưu bằng id nên không xung đột.

## Hồi quy toàn bộ
58 file test: 56 PASS; 2 FAIL có sẵn từ trước (không liên quan): `test_emoji19`, `test_realms_v18`.
