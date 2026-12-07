# BÁO CÁO V22.9.0 — Đoạt Xá · Trùng Sinh · Lục Đạo Luân Hồi

Nền: V22.8.4. Quy trình đã làm: khảo sát source → thiết kế → mô phỏng 12 tình huống → cài đặt theo thứ tự (DB, Soul, Body, Compatibility, Inheritance, Quest, Đoạt Xá, Trùng Sinh, UI, lệnh, worker) → test → hồi quy.

## 1. Nguyên tắc đã giữ (đúng đặc tả)
- Đoạt Xá chỉ đổi **thân thể trong game của chính người gọi**. Không chiếm tài khoản Discord, không xoá/chiếm nhân vật người khác, **không chuyển tài sản**. Không tạo NPC giả từ tài khoản người chơi.
- Thân thể có ID riêng (`nat_…`, `npc:…`, `imp_…`), không dùng user ID làm ID thân thể.
- Không dùng HP=0 làm "chết vĩnh viễn"; không dùng `v20_orders`.
- Không thêm lệnh slash (bot đã sát trần 100) → 4 lệnh người chơi + 1 lệnh Admin là **lệnh tiền tố** `?`/`!`.
- Emoji: chỉ Unicode (fallback), không emoji riêng cho từng NPC/thể chất.

## 2. File mới / sửa
Mới: `src/data/soulConfig2284.js` (toàn bộ số cân bằng) · `src/data/soulBodies2284.js` (19 thân thể NPC) · `src/db/schema_v2284.js` · `src/game/soul.js` · `soulBody.js` · `soulCompatibility.js` · `soulInheritance.js` · `soulQuest.js` · `soulLifecycle.js` · `src/commands/soul.js` · `src/ui/templates/soul.js` · `src/ui/soulViews.js` · `scripts/sim_soul2284.js` · `scripts/test_soul2284.js` · báo cáo này.
Sửa (chỉ thêm điểm móc, có try/catch, không đổi hành vi khi chưa dùng): `src/db/index.js` (chạy schema mới) · `src/game/talent.js` (nguồn "Linh Hồn" vào `bundle`, chung trần CAPS) · `src/game/dotpha.js` (chặn đột phá vượt trần thân thể) · `src/game/congphapV16.js` (`setEquipped` kiểm tra cảnh giới hiệu lực) · `src/background.js` (nạp danh mục + worker 5 phút) · `src/bot.js` (nạp lệnh) · `src/data/guide.json` · `CHANGELOG.md` · `package.json` (22.9.0).
**Không đổi bảng `cultivators`** hay bất kỳ bảng cũ nào.

## 3. Bảng mới (CREATE IF NOT EXISTS)
`soul_profiles` (Linh Hồn: thân hiện tại/gốc, số lần Đoạt Xá/Trùng Sinh, Ổn Định hồn, `ext_json`) · `soul_bodies` (loại native/npc/player_imprint; trạng thái available/reserved/occupied/sealed/expired; snapshot + hash) · `soul_offers` (lời mời hiến thân) · `soul_quests` (nhiệm vụ, lưu DB) · `soul_legacy` (Legacy Record + Di Sản, duy nhất theo chu kỳ) · `soul_history` (lịch sử). Chỉ mục duy nhất chặn: hai nhiệm vụ Đoạt Xá/Trùng Sinh cùng lúc trên một người, hai Di Sản cùng chu kỳ.

