# Thiên Tông Bot v22.6.0 — Node.js + discord.js + SQLite (trước đây: "Tiên Giới Bot")

> **v22.7.0** — **Đột Phá Cảnh Giới · Đại Cảnh Giới & Chỉ Số**: đột phá nay tăng chỉ số THẬT. Bảng hệ số riêng cho 10 nhóm (Phàm/Tiên/Vương/Tôn/Đế/Tổ/Đạo Tổ/Thiên Đạo/Chí Tôn/Siêu Thoát): tiểu cảnh giới = % chỉ số hiện có (có sàn tuyệt đối, × thể chất × thế giới); đại cảnh giới = tiểu + nền tảng cảnh giới mới + % Lực Chiến tăng dần từng bậc; Chứng Đạo Thành Đế có thưởng riêng (+105% Lực Chiến, không cộng trùng). Kết quả hiện HP/ATK/DEF/SPD/Lực Chiến trước → sau lấy từ stat21.snapshot, ảnh banner theo nhóm, cột mốc Tiên Vương/Tôn/Đế/Tổ/Đạo Tổ/Siêu Thoát báo toàn server, `?thongkedotpha` (số lần · cảnh giới cao nhất · thành tựu). Admin `?capchiso <ID>` bù chỉ số theo chuẩn cảnh giới. Công pháp Tiên Giới buff mạnh hơn Tầng 201/cổ điển (Đế Cảnh nâng sàn theo để giữ thứ bậc). Chi tiết: `BAO_CAO_V22_7_0.md`.
>
> **v22.6.0** — **Đại Đế Giáng Lâm · Hệ thống GIFCODE**: (1) Chứng Đạo thành Đế → **thông báo toàn server** đúng mẫu "Đế Giả Giáng Lâm" (kèm GIF), ghi **sổ Đế Giả** (người đầu tiên, thứ tự, thống kê), mục **Đế Giả Bảng** ở Thiên Kiêu Bảng, thành tích ở tab Chứng Đạo; gửi **đúng 1 lần** (mở lại giao diện/tải lại bot không gửi lại; thông báo treo được bù lúc khởi động). (2) **GIFCODE do Admin tự tạo/sửa/khóa/mở/thu hồi bằng biểu mẫu** (không sửa source): lượt tối đa, thời gian, cảnh giới, phạm vi, giới hạn mỗi tài khoản, mã riêng cho 1 tài khoản; nhận mã trong 1 transaction (rollback khi lỗi, chống nhập đồng thời). `/nhapgifcode` (slash) · `?lichsugifcode` `?thongtingifcode` `?moruongchungdao` · Admin: `?taogifcode` `?suagifcode` `?xoagifcode` `?khoagifcode` `?mogifcode` `?thongkegifcode` `?danhsachgifcode`. Mã cũ + lịch sử cũ giữ nguyên, dùng chung một cửa nhập. (3) **Rương Tự Chọn Chứng Đạo** (chọn 1 gói → xác nhận → nhận) + mã cộng đồng **DEDAO2026** + mã riêng **THIENAN2026**. Xem `BAO_CAO_V22_6_0.md`.
>
> **v22.5.0** — Nâng cấp **Linh Căn – Thể Chất**: 20 Thể Chất Biến Dị mới (chung ô Biến Dị, có độ hiếm/trọng số/định hướng/chuyển hóa), 20 **Đạo Căn** (nhánh tiến hóa của Linh Căn, cột `dao_can`), 10 Cộng Hưởng mới (tính lại từ trạng thái, thông báo 1 lần); **nerf Vô Cực Đạo Thể** (×1.5→×1.35, TALENT_CAP 9.0→8.1, thiên phú & cộng hưởng giảm). Migration additive + tự sao lưu. Xem `BAO_CAO_V22_5_0.md`.
>
> **v22.4.5** — Gỡ hệ thống **Đan Phương cũ** (`/muadanphuong`, menu Cửa Hàng, 9 cấp, buff `dan_phuong_quality`, lò đan cũ); luyện đan hoàn toàn do **Đan Sư**. Giữ Sổ Tay / Cuộn Đan Phương Thất Truyền / Tàn Quyển. Xem `BAO_CAO_V22_4_5.md`.

