# BÁO CÁO V22.8.0 — Nạp database nhanh (link + nén)

## Vì sao chậm trước đây
`/nhapdb` và `/restore_db` chỉ nhận file `.db` **đính kèm trực tiếp trong Discord** (bị giới hạn dung lượng đính kèm), phải tải toàn bộ vào RAM rồi mới ghi ra đĩa, và không nhận file nén. DB cũ 10–100 MB gần như luôn phải upload thủ công lên host.

## Thay đổi
- `src/db/fetchDb.js` (mới): lấy file từ tệp đính kèm hoặc **link**; tự đổi link Google Drive / Dropbox / GitHub (blob) sang link tải trực tiếp; tải **theo luồng thẳng xuống đĩa** (giới hạn 1 GB, đổi bằng env `DB_IMPORT_MAX_MB`, hết thời gian sau 20 phút); nhận dạng **theo nội dung** (SQLite thô / gzip / zip) chứ không tin đuôi file; giải nén `.gz` và `.zip` (không hỗ trợ zip64); kiểm tra header SQLite + `PRAGMA quick_check` + có bảng `cultivators` trước khi trả về. Lỗi → xoá file tạm, DB đang chạy KHÔNG bị đụng.
- `/nhapdb` (ghép) và `/restore_db` (thay hẳn): `file` không còn bắt buộc, thêm `link`; gõ kiểu tiền tố `!nhapdb <link> [bosung]` cũng được. Báo tiến trình ("⏳ đang tải" → "Tải xong…" → kết quả) và thời gian ghép. Vẫn tự sao lưu `PRE_IMPORT` / `PRE_RESTORE` trước khi ghi.
- `!xuatdb` (mới, Admin, chỉ tiền tố nên **không tăng số slash, vẫn 100**): xuất DB hiện tại bằng `VACUUM INTO` rồi nén `.db.gz`; đính kèm nếu ≤ 9,5 MB, lớn hơn thì lưu trong `db_backups` (file `.db.gz`, không lẫn vào `/listdb`).
- `src/data/guide.json`: cập nhật mô tả + mục `xuatdb`.

## Cách dùng nhanh
1. Nén DB cũ thành `.gz`/`.zip` (DB thường nén được 5–10 lần) rồi để lên Google Drive (đặt "Bất kỳ ai có link") hoặc Dropbox/GitHub.
2. Trên Discord (Admin): `/restore_db link:<link>` để THAY HẲN, hoặc `/nhapdb link:<link>` / `!nhapdb <link> [bosung]` để GHÉP. Có thể đính kèm file `.gz`/`.zip` thay cho link.
3. Sau `/restore_db` nên khởi động lại bot (như trước).

## Kiểm thử
`scripts/test_dbfetch228.js` (41 kiểm tra, server HTTP giả + SQLite thật): đổi link; tải .db/.gz/.zip; từ chối trang web, 404, không phải SQLite, SQLite không phải DB của bot, DB hỏng; không để file tạm; `/nhapdb` ghép + bổ sung + kiểu tiền tố; `/restore_db` thay hẳn (kể cả từ chối giữ nguyên DB); tệp đính kèm đổi đuôi; `!xuatdb` xuất ra file giải nén được. Hồi quy toàn bộ: xem tin nhắn bàn giao.

## Giới hạn (trung thực)
- Chưa chạy trên Discord/host thật; link Google Drive thật chưa thử (sandbox không ra Internet) — chỉ thử đổi link và tải qua server giả. File Drive rất lớn có thể hiện trang xác nhận virus: đã dùng link `drive.usercontent.google.com … confirm=t` nhưng chưa kiểm chứng; nếu bot báo "trả về trang web", dùng Dropbox/GitHub hoặc link tải trực tiếp khác.
- `/nhapdb` (ghép) chạy đồng bộ trong tiến trình bot: DB lớn có thể làm bot "đơ" vài giây đến vài chục giây khi ghép. Muốn nhanh nhất khi chuyển hẳn dữ liệu: dùng `/restore_db` (chỉ thay file).
- Zip64 và zip nhiều lớp mật khẩu không hỗ trợ; chỉ lấy file `.db` đầu tiên trong zip.