## 4. Kế thừa GIỚI HẠN (limited)
- **Linh Hồn giữ**: Discord ID, ID Linh Hồn, lịch sử, Di Sản, Linh Thạch, vật phẩm, Pháp Bảo, Linh Thú, Tông Môn, công pháp đã sở hữu, tiến độ tu vi.
- **Lấy từ thân thể**: chủng tộc, huyết mạch, thể chất (+ biến dị nếu đủ điều kiện `T.checkCond`, không thì ngủ yên), chỉ số thân thể × (tương thích/100), trần cảnh giới.
- **Cảnh giới**: giữ tiến độ thật; cảnh giới HIỆU LỰC = min(thật, trần). Không tự nâng/hạ. Vượt trần → không đột phá thêm + suy giảm.
- **Công pháp**: kiểm tra lại cảnh giới hiệu lực; quyển không hợp bị **tháo tạm** (không xoá, ghi `locked_tiers`), về thân gốc tự trang bị lại.
- **Bản chụp người chơi** chỉ chứa chủng tộc/huyết mạch/thể chất/cảnh giới, bị giới hạn độ trung thực (thức tỉnh ≤1, huyết mạch ≤Lv2, thể chất tầng ≤1, bỏ biến dị & tiến hóa), dùng một lần, người hiến hồi chiêu 24 giờ.

## 5. Độ tương thích (không số cứng trong giao diện)
Điểm 0–100 = Cảnh giới 40 (−4/bậc chênh) + Chủng tộc 20 + Huyết mạch 10 + Thể chất 15 (−20%/phẩm lệch) + Ổn định hồn 10 + Thuộc tính 5. Trần hiệu lực = cảnh giới thân thể + ⌊điểm/20⌋. Dưới 35 điểm hoặc hồn cao hơn trần quá 3 bậc → **bài xích** (không bắt đầu được). Suy giảm thích nghi ≤ 10% (công/thủ/sinh mệnh/tu luyện), giảm dần về 0 trong 48 giờ hoặc hoàn tất nhiệm vụ Thích Nghi (6 giờ).

## 6. API chính (`src/game/soulLifecycle.js`)
`overview` · `catalog` · `previewBody` · `startPossession` · `continueQuest` · `confirmFusion` · `cancelQuest` · `returnNative` · `finishAdaptation` · `createOffer/confirmOffer/viewOffer/acceptOffer/declineOffer/cancelOffer/offersOf` · `rebirthStatus/startRebirth/chooseVanTam/confirmRebirth/legacyOf` · `sweep`. Giao diện/lệnh chỉ gọi các hàm này.

## 7. Tích hợp
`talent.bundle` (nguồn "Linh Hồn": chỉ số thân thể, suy giảm, Di Sản — cùng trần CAPS) · `dotpha` (chặn vượt trần) · `congphapV16.setEquipped` · `race_state`/`race_history` dùng lại (không hệ chủng tộc thứ hai) · cột Thể Chất sẵn có · `stat21.snapshot` tự phản ánh qua bundle · worker `background.js`.

## 8. Kết quả mô phỏng 12 ca (`node scripts/sim_soul2284.js`, 141 kiểm tra đạt)
1 Cùng chủng tộc (tương thích 96) · 2 Khác chủng tộc (75, đổi sang huyết mạch Ma) · 3 Huyết mạch hiếm (Chiến Thần Lv2 + biến dị đủ điều kiện) · 4 Khác thể chất (Hồng Mông→Linh Thể, điểm thể chất 3/15) · 5 Cảnh giới ≫ thân thể (thân phàm nhân bị bài xích; thân khác vẫn nhập được nhưng bị trần + chặn đột phá, lệnh đột phá thật cũng bị chặn, không tốn gì) · 6 Công pháp không hợp (tháo tạm, không mất, về thân gốc tự trang bị lại) · 7 Hai người một thân thể (một người thắng nguyên tử, người kia không có nhiệm vụ rác) · 8 Người hiến rút (trước chấp nhận rút được, sau chấp nhận bị từ chối, người hiến không mất gì) · 9 Lời mời hết hạn (không nhận được, worker đánh dấu) · 10 Khởi động lại giữa Dung Hợp (nhiệm vụ trong DB, worker không tự hoàn tất, xác nhận lại → đúng 1 lần) · 11 Lỗi giao dịch (ném lỗi giữa Dung Hợp → rollback toàn bộ, thử lại thành công) · 12 Trùng Sinh sau Đoạt Xá (bị chặn khi ở thân mượn, về thân gốc rồi Trùng Sinh; xác nhận đôi không nhận đôi).