> **v22.4.4** — Màn Dùng Đan Dược **phân trang** (trước đây chỉ hiện 25 loại đầu nên đan thường mới luyện bị ẩn) — xem `BAO_CAO_V22_4_4.md`.

> **v22.4.3** — Lôi Kiếp Chứng Đạo nặng hơn (chí mạng, xuyên giáp, tỉ lệ thất bại cao); Thần Giới chưa mở: chặn Phi Thăng + tự hạ người ở Thần Giới về Tiên Giới (có sao lưu); luyện đan/nghề **tự nhận thành phẩm** khi lò xong (xem `BAO_CAO_V22_4_3.md`).

> **v22.4.2** — Combat Engine dùng chung + AI quái/Boss; Bí Cảnh Nhân/Linh Giới đánh theo lượt (thắng mới có thưởng); Phi Thăng Tiên Giới cần Lực Chiến 5 tỷ; sửa EXP luyện đan bị chặn trần + tên buff đan; `/huongdan` đủ 114 lệnh (xem `BAO_CAO_V22_4_2.md`).

> **v22.4** — `!tangexp yeucau @người N`: hạ yêu cầu tu vi đột phá riêng cho 1 người (xem `BAO_CAO_V22_4.md`). **v22.3** — lệnh prefix-only `!tangexp` (tu vi riêng cho 1 người / toàn server; xem `BAO_CAO_V22_3.md`). **v22.2** — lệnh prefix-only `!bxh` ẩn/xoá một người khỏi bảng xếp hạng + công tắc bật/tắt (xem `BAO_CAO_V22_2.md`). **v22.1** — Combat Kernel **mặc định bật cho Boss + Chứng Đạo** (Bí Cảnh/Tông Chiến vẫn tắt); nút **Kỹ Năng Tộc** ở cả 4 giao diện (không còn tự phát); cpfx gộp vào kernel (Bí Cảnh); Sổ Cái nối thêm thưởng Boss/Bí Cảnh/Chứng Đạo/Kho Tông — xem `BAO_CAO_V22_1.md`, `docs/audit_v21_3/16_COMBAT_KERNEL_V22_1.md`. **v22.0** — **Combat Kernel** (`src/game/combatKernel.js`): lớp "trong trận" dùng chung — hiệu ứng theo hiệp (độc/chảy máu/thiêu đốt/choáng/hộ thể…) và kỹ năng chủng tộc tự phát — nối vào **Boss Thế Giới, Bí Cảnh, Chứng Đạo, Tông Chiến**. **MẶC ĐỊNH TẮT** (`legacy`, hành vi y như v21.7.1); admin bật từng hệ thống bằng `!kernel <boss|bicanh|chungdao|tongchien> kernel`. Số liệu chờ duyệt — xem `BAO_CAO_V22_0.md`, `docs/audit_v21_3/15_COMBAT_KERNEL_V22_0.md`. **v21.7.1** — Đan Tẩy Tủy tính phí bằng Linh Tinh, giá cực cao.
>
> **v21.7** — **HP thật trong PvP (đóng F-3)**: trần thanh sinh lực theo HP thật (có giới hạn 85–120), hồi phục theo `regen`; **lưu & khôi phục trận** sau khi bot khởi động lại; **Sổ Cái** tiền tệ (`ledger_entries`) nối vào đổi tộc/NPC/bán trang bị/giao dịch/admin; lệnh admin `!socai`, `!pvpset`. Xem `BAO_CAO_V21_7.md`, `docs/audit_v21_3/13`, `14`.
>
> **v21.6.2** — Sửa "menu/biểu mẫu toàn báo hết hạn": (1) lỗi mạng khi đăng nhập (`EAI_AGAIN`…) không còn làm bot thoát → host khởi động lại liên tục (bot chờ + thử lại); (2) chặn crash do lỗi không bắt được (`uncaughtException`); (3) biểu mẫu `/quantri` là form tĩnh — còn dùng được sau khi bot khởi động lại; (4) thông báo nói rõ "bot vừa khởi động lại <lúc>"; `/loigannhat` hiện mốc bot chạy liên tục. Xem `BAO_CAO_V21_6_2.md`.
>
> **v21.6.1** — Thay 31 emoji chủng tộc bằng bản **bạn tự vẽ** (cắt từ bảng ảnh bạn gửi — không kèm zip vì dung lượng — bằng `scripts/build_race_emoji_from_sheet_v21_7.py`); `assets/emoji_revisions.json` đặt hậu tố `b` cho 31 khoá để bot tải ảnh mới lên Discord (tên `tg7_<key>_b`). Mọi thứ khác giữ nguyên v21.6.
>
> **v21.6** — **Hiệu ứng thật + Kỹ năng Chủng Tộc + sửa lỗi mạng**: EffectEngine (độc/chảy máu/thiêu đốt trừ sinh lực, choáng mất lượt, băng phong, suy nhược… trước đây chỉ hiện chữ trong nhật ký PvP), Sát Chiêu có hồi chiêu 3 hiệp, mỗi tộc có 1 kỹ năng chủ động trong PvP (nút **Kỹ Năng Tộc**), StatEngine chồng hiệu ứng lên chỉ số; lỗi DNS/mạng tạm thời (`EAI_AGAIN`…) không còn sinh "mã lỗi" giả — bot tự thử lại; Đan Tẩy Tủy ×30 giá; 31 emoji chủng tộc + `assets/emoji_revisions.json` để thay emoji vẽ lại. Xem `BAO_CAO_V21_6.md`, `docs/audit_v21_3/11_EFFECT_ENGINE_V21_6.md`, `docs/audit_v21_3/12_EMOJI_GHI_CHU_VE_LAI_V21_5.md`. Công tắc: `pvp_effects_mode` (`real`/`log`), `pvp_killmove_cd` (mặc định 3, `0` = tắt).
>
> **v21.5** — **Chủng Tộc & Huyết Mạch**: 6 tộc (Nhân/Long/Phượng/Ma/Linh/Yêu), lệnh `/chungtoc` (chọn tộc lần đầu miễn phí, thức tỉnh 3 giai đoạn, huyết mạch Lv.1–5, tiến hóa, đổi tộc có phí + hồi chiêu), bảng `race_state`/`race_history`; cộng vào đúng gói hiệu ứng `talent.bundle` (chung trần CAPS) nên mọi hệ thống tự nhận; số liệu đã benchmark PvP (`scripts/bench_race21.js`). Chưa có kỹ năng chủng tộc chủ động (chờ EffectEngine V21.6). Xem `BAO_CAO_V21_5.md`, `docs/audit_v21_3/10_RACE_DESIGN_V21_5.md`. **v21.4** — sửa lỗi Bí Cảnh không lập được đội (2 nút phòng chờ trùng custom_id → Discord từ chối tin nhắn); bộ kiểm tra component `src/ui/validate.js`; siết router/nút; nhật ký PvP chỉ người trong trận xem; audit 07–09 + `DISCORD_STAGING_CHECKLIST.md`. Xem `BAO_CAO_V21_4.md`. **v21.3** — đổi tên **Thiên Tông Bot**; Stat Snapshot có phân rã nguồn (`src/game/stat21.js`); viết lại vòng đấu PvP (`combat21.js`): không giới hạn hiệp, AFK = bỏ lượt, hòa/đầu hàng, nhật ký trận `/lichsupvp ma_tran:<mã>`, huỷ trận an toàn khi bot khởi động lại. Xem `BAO_CAO_V21_3.md`, `docs/audit_v21_3/`. **v21.2** — lệnh `.od <vật phẩm> [xSL] [@khách]` tạo đơn mua trực tiếp (QR + mã TG…, admin Done → giao hàng). **v21.1** — đơn nạp hiện đúng mã QR nhận tiền của shop (`assets/ui/qr_nap.jpg`). **v21.0** — Cửa Hàng Nguyên Bảo (`/cuahang`, `?nap`): bán mọi vật phẩm/trang bị/Truyền Thừa Ngọc Giản trừ vật phẩm nhiệm vụ; gói nạp 10k/20k/50k/100k; admin "done đơn" ở `/quantri → Cửa Hàng & Đơn Nạp`. Xem `BAO_CAO_V21.md`. **v20.4** — Thiên Nhân Ngũ Suy: tỉ lệ thành công mỗi giai đoạn cố định 99% (env `NGUSUY_SUCCESS_RATE`). **v20.3** — hoàn thiện nghề nghiệp: Khảm & Thức Tỉnh trang bị, Trận (nâng phẩm / thu hồi / gia cố), Linh Điền (Linh Thổ / ghép giống / lai tạo), thành phẩm Tuyệt Phẩm, dọn dấu ấn khi bán. **v20.2** — Emoji Dị Hỏa + Hỏa Chủng thay bằng ảnh người dùng cung cấp. **v20.0** — Đại Hoàn Thiện Nghề Nghiệp: 10 giai đoạn chế tạo, Dị Hỏa Đan Sư, Khai Thác (mỏ + khu thu thập), Đơn Hàng ngày, Sổ Tay, học công thức thất truyền, dấu ấn đan, Phế Đan. Chỉ THÊM — dữ liệu và công thức V17–V19 giữ nguyên. Chi tiết: `BAO_CAO_V20.md`. Lịch sử các bản cũ: `BAO_CAO_V17.md`, `BAO_CAO_V18.md`, `BAO_CAO_V19.md`.

