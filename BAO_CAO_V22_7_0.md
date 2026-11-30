# BÁO CÁO V22.7.0 — Đột phá cảnh giới · Đại cảnh giới & Chỉ số · Chứng Đạo · Công pháp Tiên Giới

Nối tiếp V22.6.1. Kiểm thử bằng SQLite thật + discord.js GIẢ (mock) — **CHƯA thử trên Discord thật**.

## 1. Vấn đề tìm được ở code cũ (đọc trước khi sửa)
- `BAL.stageGain()` là công thức **tuyến tính phẳng**: Siêu Thoát chỉ +75 HP/tầng; ở Linh/Tiên Giới còn bị nhân **0,4** → Độ Kiếp cộng ÍT HƠN Hóa Thần.
- Đại cảnh giới cũ: +15% Lực Chiến chia đều 4 chỉ số, **cùng một mức cho cả 29 cảnh giới**; Chứng Đạo cộng `stageGain` rồi cộng thêm 15% Lực Chiến (hai nguồn riêng).
- Công pháp Tiên Giới (1021–1030): sàn chỉ số 0,66–0,98 (có quyển ≤ Tầng 201 = 0,80), tu vi 0,6–1,7 (< 2,0 của Tầng 201), buff/debuff Đấu Pháp 0,36/0,26 (< 0,55/0,42 của công pháp cũ) → **đúng như bạn nói: yếu hơn cả công pháp cũ**.

## 2. Đã làm
| Hạng mục | Nội dung |
|---|---|
| Nguồn tính duy nhất | `src/game/breakthrough227.js` — `plan()`; `dotpha.js` và `chungdao19.js` chỉ gọi `plan()` rồi ghi kết quả. `BAL.stageGain()` giữ chữ ký, ủy quyền sang đây. |
| Bảng 10 nhóm | `src/data/growth227.js`: mỗi nhóm có `tieuPct` (% chỉ số gốc/tầng), `majorPct0/Step` (thưởng Lực Chiến đại cảnh giới, tăng dần từng bậc), sàn tuyệt đối riêng. |
| Tiểu cảnh giới | `max(sàn, tieuPct × chỉ số hiện có) × thể chất × hệ số thế giới (1,0 / 1,1 / 1,2…)`. Phàm Đạo 1,5%/tầng → Siêu Thoát 7%/tầng. |
| Đại cảnh giới | = tiểu (đúng 1 lần) + nền tảng đại cảnh giới mới (×2 tầng) + thưởng % Lực Chiến (Phàm 15% → Siêu Thoát 45%). Qua Cửu Lôi Kiếp, hồi đầy HP theo chỉ số mới. |
| Chứng Đạo | tiểu (1 lần) + nền tảng ×6 + **+105% Lực Chiến** (thường là 30–32% ở Tiên Đế) — **thay** thưởng đại cảnh giới thường, không cộng chồng. |
| Số liệu thật | `report()` so `stat21.snapshot()` trước/sau → HP/ATK/DEF/SPD/Lực Chiến + (trước → sau). Lực Chiến tăng tính với tu vi cố định. |
| Giao diện | Mẫu "🌌 ĐỘT PHÁ CẢNH GIỚI THÀNH CÔNG!" đúng spec §7; đại cảnh giới có embed riêng + ảnh banner theo nhóm (`assets/breakthrough/`); cột mốc Tiên Vương/Tôn/Đế/Tổ/Đạo Tổ/Siêu Thoát có thông báo toàn server riêng (màu + ảnh + số thật). |
| Thống kê | Bảng mới `bt227_log / bt227_stats / bt227_ach` (chỉ thêm, có sao lưu `tutien_PRE_V22_7_0_*.db`); 25 thành tựu (không kèm tài nguyên); cảnh giới cao nhất từng đạt không tụt. Xem bằng `?thongkedotpha` + tab "Cảnh giới" trong hồ sơ (có dự kiến đột phá kế tiếp). |
| Admin | `?capchiso <ID> [ID…] [xem]` — bù chỉ số GỐC cho đủ chuẩn (cảnh giới + tầng hiện tại), **chỉ nâng, không hạ**, ghi nhật ký admin. Chuẩn = chính công thức đột phá chạy từ Phàm Nhân (thể chất thường, không công pháp/trang bị). |
| Công pháp | Tiên Giới: chỉ số sàn **1,00–1,36** (≥ 1,25× Tầng 201), tu vi sàn **2,2–3,1** (> 2,0), buff/debuff **0,58–0,67 / 0,45–0,54** (> trần cũ 0,55/0,42), `GROUP_SCALE` 1,9→2,5. Đế Cảnh nâng sàn 0,9→1,4 và buff/debuff để vẫn **cao hơn** Tiên Giới. Độc Quyền / Nhân / Linh Giới **không đổi**. |

## 3. Số liệu mô phỏng (Phàm Nhân → Siêu Thoát, thể chất thường, không công pháp)
Độ Kiếp: HP gốc 22.521 (cũ ≈ 6.300) · Chân Tiên: ≈1,3e8 mỗi chỉ số (như cũ) · Tiên Đế: ≈1,4e10 · Siêu Thoát: ≈2,0e12; đại cảnh giới nâng Lực Chiến ×1,18 (Chân Tiên) → ×1,52 (Siêu Thoát). Thể chất tốt nhất ≈7,6e12 — dưới trần an toàn 1e13; Lực Chiến tối đa (trần + mọi hệ số lớn nhất) kiểm tra < 9,007e15.

## 4. Kiểm thử — `scripts/test_breakthrough227.js` (1535 kiểm tra, PASS)
Migration+backup · bảng 10 nhóm (ranh giới đúng spec) · tiểu cảnh giới · đột phá thật Phàm/Linh/Tiên Giới · đại cảnh giới + thiên kiếp (thành công & thất bại) · so sánh trước/sau · Lực Chiến · không cộng trùng · đồng bộ PvP/hồ sơ/BXH/combat21 · Chứng Đạo · cột mốc + thông báo server · số học (đường đi đủ 29 cảnh giới, sát trần, người chỉ số rất thấp) · `?capchiso` · công pháp Tiên Giới > Tầng 201/cổ điển.

## 5. Chưa kiểm / hạn chế (nói thật)
- **Chưa chạy trên Discord thật** (ảnh đính kèm, thông báo kênh, lệnh prefix).
- Cân bằng là **mô phỏng**, chưa đo trên người chơi thật: Phàm Đạo mạnh hơn cũ ~3,5×; Boss Thế Giới HP cố định có thể bị hạ nhanh hơn.
- Chỉ số người chơi cũ **không bị đổi hồi tố** — dùng `?capchiso`.
- Buff công pháp có hiệu lực ngay cho người đang trang bị (tính khi khởi động).
- Zip V22.6.0/V22.6.1 lỡ chứa 3 file rác `:memory:`, `:memory:-shm`, `:memory:-wal` (file test, vô hại) — V22.7.0 đã loại; nên chạy `git rm -f ':memory:' ':memory:-shm' ':memory:-wal'` nếu repo có.