## 9. Test
- `scripts/sim_soul2284.js`: 141 kiểm tra — đạt.
- `scripts/test_soul2284.js`: 81 kiểm tra (lệnh, nút tĩnh, chủ nút, hiến thân qua nút, Trùng Sinh qua lệnh, Admin, hồi quy người chưa dùng) — đạt, với discord.js giả **có lưu dữ liệu embed/nút**.
- Hồi quy toàn bộ `scripts/test_*.js`: xem mục 11.

## 10. Quyết định thiết kế tôi tự chọn (cần bạn duyệt) & hạn chế
1. **Mọi con số cân bằng là ĐỀ XUẤT** (mở khoá Đoạt Xá = Kết Đan, Trùng Sinh = Đại Thừa — cảnh giới ≥6 chỉ có sau Phi Thăng nên Trùng Sinh là nội dung hậu kỳ; thời gian nhiệm vụ, hao Ổn Định, trần suy giảm…). Chỉnh ở `src/data/soulConfig2284.js`; riêng hai mốc mở khoá đổi nhanh bằng `?soul cauhinh unlock|rebirth <bậc>`.
2. **Thân thể NPC là MẪU**: độc quyền trong lúc giữ chỗ (nhiệm vụ), Dung Hợp xong thì trả về kho cho người khác dùng (nếu không, 19 thân thể chỉ phục vụ 19 người). Bản chụp người chơi mới là "một lần".
3. **Tiến triển riêng của thân thể mượn không mang về** (ví dụ nâng huyết mạch khi đang ở thân NPC) — giao diện có cảnh báo trước khi Dung Hợp.
4. **Trùng Sinh = "mềm"**: giữ cảnh giới, tu vi, tài sản, chủng tộc, huyết mạch; chỉ thiết lập lại Thể Chất (chọn 1 trong 3 ứng viên ngẫu nhiên hoặc giữ phẩm cấp hiện tại — luôn có lựa chọn giữ) và khắc 1 Di Sản/chu kỳ (4 loại, tối đa 3 loại có hiệu lực, nhỏ: ≤ +2%). Nếu bạn muốn Trùng Sinh "nặng" (reset cảnh giới) cần quyết định riêng về bù trừ.
5. Rủi ro nhân bản: một người có thể lập bản chụp cho nhiều người khác nhau (mỗi 24 giờ); đã giới hạn độ trung thực nhưng chưa đo tác động cân bằng thật.
6. Thân thể boss (`boss_longvuong_bichan`, `boss_matton_tamma`) có dữ liệu nhưng **khoá** (`possession_allowed:false`) cho tới khi bạn duyệt.
7. Lệnh thêm ngoài danh sách đặc tả: `?doatxa trove` (về thân gốc), `?doatxa thichnghi`, `?doatxa huy`, `?hienthan xacnhan` (bước A xác nhận), `?trungsinh tieptuc`.
8. Giới hạn kiểm thử: **chưa thử trên Discord thật**; giao diện chỉ kiểm bằng discord.js giả (nội dung embed/nút và logic nút, không kiểm bố cục thật). Chưa đo cân bằng trên dữ liệu thật.
9. Chưa làm: tích hợp thân thể từ Bí Cảnh/Boss/sự kiện (cột `source` đã có trong dữ liệu nhưng chưa có nguồn nhận thân thể; hiện tất cả thân thể hiện theo cảnh giới) · chưa móc Hồ Sơ nhân vật hiển thị "thân thể mượn" ngoài `?doatxa xem` · cảnh giới hiệu lực chưa ảnh hưởng PvP/Bí Cảnh ngoài trần đột phá, công pháp và suy giảm chỉ số.

