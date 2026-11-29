# BÁO CÁO — Thiên Tông Bot V22.6.0 — "Đại Đế Giáng Lâm · Hệ thống GIFCODE"

Nâng cấp trực tiếp từ V22.5.0. Nguyên tắc: dùng lại dịch vụ sẵn có (Inventory Service `invsvc`, danh mục `catalog17`, `worldChannel`, `kit` View/Modal tĩnh, quyền `ADMIN_CODE_APPROVER_IDS`), **không** tạo hệ thống thứ hai, không đổi/xóa dữ liệu cũ.

> ⚠️ **Chưa kiểm chứng trên Discord thật.** Mọi kiểm thử dùng SQLite thật + discord.js giả lập (mock). Giao diện/GIF/biểu mẫu trên Discord thật cần bạn thử lại.

## 1. Truy vết kiến trúc (trước khi sửa)
- **Chứng Đạo** `game/chungdao19.js` (`finish(win)` trong 1 transaction; bảng `de19_state`, `de19_history`); thông báo cũ `announceWin` (gửi thẳng, không lưu trạng thái → có thể gửi lặp/thiếu).
- **Mã cũ** `game/inventory.js` (`CODE_DEFINITIONS` tĩnh, `redeemed_codes`, `code_usage`, `code_pending_requests`, duyệt admin); nhập qua `/nhapcode` + ô "Nhập Code" ở Kho Đồ.
- **Inventory Service** `game/invsvc.js` (add/take/qty/parseList/fmtItems) + danh mục `data/items_v17…v20`, nhãn nguồn/công dụng `catalog17`.
- **Quản trị**: `defineCommand({admin|anyAdmin|guildAdmin|prefixOnly})` ở `commands/framework.js`; `ADMIN_CODE_APPROVER_IDS`.
- **DB**: migration cộng dồn `schema_vNNN.js` nối ở `db/index.js migrate()` + `preMigrateBackup` (VACUUM INTO).
- **Giới hạn Discord**: bot đang 99/100 lệnh slash.

## 2. File tạo mới
| File | Vai trò |
|---|---|
| `src/db/schema_v226.js` | Bảng `gifcodes`, `gifcode_claims`, `de226_emperors`, `chest226_log` (chỉ THÊM bảng) |
| `src/game/gifcode.js` | Dịch vụ GIFCODE: parse quà/cấu hình, tạo/sửa/khóa/mở/thu hồi, thống kê, nhận mã (1 transaction), lịch sử, `redeem()` một cửa, mã hệ thống |
| `src/game/emperor226.js` | Sổ Đế Giả, thông báo idempotent, bù thông báo lúc khởi động, Đế Giả Bảng |
| `src/game/chest226.js` | Logic Rương Tự Chọn Chứng Đạo (kiểm gói, mở rương nguyên tử, nhật ký) |
| `src/data/items_v226.js` | Vật phẩm chính thức `vp_ruong_chungdao` + 5 gói chọn |
| `src/ui/gifcodeViews.js` | Giao diện người chơi (lịch sử/thông tin) + Admin (biểu mẫu tạo/sửa, thu hồi, danh sách, thống kê) |
| `src/ui/chest226Views.js` | Menu chọn gói → xác nhận → nhận (nút tĩnh `rc226|…`) |
| `src/commands/gifcode226.js` | 11 lệnh mới |
| `scripts/test_gifcode226.js` | 169 kiểm tra |
| `BAO_CAO_V22_6_0.md` | Báo cáo này |

## 3. File chỉnh sửa
`src/db/index.js` (nối schema + sao lưu trước migration) · `src/data/items_v17.js` (cài vật phẩm rương) · `src/game/catalog17.js` (nguồn/công dụng/nhãn) · `src/game/chungdao19.js` (`begin(userId, gid)` nhớ server; thắng → `emperor226.record` trong cùng transaction) · `src/ui/chungdaoViews.js` (thông báo mới, thành tích, dòng "Đế Giả thứ N") · `src/ui/socialViews.js` (Đế Giả Bảng) · `src/ui/khodo.js` + `src/commands/kho.js` (nhập mã qua một cửa mới; thêm nút Rương Chứng Đạo, Lịch Sử Code) · `src/ui/kit.js` (hỗ trợ điền sẵn giá trị biểu mẫu) · `src/bot.js` (nạp lệnh; khởi động: tạo mã hệ thống 1 lần + bù thông báo treo) · `src/data/guide.json` (/huongdan) · `package.json` (22.6.0) · `README.md` · `KNOWN_ISSUES.md`.

