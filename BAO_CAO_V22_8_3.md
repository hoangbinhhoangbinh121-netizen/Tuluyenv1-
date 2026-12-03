# BÁO CÁO V22.8.3 — Dựng lại chỉ số theo cảnh giới đã đi qua

## Vì sao cần
`?budotpha` chỉ bù được các lần đột phá có trong nhật ký `bt227_log` (từ V22.7.0). Những lần đột phá +0 **trước đó** không còn dấu vết nên không bù theo nhật ký được. Cách xử lý đã chọn: lấy chính cảnh giới/tầng người chơi **đang đứng** làm bằng chứng đã đi qua các đột phá trước, tính chỉ số gốc "chuẩn" cho vị trí đó và nâng phần thiếu.

## Thêm / đổi
- **Chuẩn** = bảng của `?capchiso` (đi từ Phàm Nhân tới cảnh giới/tầng hiện tại, thể chất thường, bằng đúng công thức đột phá; cửa ải Chuẩn Tiên Đế → Tiên Đế đi qua Chứng Đạo). Không có bảng riêng nào dễ lệch.
- **Tự động mỗi lần khởi động**: quét mọi người chơi, ai có HP/ATK/DEF/SPD gốc thấp hơn chuẩn (hoặc thiếu thưởng cộng thẳng Độ Kiếp) thì nâng lên đúng chuẩn. Trước đây bước này chỉ chạy khi "chữ ký" bảng chuẩn đổi.
- **Ngay sau lần đột phá +0**: bot bù theo nhật ký trước, rồi dựng lại; kết quả có dòng `🏗️ Dựng lại theo cảnh giới …`.
- **Lệnh mới `?dungla`** (`?` hoặc `!`, không tăng số slash): người chơi `?dungla [xem]` cho chính mình. Admin: `?dungla <ID…> [xem]`, `?dungla all [xem]`, `?dungla auto bat|tat`.
- **Sổ ghi** bảng mới `bt227_rebuild` (ai, khi nào, cảnh giới/tầng, +HP/ATK/DEF/SPD, thưởng Độ Kiếp, ai thực hiện). `?capchiso` thủ công cũng ghi vào đây.
- `?xembu`: người chơi thấy thêm phần "Dựng lại theo cảnh giới đã đi qua"; `?xembu all` thêm dòng tổng toàn server. `?chandoandotpha` thêm dòng "chỉ số gốc đang thấp hơn chuẩn → gõ `?dungla`".

## An toàn
- **Chỉ NÂNG**, không bao giờ hạ. Chạy lại không cộng trùng (đã đủ chuẩn thì không đổi gì, không ghi thêm dòng).
- **Không bù hai lần với `?budotpha`**: phần đã bù theo nhật ký nằm sẵn trong chỉ số hiện tại, dựng lại chỉ bù phần còn thiếu so với chuẩn (có kiểm thử).
- **Xem trước** bằng `xem`; quét toàn server có sao lưu VACUUM trước khi ghi, không sao lưu được thì không ghi gì.
- **Công tắc**: `?dungla auto tat`, biến `AUTO_DUNGLA=off`; cũng tắt khi `?capchiso auto tat` / `AUTO_CAPCHISO=off`.

## Kiểm thử
`scripts/test_budotpha228.js`: 102 kiểm tra (mục 23 mới, 33 kiểm tra) — xem trước không ghi, đúng chuẩn, idempotent, người cao hơn chuẩn giữ nguyên, quyền hạn, phối hợp với bù nhật ký, công tắc/khởi động, dựng lại ngay sau +0, quét toàn server có sao lưu, `?xembu`, `?chandoandotpha`.
Hồi quy: chạy toàn bộ `scripts/test_*.js` với discord.js giả, đối chiếu với bản V22.8.0 — xem mục kết quả bên dưới.

## Giới hạn cần biết
- **Chưa chạy trên Discord thật.**
- **Người có chỉ số gốc ĐÃ CAO hơn chuẩn thì dựng lại không cộng gì** (ví dụ tài khoản ~6,7e17 ở ảnh trước: chuẩn của cảnh giới chỉ cỡ 1e9–1e11). Với họ chỉ có hai đường: bù theo nhật ký (`?budotpha`, V22.7.0+) và đột phá thường (đã cộng thật từ V22.8.1).
- Chuẩn tính cho **thể chất thường, không công pháp/trang bị**; ai có thể chất mạnh hơn thì thực tế vẫn có thể thấp/cao hơn chuẩn — dựng lại chỉ đưa lên mức sàn đó.
- Vì chạy **mỗi lần khởi động**, nếu Admin cố ý hạ chỉ số gốc ai đó xuống dưới chuẩn, lần khởi động sau sẽ bị nâng lại. Muốn giữ: `?dungla auto tat`.
- Cân bằng của các tài khoản được nâng chưa đo trên dữ liệu thật; nên chạy `?dungla all xem` trên DB thật trước để thấy số người/mức nâng.
- Số trên ~9e15 mất độ chính xác đơn vị (SQLite lưu REAL).

## Kết quả hồi quy
65 tệp test: 32 qua + 33 tệp UI không chạy được vì chỉ có discord.js giả — **đúng 33 tệp đó cũng fail y hệt trên bản gốc V22.8.0**. Khác biệt duy nhất so với bản gốc: thêm `test_budotpha228.js` (qua). `test_breakthrough227.js` dừng ở mục 5 (UI) cả trên bản gốc nên không tự chạy tới mục 16; mình tách riêng mục 16 (khởi động/chữ ký, 23 kiểm tra) chạy độc lập với `run()` mới: **qua hết**.

## Bản vá 22.8.4
Lỗi `a2c8` trên máy chủ (`Cannot find module './validate'` từ `src/ui/skin.js`): máy chủ thiếu file `src/ui/validate.js` (file có trong mọi zip từ V22.8.0 trở đi). `skin.js` và `kit.js` giờ nạp file này an toàn (thiếu thì bỏ qua, ghi cảnh báo 1 lần). Thêm `node scripts/check_files.js` để liệt kê file còn thiếu.