## 11. Kết quả hồi quy (66 tệp `scripts/test_*.js`, discord.js giả, so với bản gốc V22.8.4 chạy cùng cách)
Không có tệp nào chuyển từ qua sang lỗi. Chỉ có 2 tệp (`test_emoji19`, `test_realms_v18`) từ lỗi sang qua — do bản discord.js giả dùng cho V22.9.0 có lưu dữ liệu embed/nút (hiện đúng nội dung hơn), không phải do đổi mã. Phần còn lại (UI cần discord.js thật) fail y hệt trên bản gốc. Hai bộ test mới của Linh Hồn tính riêng (141 + 81 kiểm tra).

## 12. Hiệu ứng GIF Đại Đạo Chí Tôn Cảnh (thêm trong V22.9.0)
- 12 GIF bạn gửi (512px, ~6 MB/file, 73 MB tổng) được nén còn 320px/48 màu (cảnh 11, 12 có chữ: 384px/64 màu) → `assets/daidao/dd001.gif … dd012.gif`, **~1,3 MB/file, 15,7 MB tổng** (đã so ảnh trước/sau và đọc được chữ "ĐẠI ĐẠO CHÍ TÔN CẢNH", "ĐẠI ĐẠO CHỨNG THÀNH"). Bản gốc 512px của bạn không bị sửa; nếu muốn chất lượng cao hơn có thể chép đè file 512px (dưới 8 MB vẫn gửi được).
- `src/ui/daidaoFx.js`: chiếu 12 cảnh lần lượt trên MỘT tin nhắn (sửa dần, mỗi cảnh 3–5 giây, tổng ~45 giây) rồi chuyển sang kết quả đột phá + banner như cũ. Chỉ kích hoạt khi đột phá **lần đầu bước vào Đại Đạo Chí Tôn** (cảnh giới 26), không chiếu cho tiểu cảnh giới bên trong hay cảnh giới khác. Đột phá đã lưu DB trước khi chiếu nên lỗi hiển thị/hết hạn tương tác không ảnh hưởng dữ liệu; thiếu file GIF → chỉ hiện kết quả như cũ.
- Gắn vào `/dotpha` (slash + tiền tố) và nút Đột phá trong menu nhân vật (kết quả riêng tư). Xem thử không đổi dữ liệu: `?xemdaidao`.
- Test: `scripts/test_daidaofx.js` 47 kiểm tra (điều kiện kích hoạt, 12 cảnh + kết quả, lỗi giữa chừng, thiếu file, nối dây lệnh `/dotpha`).
- Chưa thử trên Discord thật: cần xem thật xem 45 giây có hợp ý bạn không (có thể rút `ms` từng cảnh trong `daidaoFx.js`).
- Dung lượng: thêm 15,7 MB vào repo → vì giới hạn 30 MiB mỗi lần tải, **gói GIF được gửi riêng** (`gif-daidao-chiton-v22_9_0.zip`), giải nén vào thư mục bot (tạo `assets/daidao/`).


## 13. Bản V22.9.1 — Phản phệ (thêm theo yêu cầu: "1 bậc và khoá trong 1 tiếng")
- Điều kiện: Dung Hợp vào thân thể có cảnh giới CAO HƠN cảnh giới thật. Xác suất = chênh lệch bậc × 15%, tối đa 75% (**đề xuất của tôi, chưa được duyệt**; chỉnh ở `CFG.BACKLASH`).
- Hậu quả khi trúng: Dung Hợp thất bại (ở nguyên thân hiện tại, không tính lần Đoạt Xá) · hạ 1 bậc Thể Chất (về tiến độ 0, mất biến dị; Phàm Thể không hạ thêm) · khoá Đoạt Xá 1 giờ (cũng chặn nhận bản chụp) · không mất tài sản/cảnh giới/Ổn Định. Giao dịch vẫn commit (không rollback) để hình phạt có hiệu lực.
- Đang ở thân mượn: bản chụp thân gốc cũng bị hạ để hình phạt không biến mất khi `?doatxa trove`.
- Hạn chế: thân NPC luôn có yêu cầu cảnh giới cao hơn cảnh giới thân thể nên không gây phản phệ — chỉ bản chụp của người hiến cảnh giới cao hơn. Chưa thử trên Discord thật.
- Kiểm thử: `sim_soul2284` 180 kiểm tra (ca 13), `test_soul2284` 88, `test_daidaofx` 47.

