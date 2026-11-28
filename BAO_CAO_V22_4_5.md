# BÁO CÁO V22.4.5 — LOẠI BỎ HỆ THỐNG ĐAN PHƯƠNG CŨ (đọc từ source V22.4.4)

Tên gói: `thien-tong-bot-v22_4_5.zip` (V22.4.4 đã được giao ở bước trước, nên bản gỡ Đan Phương là 22.4.5). Số slash command: 100 → **99** (gỡ `/muadanphuong`).

## 1. Chức năng đã loại bỏ
| # | Hạng mục | Cách xử lý |
|---|---|---|
| 1 | Slash `/muadanphuong` | Xoá khỏi `src/commands/dan.js` |
| 2 | Menu mua Đan Phương trong Cửa Hàng | Xoá select `danphuong` ở `src/ui/shopViews.js`; hàng Pháp Bảo dời lên hàng 2 |
| 3 | `buyDanPhuong()` | Xoá (không còn nơi nào gọi) |
| 4 | Danh sách 9 cấp Đan Phương (`DAN_PHUONG`) + tên Đan Dược xoay vòng (`_DANDUOC_NAME_PREFIX/SUFFIX`, `refreshRotatingDanduoc`, `getCurrentDanduocList`, vòng nền `danduoc_rotate`, `DANDUOC_ROTATE_SECONDS`) | Xoá khỏi `constants.json`, `dan.js`, `background.js`, `cooldowns.js` (hết gọi Gemini mỗi 5 phút cho tên đan cũ) |
| 5 | Buff tỉ lệ thành công / phẩm chất theo `dan_phuong_quality` | Xoá `phuongQ()` và 2 dòng cộng buff trong `craft17.calc()` |
| 6 | Thông báo bắt buộc mua Đan Phương | Xoá: lò đan cũ (`V17_LEGACY_BREW`), `doSudungdan`, `getDanDuocUses` không còn đòi `dan_phuong_quality` |
| 7 | Hướng dẫn / mô tả / registry | Gỡ mục `muadanphuong` khỏi `guide.json` và `GUIDE_CATEGORIES`; `/luyendan` trong hướng dẫn nay ghi "mở bảng Đan Sư"; dòng "Luyện Đan" ở trạng thái nhân vật chỉ sang Đan Sư |

## 2. Đồng bộ hệ thống Đan Sư (`craft17.calc`)
Tỉ lệ thành công = tỉ lệ gốc + kỹ thuật nghề + thành thạo + (cấp nghề vượt công thức) + Boost + **Dị Hỏa**; phẩm chất = cấp nghề + thành thạo + kỹ thuật + Boost + độ hiếm nguyên liệu + Dị Hỏa. Chỉ bỏ phần Đan Phương cũ (tối đa +8% tỉ lệ, +8% dịch phẩm chất). Không thay đổi công thức nào khác.

## 3. Được bảo toàn
- Sổ Tay Đan Phương (`so20.js`, trang "Đan Phương" của Sổ Tay), Cuộn Đan Phương Thất Truyền, học công thức vĩnh viễn (`learn20.js`), công thức hiếm/điều kiện mở khoá, EXP/thành tựu Đan Sư, Tàn Quyển Đan Phương (vật phẩm hệ mới).
- **DB**: cột `dan_phuong_quality` vẫn còn trong `cultivators` (không migration, không đọc nữa). Không đổi cấp nghề, EXP, công thức đã học, nguyên liệu, Đan Dược. **Không hoàn Linh Thạch** cho Đan Phương đã mua.
- Đan Dược cũ (cột `dan_duoc`) vẫn dùng được ("Tăng Tu Vi ngay") — nay không cần Đan Phương.
- Điểm duy nhất chạm dữ liệu người chơi: ai đang có **mẻ lò đan cũ dở** (`luyendan_start > 0`) thì khi bấm `/luyendan` lò được xoá và **hoàn lại 5 nguyên liệu** đã bỏ vào (trước đó mẻ này không còn cách thu hợp lệ vì tỉ lệ đọc từ bảng Đan Phương đã gỡ). Không mất gì.

## 4. Tệp đã sửa
`src/game/dan.js`, `src/game/craft17.js`, `src/commands/dan.js`, `src/ui/shopViews.js`, `src/ui/embeds.js`, `src/background.js`, `src/game/cooldowns.js`, `src/data/constants.json`, `src/data/guide.json`, `package.json` (22.4.5), `README.md`, `KNOWN_ISSUES.md`; mới: `scripts/test_danphuong245.js`, `BAO_CAO_V22_4_5.md`.

## 5. Kiểm thử thực tế
`test_danphuong245.js` (33 kiểm tra) PASS, bám đúng 9 mục: (1) luyện đan khi `dan_phuong_quality = 0` — bắt đầu, nhận đan, cộng EXP; (2) tỉ lệ/thời gian/phẩm chất giống hệt giữa `dan_phuong_quality` 0 và 9; (3) phân bố phẩm chất vẫn tính được; (4) Boost, cấp nghề, Dị Hỏa vẫn cộng vào `calc`; (5) học công thức bằng cuộn Thất Truyền (cuộn tiêu hao đúng 1) + Tàn Quyển vẫn dùng được; (6) dùng đan hệ mới và Đan Dược cũ không đòi Đan Phương; (7) Cửa Hàng/hướng dẫn không còn menu hay chữ mua Đan Phương; (8) registry không còn `muadanphuong`, slash ≤ 100; (9) quét toàn source không còn tham chiếu mã cũ, cột DB còn, lò đan cũ dở được hoàn nguyên liệu mà không đụng Linh Thạch.
Hồi quy toàn bộ (57 file test, `TG_STRICT_UI=1`): **55 đạt**; chỉ `test_emoji19`, `test_realms_v18` lỗi sẵn có (thiếu ảnh nguồn đã bỏ khỏi zip). Gồm test_guide225 (hướng dẫn khớp registry sau khi gỡ lệnh), test_buttons214, test_ngheviews_v17, test_v20 (học Thất Truyền), test_economy_v17.
Discord thật: **NOT TESTED** (chỉ discord.js giả lập + SQLite thật).

## 6. Lưu ý / chưa làm
1. Cột `dan_phuong_quality` còn để lại (theo yêu cầu, chưa có kế hoạch migration).
2. Thông báo trong game lịch sử cũ (đã gửi) có thể còn nhắc Đan Phương — không sửa được dữ liệu đã gửi.
3. Slash còn 99 nên có thể đưa lại 1 lệnh prefix-only lên slash nếu muốn — chưa làm vì ngoài phạm vi.
