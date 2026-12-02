# Thiên Tông Bot

Bot Discord game tu tiên — Node.js · discord.js v14 · SQLite (một tệp `data/tutien.db`, không cần dịch vụ database riêng). Trước đây có tên "Tiên Giới Bot".

## Hệ thống chính
* **Tu luyện & Đột phá cảnh giới** — 29 cảnh giới (Phàm Nhân → Siêu Thoát), tiểu/đại cảnh giới tăng chỉ số thật, Thiên Nhân Ngũ Suy, Phi Thăng Linh Giới/Tiên Giới, Chứng Đạo Thành Đế (12 đạo Đế Kiếp).
* **Nhân vật** — Linh Căn, Đạo Căn, Thể Chất, Chủng Tộc & Huyết Mạch, Công Pháp (kho, nâng cấp, Bản Mệnh), Pháp Bảo/Trang Bị, Linh Thú & Khế Ước.
* **Bách Nghề** — Đan Sư, Luyện Khí Sư, Trận Pháp Sư, Linh Thực Sư; Dị Hỏa, Khai Thác, Linh Điền, Đơn Hàng.
* **Chiến đấu** — PvP có HP thật, Boss Thế Giới, Bí Cảnh (Nhân/Linh/Tiên Giới, đánh theo lượt, tổ đội), Tông Môn Chiến, Combat Kernel (hiệu ứng theo hiệp + kỹ năng tộc).
* **Kinh tế & sự kiện** — Linh Thạch/Linh Tinh, Cửa Hàng Nguyên Bảo & đơn nạp, GIFCODE do Admin tự tạo, sự kiện thế giới, Đại Phú Đường, bảng xếp hạng.
* **Quản trị** — `/quantri` (bảng điều khiển Admin), lệnh Admin chỉ gõ bằng tiền tố (`!kernel`, `!bxh`, `!tangexp`, `!socai`, `?capchiso`, các lệnh GIFCODE…), sao lưu tự động, tự bù chỉ số theo chuẩn cảnh giới.

Lịch sử cập nhật: `CHANGELOG.md` · Lỗi đã biết / việc làm tiếp: `KNOWN_ISSUES.md` · Trạng thái chuyển từ bản Python: `MIGRATION_STATUS.md`.

> ✅ Được chuyển từ bản Python `tuluyenv1_daolu_fixed_v10`; **đã chuyển toàn bộ** tính năng của bản Python (xem `MIGRATION_STATUS.md`). Bản `beta`: đã chạy thử logic trên DB thật nhưng chưa chạy với Discord thật — hãy thử trên server thử trước.

> 📄 Hướng dẫn tổng hợp về emoji pixel, tu luyện, Boss Thế Giới và giao diện: xem `HUONG_DAN_V11.txt`. Lịch sử cập nhật: `CHANGELOG.md`.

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
1. Giải nén gói zip của bot, **upload NỘI DUNG thư mục `thien-tong-bot/`** (không phải cả thư mục) vào gốc `/home/container` sao cho thấy `index.js`, `package.json`, `src/`, `assets/` ngay ở gốc.
2. Tab **Startup**: file khởi động là `index.js` (mặc định). Nếu host có ô "Additional Node packages"/"npm install" thì bật; nếu không, mở Console chạy: `npm install`.
3. Tạo file `.env` ở gốc (copy từ `.env.example`) và điền `DISCORD_TOKEN`, `GUILD_ID`.
4. Bấm **Start**. Database nằm ở `data/tutien.db` trong ổ của server (ổ này giữ nguyên khi khởi động lại).
Node 22+ không cần `better-sqlite3` (bot tự dùng SQLite có sẵn của Node). Bản `index.js` này cũng chạy được trên Node 18–24.

### Lệnh admin không phản hồi?
* Gõ đúng **`!restore_db`** (có gạch dưới, không có dấu cách). Hoặc dùng **`/restore_db`** và đính kèm file `.db` — cách này không cần bật Message Content Intent.
* Lệnh `!` chỉ chạy khi đã bật **Message Content Intent** trong Discord Developer Portal → Bot → Privileged Gateway Intents.
* ID Discord của bạn phải nằm trong danh sách admin: đặt `ADMIN_IDS=ID_CUA_BAN` trong `.env` (lấy ID: Cài đặt Discord → Nâng cao → bật Chế độ nhà phát triển → nhấn giữ tên bạn → Sao chép ID).

> Danh sách lỗi đã biết / việc làm tiếp: xem **`KNOWN_ISSUES.md`**.