## 14. Bản V22.9.2 — Đoạt Xá người chơi (theo yêu cầu: "đoạt cả người chơi, sở hữu 50% tài nguyên, đối phương không mở thì vô dụng")
**Đã đảo lại quy tắc V22.9.0** ("không chuyển tài sản giữa người chơi") theo yêu cầu của bạn, nhưng chỉ khi nạn nhân tự mở.
- Mở/đóng: `?doatxa mo` / `?doatxa dong`, mặc định ĐÓNG; cần cảnh giới ≥ mở khoá Đoạt Xá. Đóng lúc đang bị nhắm = từ chối.
- Điều kiện nhắm: nạn nhân đã mở · cùng cảnh giới hoặc thấp hơn người đoạt tối đa 2 bậc (không đoạt người cao hơn) · không đang bảo hộ/đang bị người khác nhắm · không vừa từ chối bạn trong 1 giờ · người đoạt đủ Ổn Định, hết hồi sức 6 giờ.
- Quy trình: Thí Luyện (30 phút) → Cộng Hưởng (60 phút) → Gửi báo trước. Nạn nhân có 10 phút để từ chối (DM có nút + lệnh). Hết hạn mà không từ chối ⇒ thực thi trong MỘT transaction.
- Chuyển: nạn nhân mất 50%, người đoạt nhận 50% của phần mất (25% tổng; phần còn lại hao hụt). Gồm: Linh Thạch, Linh Tinh (qua sổ cái), vật phẩm (qua Inventory Service, bỏ vật phẩm không giao dịch/nhiệm vụ/đang khoá), trang bị chưa mặc & chưa khoá (mất phẩm thấp trước, người đoạt nhận món tốt nhất trong số mất), công pháp & pháp bảo không đang trang bị (mất bậc thấp trước; người đoạt chỉ nhận bậc chưa có), mảnh công pháp.
- KHÔNG chuyển: Nguyên Bảo, cảnh giới/tu vi/chỉ số/thể chất/linh căn/chủng tộc, Linh Thú, đồ đang mặc, công pháp/pháp bảo đang dùng. **Diễn giải của tôi:** "tất cả trừ Nguyên Bảo và cảnh giới" mình hiểu là mọi tài nguyên tách rời được; những thứ gắn với tiến trình nhân vật thì giữ lại. Muốn thêm Linh Thú hay lấy cả đồ đang mặc thì báo mình.
- Sau khi bị đoạt: bảo hộ 24 giờ. Mỗi người đoạt chỉ có 1 thông báo đang chờ, mỗi nạn nhân chỉ bị 1 người nhắm tại một thời điểm (ràng buộc DB).
- Sổ: bảng `soul_plunders` (đủ dữ liệu để hoàn tác, kể cả trang bị bị huỷ). Admin: `?soul doatlog [ID]`, `?soul hoantac <mã pl_…>` (trả lại nạn nhân đủ; thu hồi từ người đoạt phần còn trong tay, báo phần thiếu).
- Rủi ro cân bằng: cho phép chuyển tài sản thật giữa người chơi nên có thể bị lạm dụng bằng nick phụ (mở Đoạt Xá cho nick phụ nhận). Các hàng rào: hao hụt 50%, hồi sức, bảo hộ, giới hạn cảnh giới, sổ + hoàn tác. Cửa hàng Nguyên Bảo (tiền thật) KHÔNG bị chạm tới. Mọi số nằm ở `CFG.PLUNDER` (data/soulConfig2284.js).
- Kiểm thử: `sim_soul2284` ca 14 (239 kiểm tra) + `test_soul2284` (113). Chưa thử trên Discord thật; DM đóng thì nạn nhân vẫn từ chối được bằng lệnh.

