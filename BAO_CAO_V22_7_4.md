# BÁO CÁO V22.7.4 — Dọn mô tả & nhãn phiên bản (KHÔNG đổi chức năng)

Phạm vi theo yêu cầu: chỉ xoá mô tả/nhãn không cần thiết và chỉnh nhẹ. Không đổi công thức, chỉ số, tỷ lệ rơi, giá, phần thưởng, cơ chế chiến đấu/tu luyện, quyền Admin, lệnh Discord, bảng/cột database.

## 1. Kiểm kê (làm trước khi sửa)
- Nội dung Claude / Anthropic / Vibecoding / AI-generated: **không có** trong source, tài liệu, README, package.json. Không có gì để xoá. ("VibeHost" là tên host chạy bot — giữ nguyên; "AI" trong Bí Cảnh/Boss là tên cơ chế game — giữ nguyên.)
- Chú thích mang nhãn phiên bản: 552 / 2724 chú thích (tìm bằng bộ phân tích cú pháp, không phải tìm chuỗi thô).
- Chuỗi hiển thị/log mang nhãn phiên bản: ~140 (nhiều cái là tên bảng SQL, URL API, dữ liệu — không được chạm).
- README là một khối nhật ký phiên bản dài.

## 2. Đã làm
| Hạng mục | Kết quả |
|---|---|
| Chú thích | 497 chú thích bỏ nhãn phiên bản (giữ nguyên phần giải thích), 32 chú thích chỉ chứa nhãn bị xoá. Chỉ xử lý dạng nhãn đứng đầu / đứng cuối chú thích. |
| Nhãn trong chuỗi hiển thị & log | 93+ chuỗi (tên hệ thống như "Công Pháp V16" → "Công Pháp", "(V17)" bỏ, "MIGRATION V17/V18/V20" → "MIGRATION BÁCH NGHỀ/CẢNH GIỚI/NGHỀ NGHIỆP", log khởi động bỏ "v22.x"). |
| Hướng dẫn trong game (`src/data/guide.json`) | 13 nhãn phiên bản bỏ; cấu trúc khoá JSON giữ nguyên. |
| README | Viết lại phần giới thiệu theo chức năng; nhật ký phiên bản chuyển sang `CHANGELOG.md` (mới). Bỏ tên tệp zip có số phiên bản. |
| package.json | 22.7.4 |

## 3. Kiểm chứng "không đổi chức năng"
- So sánh cây cú pháp (AST) của toàn bộ 294 tệp JS trước/sau: **262 tệp giống hệt**, **32 tệp chỉ khác nội dung chữ trong chuỗi**, **0 tệp đổi cấu trúc mã**, không mất/không thêm tệp JS.
- Công cụ dọn chú thích tự từ chối ghi nếu cây cú pháp khác đi. Lần chạy thử đầu của công cụ sửa chuỗi bắt được lỗi sẽ làm hỏng tên bảng SQL (`v21_orders`, `v20_stats`, `v7_settings`) → đã chặn: không chạm chuỗi chứa SQL; rà từng thay đổi bằng mắt trước khi ghi.
- Hồi quy toàn bộ: xem mục 5.

## 4. CỐ Ý KHÔNG LÀM (vì trái với "không sửa chức năng"; cần quyết định riêng)
1. **Đổi tên tệp/module có đuôi phiên bản** (`congphap_v16.js`, `items_v17.js`, `schema_v226.js`, `migrateV16.js`, ~100 tệp): quy trình `unzip -o` đè lên repo sẽ để LẠI tệp cũ cạnh tệp mới (trùng lặp, dễ nạp nhầm) nếu không xoá tay; cần danh sách `git rm`. Đồng thời tên migration/cờ cũ phải giữ để nhận diện dữ liệu cũ.
2. **Chuẩn hoá mã định danh sang số thuần** (`"1093"`…) + bộ cấp mã tập trung + bảng ánh xạ + migration database: đây là thay đổi dữ liệu người chơi (kho đồ, công pháp đã học, trang bị…). Cần thiết kế, sao lưu, migration và kiểm thử riêng.
3. **Lệnh `/xem_ma`**: phụ thuộc mục 2; bot đang ở đúng 100 lệnh slash (giới hạn Discord) nên phải gộp/hạ một lệnh khác hoặc làm lệnh tiền tố.
4. **Tài liệu lịch sử** (`BAO_CAO_V*.md`, `docs/audit_v21_3/*`, `HUONG_DAN_V11.txt`, `CAN_BANG_V16.txt`…): tên tệp là bản ghi lịch sử, giữ nguyên.
5. **Giữ nguyên có chủ đích**: nhãn phiên bản trong tên bảng/cột/khoá cờ migration (`v21_orders`, `v2243_thangioi_demoted`, `bt227_*`…), tên lệnh `doichieuv17`, biến môi trường `V17_LEGACY_BREW`, hậu tố emoji `canhgioi_14_v18` (tên emoji trên Discord), URL `discord.com/api/v10`, và ~220 chú thích còn nhắc phiên bản giữa câu (tham chiếu tương thích dữ liệu / lịch sử migration — không thể viết lại tự động mà không đoán nghĩa).
6. Python/JSON tài nguyên (`scripts/*.py`, `assets`): không chạm.

## 5. Kết quả kiểm thử
- Hồi quy toàn bộ 60 tệp test: 57 đạt ngay lần chạy đầu; `test_emoji19` và `test_realms_v18` lỗi như từ trước (thiếu ảnh nguồn đã loại khỏi zip); `test_v20` lỗi vì kiểm tra chữ `MIGRATION V20` — nhãn đã đổi thành `MIGRATION NGHỀ NGHIỆP` nên sửa dòng kiểm tra tương ứng trong test (đây là tệp duy nhất có cấu trúc khác so với bản trước), chạy lại đạt 1207/1207. Kết quả sau cùng: 58/60 đạt.
- Cú pháp: `node --check` toàn bộ tệp JS đạt. Số lệnh slash vẫn đúng 100.
- Chưa thử trên Discord thật. Các nhãn/log đã đổi chữ nên nếu bạn có công cụ ngoài đọc log theo chữ cũ (ví dụ lọc "MIGRATION V17"), cần đổi theo.