Bot Discord game tu tiên, chuyển từ bản Python (`tuluyenv1_daolu_fixed_v10`) sang **Node.js**.
Dữ liệu lưu trong **1 file SQLite** (`data/tutien.db`) đi kèm bot — không cần PostgreSQL hay dịch vụ database riêng.

> ✅ **Đã chuyển toàn bộ** tính năng của bản Python (xem `MIGRATION_STATUS.md`). Bản `beta`: đã chạy thử logic trên DB thật nhưng chưa chạy với Discord thật — hãy thử trên server thử trước.

> 📄 **v11.0**: xem `HUONG_DAN_V11.txt` (đổi emoji pixel theo sprite, sửa tu luyện, boss thế giới mới, UI đồng bộ).

## Cài đặt
1. Cài Node.js ≥ 18 (khuyên dùng 20+). `npm install`
2. Sao chép `.env.example` → `.env`, điền `DISCORD_TOKEN` (và `GUILD_ID` để lệnh slash hiện ngay).
3. Trên Discord Developer Portal → Bot: bật **Message Content Intent** nếu dùng lệnh tiền tố `!`
   (hoặc đặt `ENABLE_PREFIX_COMMANDS=0` để chỉ dùng slash). Lệnh chữ dùng tiền tố **`?`** (như bản Python, vd `?tuluyen`, `?danhboss`) và **`!`**; đổi bằng `COMMAND_PREFIX=?,!`. Muốn bot tự cho người rời server rời cứ điểm Tông Môn Chiến: bật **Server Members Intent** và đặt `ENABLE_MEMBERS_INTENT=1`.