## 15. Bản V22.9.3 — Hướng dẫn Đoạt Xá trong game
`?huongdandoatxa` (prefix-only, slash vẫn 99/100 theo bản trước): 6 trang, số liệu lấy từ `CFG`; đã thêm vào nhóm Linh Hồn của `/huongdan`. `test_soul2284` 124 kiểm tra đạt. `test_guide225` vốn đã báo thiếu 4 lệnh cửa hàng/khoá tu luyện (khoatuluyen, tutienstore, donhang, storeadmin) từ trước — không do bản này.

## 16. Bản V22.10.0 — Đạo Hữu NPC 🤖 (theo yêu cầu: "cho bot tu luyện cùng người chơi như một player thật, tự tạo acc tự chơi cùng")
**Bạn đã chọn:** nhãn 🤖 + có trong BXH · đủ 4 kiểu tương tác (tu luyện cùng/luận đạo, kết bạn, thử sức, mua bán) · 20 NPC (admin chỉnh được).

**Cách làm**
- Mỗi NPC là một hàng thật trong `cultivators` (ID `9100000000000000000 + n`, không bao giờ trùng ID Discord) + hồ sơ ở bảng mới `npc_players`; đạo tình ở `npc_bonds`; bộ đếm ngày ở `npc_daily` (tạo trong `schema_v2284.js`, `CREATE IF NOT EXISTS`).
- Tự tu luyện: mỗi 5 phút (`background.js`) mỗi NPC nhận tu vi ≈ 3,5%/giờ × tính cách; đủ tu vi thì gọi **đúng `doDotpha`** (có Cửu Lôi Kiếp, tỉ lệ thất bại, khoá dưỡng thương như người thật). **Trần cảnh giới** mặc định 3 (Kết Đan): tới trần thì giữ ở 99% tu vi cần, không đột phá nữa ⇒ không chiếm top người thật. Bot tắt lâu: mỗi lần quét chỉ bù tối đa 6 giờ.
- Khởi đầu: 20 NPC rải đều cảnh giới 1…trần (tạo bằng chính lõi đột phá nên chỉ số đúng chuẩn).
- Tương tác (`game/daohuuNpc.js`, giao diện `ui/npcViews.js` + `ui/templates/npcFriend.js`, lệnh `commands/daohuu.js`): tu luyện cùng 1% / luận đạo 0,5% tu vi cần (chặn ở ngưỡng đột phá, ×(1+0,1×cấp đạo tình), +20% nếu là bạn, ×0,5 nếu NPC thấp hơn bạn hơn 1 đại cảnh giới) · thử sức: xác suất theo lực chiến chặn 5–95%, thắng nhận Linh Thạch qua **sổ cái**, thua không mất gì · kết bạn: cấp đạo tình ≥ 2, tốn Linh Thạch qua sổ cái, tối đa 5 · mua bán: 3 món sở trường (thương nhân 5) đổi theo tuần, bán 1,4× giá niêm yết, thu mua ≤ 1,25× ⇒ **không có vòng lời** (test kiểm trên mọi món × mọi cấp).
- Chống lạm dụng: hồi chiêu mỗi loại; trần ngày (thưởng tu vi 8, thử sức 5, mua bán 30 món); mọi thao tác ghi trong 1 transaction (lỗi ⇒ hoàn tác); không đụng Nguyên Bảo.
- Cách ly NPC khỏi hệ thống người chơi: `adminGift21.allIds` (tặng/cộng toàn server), `admin17` (tổng số người chơi), `boss.suggestedHp` (top atk), BXH có nhãn 🤖 và ẩn NPC nghỉ/khi tắt (`daohuuNpc.sqlHide`), `soulPlunder.targetCheck` chặn NPC.
- Admin: `?npc bat|tat|xem|so <n>|canggioi <n>|lamlai xacnhan|cauhinh`. Người chơi: `?daohuu`, `?huongdandaohuu`. Chỉ lệnh tiền tố (slash vẫn 99/100).