## 4. Tích hợp (bảng đồng bộ theo spec)
| Thành phần | Cách đồng bộ |
|---|---|
| Chứng Đạo | Giữ nguyên logic Đế Kiếp/phần thưởng; thêm `emperor226.record` ngay trong transaction thắng; Đế Hiệu/Đế Đạo đọc từ `fx19` |
| Kho Đồ | Mọi quà/rương qua `invsvc` (cộng/trừ/kiểm chỗ); nút mới trong Kho Đồ |
| Vật phẩm | Chỉ dùng ID chính thức (`dan_tay_tuy_nua`, `tdc19_*`, `vp_ruong_than_bi`, `dan_pha_gioi`…); rương mới đăng ký đúng danh mục; `catalog17.validate()` = 0 lỗi; gói được kiểm tra lúc khởi động |
| Rương | Mở = kiểm rương+chỗ chứa → trừ 1 → cộng gói → ghi nhật ký, trong 1 transaction |
| GIFCODE | DB + lịch sử; hệ mã cũ chạy chung một cửa (`gifcode.redeem`), lịch sử cũ hiện "(mã cũ)" |
| Admin | `admin:true` (cùng nhóm duyệt mã cũ) + kiểm tra LẠI ở nút/biểu mẫu |
| Hồ sơ | Dòng "🏆 Thành tích: Đế Giả thứ N / Người Đầu Tiên" ở tab Chứng Đạo |
| Xếp hạng | Mục "👑 Đế Giả Bảng" trong Thiên Kiêu Bảng |
| Thông báo | `worldChannel.announceWorld`, đúng mẫu spec + GIF |
| DB | Migration cộng dồn + sao lưu `tutien_PRE_V22_6_0_*.db` trước khi thêm bảng |
| Hướng dẫn | `/huongdan`: nhóm Kho Đồ (4 lệnh) + Admin (7 lệnh) + mô tả Chứng Đạo |

## 5. Database migration
Chỉ `CREATE TABLE IF NOT EXISTS` (không `ALTER`, không xóa): `gifcodes`, `gifcode_claims` (UNIQUE `code_id,user_id,n`), `de226_emperors` (PK `user_id`), `chest226_log`. DB đã có người chơi → sao lưu VACUUM INTO một lần. Tiên Đế có từ trước V22.6 được ghi sổ **lặng lẽ** (không thông báo bù).

## 6. Lệnh mới (11)
- Người chơi: `/nhapgifcode` (**slash**) · `?lichsugifcode` · `?thongtingifcode [mã]` · `?moruongchungdao`
- Admin: `?taogifcode` · `?suagifcode <mã>` · `?xoagifcode <mã>` (thu hồi, có xác nhận) · `?khoagifcode <mã>` · `?mogifcode <mã>` · `?thongkegifcode [mã]` · `?danhsachgifcode [tatca]`

(`?` hoặc `!` đều được. **Vì sao hầu hết không phải slash:** bot đã 99/100 lệnh slash của Discord; thêm `/nhapgifcode` là chạm đúng trần 100.) Tạo/sửa mã bằng **biểu mẫu**: quà mỗi dòng một món (`Linh Thạch x5000`, `Linh Tinh x10`, `Tên vật phẩm chính thức x2`) + khối cấu hình `luot, moi_tk, bat_dau, het_han, canh_gioi, canh_gioi_toi_da, pham_vi, cong_khai, nguoi_choi`.

## 7. Mã đặc biệt (tạo đúng 1 lần ở lần khởi động đầu; cờ `bot_flags` chống tạo lại)
- **DEDAO2026** (công khai): 1 Rương Tự Chọn Chứng Đạo + 1 Đan Tẩy Tủy Nửa Tác Dụng · 100 lượt · hạn 30 ngày · mỗi tài khoản 1 lần.
- **THIENAN2026** (mã RIÊNG cho ID `1532766525490987068`, người khác nhập bị từ chối, không tốn lượt): 2.000.000.000 Linh Thạch · 300 Linh Tinh · 5 Rương Thần Bí · 5 Đan Dược Phá Giới · 1 Đan Tẩy Tủy Nửa Tác Dụng · 1 Rương Tự Chọn Chứng Đạo · 1 lượt, không hết hạn.
- Rương Tự Chọn Chứng Đạo — 5 gói (chọn 1): Đạo Quả ×2 · Bản Nguyên ×10 · Đế Cốt ×1 · Hộ Đạo (Hỗn Nguyên Tiên Tủy ×3 + Đại La Đạo Thạch ×3) · Đế Đạo (Vạn Đạo Nguyên Tinh ×2 + Thiên Đạo Pháp Tắc ×2). Số lượng nhỏ so với yêu cầu Chứng Đạo (100/10/5).