4. `npm start`

## Chuyển dữ liệu từ bản Python
```
node scripts/import-old-db.js đường/dẫn/tutien_20260816_064733.db
```
Schema giữ nguyên nên toàn bộ nhân vật, tông môn, PvP, event... được giữ lại. Script tự sao lưu DB hiện có, rồi thêm các cột mới còn thiếu.
ID Discord (>2^53) được xử lý dạng chuỗi nên **không bị sai số**.

## Sao lưu (admin — chỉ ID trong `ADMIN_CODE_APPROVER_IDS`)
`/backupdb` (tạo + gửi file) · `/listdb` · `/usedb <số>` (có xác nhận) · `/restore_db [file .db]`
Bot còn **tự sao lưu mỗi 6 giờ** (`AUTO_BACKUP_HOURS`), giữ 8 bản gần nhất.

## Hosting 24/7
Bot cần chạy liên tục trên máy/hosting. **Nếu hosting xoá ổ đĩa mỗi lần khởi động lại, database sẽ mất** →
gắn ổ đĩa bền vững (Volume) và đặt `TULUYEN_DB_PATH=/data/tutien.db`, hoặc tải backup định kỳ về.

## Emoji pixel
`assets/emoji/*.png` được tự upload thành *Application Emoji* lúc khởi động (cần token hợp lệ).
Tắt bằng `TULUYEN_EMOJI_AUTOSYNC=0`. `scripts/make_pixel_emoji.py` là công cụ vẽ gốc (chỉ dùng khi muốn vẽ lại).