**Test:** `scripts/test_daohuu.js` — 131 kiểm tra (tạo/idempotent, ID dải riêng, tick và trần, đột phá thật, từng tương tác + hồi chiêu + trần ngày + chặn thiếu tiền, không vòng lời, BXH, loại NPC khỏi tặng-all, Đoạt Xá, lệnh, nút tĩnh + chặn người lạ + bảo trì, admin).

**Hạn chế cần biết:** chưa thử trên Discord thật (sandbox dùng discord.js giả); mọi con số là **đề xuất cân bằng** (`src/data/npcConfig.js`); NPC là dữ liệu thật trong DB nên có trong BXH (kèm 🤖) và các thống kê dùng bảng `cultivators` chưa liệt kê ở trên; chỉ số NPC đúng chuẩn game nhưng chưa có AI hội thoại — lời thoại là kịch bản theo tính cách.

## 17. Bản V22.10.1 — NPC tu luyện không giới hạn + trò chuyện Gen Z + từ điển
**Theo yêu cầu:** "cho nó tự tu luyện không giới hạn", "tích hợp zip genz vào bot NPC cách nói chuyện cải thiện, tìm kiếm từ điển bổ sung genz".

- **Không giới hạn:** mặc định bỏ trần (`npc_max_realm` trống = `khong`). Tới ải thì `ascendIfNeeded` đặt cờ ngầm (Linh Giới khi vượt Hóa Thần; Tiên Giới + Thiên Nhân Ngũ Suy + vượt Thiên Kiếp khi vào Tiên). **Dừng ở Tiên Vương Viên Mãn** vì Chứng Đạo là Đại Kiếp riêng có thông báo Đế Giả cho cả server. Tốc độ: ≈3,5%/giờ tu vi cần × hệ số tính cách ⇒ ≈1,2 ngày/tiểu cảnh giới (chưa tính đột phá hỏng): khoảng 2–3 tháng tới Hóa Thần Viên Mãn, ≥6 tháng tới Độ Kiếp Viên Mãn, ≈8 tháng tới ải Chứng Đạo (ước lượng thô). **Hệ quả:** về lâu dài NPC có thể tranh vị trí trong Thiên Kiêu Bảng với người chơi ít hoạt động; muốn chặn: `?npc canggioi <n>` hoặc `?npc so 0`.
- **Trò chuyện (gói GenZ):** áp dụng nguyên tắc của gói — hiểu ý trước khi chọn giọng; mức lóng 0–3 theo tính cách (điềm tĩnh/lạnh lùng/vui nhộn/hiền hoà/cộc cằn/thương nhân) và đạo tình; buồn → nghiêm túc, hạ lóng; ý nghĩ tự hại → lời chăm sóc, khuyên tìm người thân/hỗ trợ chuyên môn (không đùa); bị chửi → hạ nhiệt, không chửi lại; trêu → câu đối đáp nhẹ (thư viện "comeback" của gói); không bịa nghĩa/độ hot của từ; NPC tự nhận là NPC do bot điều khiển khi được hỏi; chống lặp câu.
- **Từ điển:** 103 mục. Nguồn: gói GenZ (≈45 mục), danh sách từ lóng 2025 (Kênh14, Hoàng Hà Mobile, Báo Lâm Đồng, Ngôi Sao, Tiền Phong), Vietcetera, và vài từ thông dụng (đánh dấu "thường dùng"). Không khẳng định từ nào "đang hot".
- **Hạn chế:** trả lời là **luật + kho câu có sẵn**, không phải AI sinh văn bản tự do — câu lạ sẽ nhận lời "chưa hiểu". Chưa kiểm tra trên Discord thật. Tiếng lóng đổi nhanh nên từ điển cần cập nhật định kỳ (thêm dòng vào `genzDict.js`).
- **Test:** `scripts/test_daohuu.js` 324 kiểm tra (thêm: bỏ trần/phi thăng ngầm/dừng ở ải Chứng Đạo, ý định hội thoại, an toàn, từ điển, lệnh/nút/biểu mẫu).