## 8. Kết quả kiểm thử
`scripts/test_gifcode226.js` — **169 kiểm tra PASS** (logic thật, DB thật, discord.js giả):
migration + sao lưu · phân tích quà/giờ/cảnh giới/phạm vi · Admin tạo mã (người thường bị chặn) · nhận mã (hoa/thường) · nhận trùng · hết lượt · hết hạn/chưa tới giờ · khóa/mở · cảnh giới · phạm vi server · mỗi tài khoản N lần · mã riêng · **nhập đồng thời (30 người/5 lượt → đúng 5; 1 người bấm 20 lần → 1)** · khóa UNIQUE · **rollback** khi kho đầy/ID hỏng · sửa/thu hồi/thống kê/danh sách · lệnh chạy qua framework · tương thích mã cũ + lịch sử cũ · DEDAO2026/THIENAN2026 (tạo 1 lần, không tạo lại sau thu hồi) · rương (chọn→xác nhận→nhận, bấm đúp, kho đầy, người khác bấm, nút tĩnh sau restart) · Chứng Đạo thắng → sổ + thông báo đúng mẫu + GIF · **không gửi lặp** (gọi lại, tải lại bot) · bù thông báo treo đúng 1 lần · gửi lỗi → thử lại · không kênh → bỏ qua · Tiên Đế cũ không thông báo bù · người đầu tiên · Đế Giả Bảng · thua không ghi sổ · restart/migrate lại giữ nguyên dữ liệu.
Hồi quy toàn bộ: xem mục 9.

## 9. Hồi quy
59 file test: **57 PASS, 2 FAIL** — `test_emoji19` và `test_realms_v18` là hai lỗi **đã có từ các bản trước** (không do V22.6; giữ nguyên). Các test liên quan đã PASS: `test_guide225` (270, đủ 124 lệnh trong /huongdan), `test_chungdao19`, `test_gift2164`, `test_talent225`, `test_buttons214`, toàn bộ test Kho Đồ/vật phẩm/catalog.
Lưu ý: lượt chạy đầu bị ngắt giữa chừng nên phần còn lại chạy tiếp ngay sau đó (cùng mã nguồn).

## 10. Vấn đề còn tồn tại / sai khác so với spec (nói thẳng)
1. **Slash**: chỉ `/nhapgifcode` là slash (trần 100). 10 lệnh còn lại là lệnh tiền tố `?`/`!` — spec ghi dạng `/lệnh`, gõ `?lichsugifcode`… thay vì `/lichsugifcode`.
2. **Đế Hiệu / Đế Đạo** chỉ chọn được SAU khi thành Đế → thông báo lúc thắng ghi "Chưa lập Đế Hiệu / Chưa chọn Đế Đạo" (không bịa giá trị). Hồ sơ/bảng xếp hạng hiện giá trị thật sau khi lập.
3. **GIF/ảnh**: dùng lại `anim_than_quang.gif` + `de_an.png` sẵn có, chưa có ảnh vẽ riêng.
4. **Thu hồi = xóa mềm** (giữ lịch sử theo spec VI; tên mã không dùng lại được).
5. Thông báo đang gửi dở mà bot sập > 10 phút → coi là "bỏ qua" (ưu tiên không gửi trùng).
6. "Phạm vi áp dụng" = mọi server / 1 server; "Giới hạn mỗi tài khoản" mặc định 1 lần.
7. **Chưa thử trên Discord thật** (xem đầu báo cáo).

## 11. Phiên bản cuối
`package.json` = **22.6.0** · file ZIP: `thien-tong-bot-v22_6_0.zip`.

## 12. Bản vá v22.6.1
`normCode` bỏ dấu tiếng Việt/ký tự ẩn; thông báo "mã không tồn tại" kèm cách bot đọc mã. test_gifcode226 = 172 PASS; test_code_denbu_v16_5 PASS.