## Cấu trúc
```
src/db/        schema (tự sinh từ Python), kết nối SQLite (better-sqlite3 hoặc node:sqlite)
src/data/      constants.json — toàn bộ số liệu game, TRÍCH TỰ ĐỘNG từ file Python
src/game/      logic game (port 1:1)      src/ui/  View/embed/menu      src/commands/  lệnh
```

## Lệnh admin
* Slash (ID trong `ADMIN_CODE_APPROVER_IDS`): `/backupdb /listdb /usedb /restore_db /thuhoilinhthach`.
* Slash (quyền Administrator trong server): `/mopvp /khoapvp /mosukienphu /mokhoacode /thientongcode`.
* Ẩn (chỉ ID trong `ADMIN_DISCORD_IDS`, gõ `!hoang` để xem): `!tongmonchien_start|stop|reset|addpoint|debug`, `!restore_db` (đính file .db).
* Đặt `TULUYEN_PVP_LOCKED=1` nếu muốn PvP khoá mặc định khi chưa từng chạy `/mopvp`.

## Chạy trên VibeHost / Pterodactyl
1. Giải nén `thien-tong-bot-v21_3.zip`, **upload NỘI DUNG thư mục `thien-tong-bot/`** (không phải cả thư mục) vào gốc `/home/container` sao cho thấy `index.js`, `package.json`, `src/`, `assets/` ngay ở gốc.
2. Tab **Startup**: file khởi động là `index.js` (mặc định). Nếu host có ô "Additional Node packages"/"npm install" thì bật; nếu không, mở Console chạy: `npm install`.
3. Tạo file `.env` ở gốc (copy từ `.env.example`) và điền `DISCORD_TOKEN`, `GUILD_ID`.
4. Bấm **Start**. Database nằm ở `data/tutien.db` trong ổ của server (ổ này giữ nguyên khi khởi động lại).
Node 22+ không cần `better-sqlite3` (bot tự dùng SQLite có sẵn của Node). Bản `index.js` này cũng chạy được trên Node 18–24.

### Lệnh admin không phản hồi?
* Gõ đúng **`!restore_db`** (có gạch dưới, không có dấu cách). Hoặc dùng **`/restore_db`** và đính kèm file `.db` — cách này không cần bật Message Content Intent.
* Lệnh `!` chỉ chạy khi đã bật **Message Content Intent** trong Discord Developer Portal → Bot → Privileged Gateway Intents.
* ID Discord của bạn phải nằm trong danh sách admin: đặt `ADMIN_IDS=ID_CUA_BAN` trong `.env` (lấy ID: Cài đặt Discord → Nâng cao → bật Chế độ nhà phát triển → nhấn giữ tên bạn → Sao chép ID).

> Danh sách lỗi đã biết / việc làm tiếp: xem **`KNOWN_ISSUES.md`**.
