'use strict';
/**
 * v22.5 — DỮ LIỆU THUẦN: 20 Thể Chất Biến Dị mới · 20 Đạo Căn · 10 Cộng Hưởng mới.
 * Không require game/* (tránh vòng lặp). Hiệu ứng CHỈ dùng các khoá đã có trong talent.CAPS ⇒ mọi hệ thống (tu luyện, đột phá, Đấu Pháp, Bí Cảnh,
 * Boss, Lôi Kiếp, chỉ số) vốn đã đọc `talent.bundle` sẽ nhận hiệu ứng mà KHÔNG cần sửa từng nơi, và đều bị chặn trần chung (CAPS).
 *
 * THỂ CHẤT BIẾN DỊ (20): dùng chung ô `the_chat_bien_di` với 8 biến dị cũ. Giá trị `fx` là giá trị CUỐI (đã ở Viên Mãn).
 *   cond: tcMin (phẩm Thể Chất tối thiểu, index 0–7) · realm (đại cảnh giới) · el (có ÍT NHẤT 1 hành trong danh sách) · lcMin (phẩm Linh Căn) · awaken (thức tỉnh Linh Căn)
 *   weight: trọng số xuất hiện khi Biến Dị (8 biến dị cũ: 10/mỗi). Độ hiếm: Hiếm 8 · Cực Phẩm 4 · Thần Thoại 1.5 · Tối Thượng 0.5.
 * ĐẠO CĂN (20): nhánh tiến hóa riêng của Linh Căn, lưu trong cột `dao_can` (danh sách id). Không thay đổi cách sinh Linh Căn gốc.
 *   cond: lcMin · purity · awaken · realm · el (≥1 hành) · all (đủ mọi hành) · needDao (phải có sẵn các Đạo Căn này) · needCount (đã có ≥ n Đạo Căn khác) · evo (đã Tiến Hóa Linh Căn thường)
 *   grade: A/B/C → chi phí & tỉ lệ (xem DAO_COST).   conflict: không thể sở hữu cùng lúc.
 */
const RARITY = { hiem: { name: 'Hiếm', weight: 8, icon: '🟦' }, cucpham: { name: 'Cực Phẩm', weight: 4, icon: '🟪' }, thanthoai: { name: 'Thần Thoại', weight: 1.5, icon: '🟧' }, toithuong: { name: 'Tối Thượng', weight: 0.5, icon: '🟥' } };
const tc = (id, name, role, rarity, cond, desc, fx) => ({ id, name, role, rarity, weight: RARITY[rarity].weight, minIdx: cond.tcMin, cond, desc, fx });

const THECHAT_NEW = [
  tc('tula', 'Tu La Chiến Thể', 'Công kích', 'hiem', { tcMin: 3, realm: 7, el: ['Hỏa', 'Ám', 'Hủy Diệt', 'Kim'] },
    'Chiến thể sát phạt: công kích và bạo kích dữ dội, đổi lại phòng ngự lỏng.', { atk: 0.07, crit: 0.03, critMult: 0.12, def: -0.02 }),
  tc('daiNhat', 'Đại Nhật Thần Thể', 'Hồi phục / Tu luyện', 'hiem', { tcMin: 3, realm: 7, el: ['Hỏa', 'Quang', 'Sinh Mệnh'] },
    'Dương quang bất tận: hồi sinh mệnh mạnh, hút một phần sát thương, tu luyện nhỉnh hơn.', { regen: 0.40, tu: 0.04, lifesteal: 0.02 }),
  tc('tuLoi', 'Tử Lôi Bá Thể', 'Lôi Kiếp / Bạo kích', 'hiem', { tcMin: 4, realm: 7, el: ['Lôi', 'Quang', 'Hỏa'] },
    'Thân thể hóa lôi: chống và né Lôi Kiếp rất tốt, bạo kích tăng.', { kiepDmg: 0.25, kiepDodge: 0.05, crit: 0.03, atk: 0.03 }),
  tc('chanLong', 'Chân Long Bá Thể', 'Cân bằng chiến đấu', 'cucpham', { tcMin: 5, realm: 8, el: ['Hỏa', 'Thổ', 'Kim', 'Hỗn Độn'] },
    'Long huyết bá đạo: công, thủ, sinh mệnh đều tăng và hồi phục nhanh.', { atk: 0.04, def: 0.03, hp: 0.06, regen: 0.30 }),
  tc('bachHo', 'Bạch Hổ Sát Thể', 'Xuyên giáp', 'hiem', { tcMin: 3, realm: 7, el: ['Kim', 'Phong', 'Ám'] },
    'Sát khí Bạch Hổ: xuyên giáp và công kích, thân thể kém bền.', { pierce: 0.08, atk: 0.04, crit: 0.02, hp: -0.02 }),
  tc('kimThan', 'Bất Hoại Kim Thân', 'Phòng thủ', 'hiem', { tcMin: 3, realm: 7, el: ['Kim', 'Thổ'] },
    'Thân kim cương: phòng ngự và giảm sát thương cao, di chuyển nặng nề.', { def: 0.07, dr: 0.04, dodge: -0.02 }),
  tc('nietBan', 'Niết Bàn Tiên Thể', 'Sinh tồn / Hồi sinh', 'cucpham', { tcMin: 5, realm: 8, el: ['Hỏa', 'Sinh Mệnh', 'Quang'], lcMin: 3 },
    'Niết bàn trùng sinh: hồi sinh mệnh cực nhanh, giữ tu vi khi thất bại, chống Lôi Kiếp.', { hp: 0.05, regen: 0.90, failKeep: 0.04, kiepDmg: 0.10 }),
  tc('huyenVu', 'Huyền Vũ Thánh Thể', 'Bền bỉ / Chống Lôi Kiếp', 'cucpham', { tcMin: 4, realm: 7, el: ['Thủy', 'Thổ', 'Băng'] },
    'Giáp Huyền Vũ: giảm sát thương nhận, sinh mệnh dày, chịu Lôi Kiếp tốt; sát thương thấp.', { dr: 0.05, hp: 0.06, kiepDmg: 0.15, atk: -0.02 }),
  tc('sonHai', 'Sơn Hải Trấn Thể', 'Sinh mệnh', 'hiem', { tcMin: 3, realm: 7, el: ['Thổ', 'Thủy'] },
    'Núi biển trấn thân: sinh mệnh và phòng ngự dày, hồi phục khá; chậm chạp.', { hp: 0.07, def: 0.04, regen: 0.20, dodge: -0.02 }),
  tc('thienCuong', 'Thiên Cương Hộ Thể', 'Hộ thân Lôi Kiếp', 'hiem', { tcMin: 3, realm: 7 },
    'Cương khí hộ thể (không đòi hành riêng): chống sát thương và Lôi Kiếp, né Lôi Kiếp.', { def: 0.04, dr: 0.03, kiepDmg: 0.10, kiepDodge: 0.04 }),
  tc('thaiHuHon', 'Thái Hư Thần Hồn Thể', 'Ngộ đạo', 'cucpham', { tcMin: 4, realm: 8, el: ['Thời Gian', 'Không Gian', 'Quang', 'Ám'] },
    'Thần hồn thông thái hư: dễ Ngộ đạo, hấp thu linh khí vượt trội; thân thể mỏng.', { ngo: 0.06, absorb: 0.12, bt: 0.02, hp: -0.02 }),
  tc('thienNhan', 'Thiên Nhãn Đạo Thể', 'Ngộ đạo / Cơ duyên', 'hiem', { tcMin: 3, realm: 7, el: ['Quang', 'Không Gian', 'Thời Gian'] },
    'Thiên nhãn thấu suốt: dễ ngộ, bạo kích, thu hoạch Bí Cảnh tốt.', { ngo: 0.04, crit: 0.03, dodge: 0.02, loot: 0.04 }),
  tc('voAnh', 'Vô Ảnh Linh Thể', 'Né tránh', 'hiem', { tcMin: 3, realm: 7, el: ['Phong', 'Ám', 'Không Gian'] },
    'Thân vô ảnh: né tránh cực tốt, đòn trí mạng; phòng ngự mỏng.', { dodge: 0.06, crit: 0.02, critMult: 0.08, def: -0.02 }),
  tc('kiemTam', 'Kiếm Tâm Tiên Thể', 'Kiếm tu / Xuyên giáp', 'cucpham', { tcMin: 4, realm: 8, el: ['Kim', 'Phong', 'Quang'] },
    'Kiếm tâm thông minh: công kích, xuyên giáp, bạo kích mạnh; sinh mệnh mỏng.', { atk: 0.05, pierce: 0.06, crit: 0.03, critMult: 0.10, hp: -0.02 }),
  tc('mongHuyen', 'Mộng Huyễn Linh Thể', 'Hỗ trợ / Cơ duyên', 'hiem', { tcMin: 3, realm: 7, el: ['Ám', 'Thời Gian', 'Không Gian', 'Quang'] },
    'Mộng ảo hư thực: né tránh, thu hoạch nhiều, đôi khi tu luyện nhân đôi; sát thương kém.', { dodge: 0.04, loot: 0.07, proc: 0.02, atk: -0.02 }),
  tc('honNguyen', 'Hỗn Nguyên Đạo Thể', 'Toàn diện', 'cucpham', { tcMin: 5, realm: 8, lcMin: 5 },
    'Hỗn nguyên nhất thể: mọi mặt đều nhỉnh hơn, tu luyện và hấp thu tốt (cần Linh Căn từ Dị phẩm trở lên).', { atk: 0.03, def: 0.03, hp: 0.03, tu: 0.04, absorb: 0.06 }),
  tc('vinhHang', 'Vĩnh Hằng Tiên Thể', 'Trường sinh / Tu luyện', 'thanthoai', { tcMin: 6, realm: 9, awaken: 2 },
    'Vĩnh hằng bất diệt: tu luyện nhanh, hồi phục mạnh, giữ tu vi khi thất bại.', { tu: 0.07, regen: 0.60, failKeep: 0.05, hp: 0.04 }),
  tc('nguyenSo', 'Nguyên Sơ Thánh Thể', 'Cơ duyên / Hấp thu', 'thanthoai', { tcMin: 6, realm: 9, lcMin: 5, awaken: 2 },
    'Thánh thể nguyên sơ: hấp thu, tu luyện, cơ duyên và đột phá đều tốt.', { tu: 0.05, absorb: 0.12, loot: 0.08, bt: 0.03 }),
  tc('thaiHu', 'Thái Hư Đạo Thể', 'Không gian / Thu hoạch', 'thanthoai', { tcMin: 6, realm: 9, el: ['Không Gian', 'Thời Gian', 'Hỗn Độn'] },
    'Đạo thể thái hư: né tránh, thu hoạch Bí Cảnh (cả Linh Thạch) và hấp thu vượt trội.', { dodge: 0.05, loot: 0.08, thach: 0.12, absorb: 0.08, bt: 0.02 }),
  tc('vanDao', 'Vạn Đạo Chí Tôn Thể', 'Tối thượng', 'toithuong', { tcMin: 7, realm: 10, awaken: 3 },
    'Chí tôn vạn đạo: công/thủ/sinh mệnh, tu luyện, ngộ đạo, đột phá đều nhỉnh hơn (đã cân bằng dưới trần).', { atk: 0.03, def: 0.03, hp: 0.03, tu: 0.05, ngo: 0.03, bt: 0.02 }),
];

// ------------------------------------------------------------------ ĐẠO CĂN
const DAO_COST = {   // Khai mở Đạo Căn: tiêu Thiên Bảo Linh Căn + Truyền Thừa + Linh Thạch. Thất bại: mất Linh Thạch + nửa Thiên Bảo, GIỮ Truyền Thừa, +1 vận may.
  A: { bao: 6, truyen: 2, thach: 8000000, rate: 0.30, pityStep: 0.03, pityCap: 0.30 },
  B: { bao: 9, truyen: 3, thach: 16000000, rate: 0.22, pityStep: 0.03, pityCap: 0.30 },
  C: { bao: 14, truyen: 5, thach: 35000000, rate: 0.12, pityStep: 0.03, pityCap: 0.28 },
};
const DAO_MAX = 4;   // tối đa số Đạo Căn cùng lúc
const dc = (id, name, grade, cond, desc, fx, conflict = []) => ({ id, name, grade, cond, desc, fx, conflict });
const DAO_CAN = [
  dc('phanthien', 'Phần Thiên Căn', 'A', { lcMin: 2, purity: 70, awaken: 2, realm: 6, el: ['Hỏa', 'Hủy Diệt'] },
    'Lửa đốt trời: công kích, bạo kích và sát thương bạo kích lớn; hồi phục và phòng ngự giảm.', { atk: 0.06, crit: 0.03, critMult: 0.12, regen: -0.20, def: -0.02 }, ['cuuuhanminh']),
  dc('thanhmoc', 'Thanh Mộc Trường Sinh Căn', 'A', { lcMin: 2, purity: 70, awaken: 2, realm: 6, el: ['Mộc', 'Sinh Mệnh'] },
    'Mộc khí trường sinh: sinh mệnh dày, hồi phục rất nhanh, giữ tu vi khi thất bại; sát thương nhẹ.', { hp: 0.05, regen: 0.70, failKeep: 0.03, atk: -0.02 }),
  dc('cuuuhanminh', 'Cửu U Hàn Minh Căn', 'A', { lcMin: 2, purity: 70, awaken: 2, realm: 6, el: ['Thủy', 'Băng', 'Ám'] },
    'Hàn minh cửu u: giảm sát thương nhận, chống Lôi Kiếp, phòng ngự tăng; tu luyện chậm lại một chút.', { dr: 0.05, kiepDmg: 0.10, def: 0.03, tu: -0.02 }, ['phanthien']),
  dc('tutieuloi', 'Tử Tiêu Lôi Đạo Căn', 'B', { lcMin: 5, purity: 75, awaken: 2, realm: 7, el: ['Lôi'] },
    'Lôi đạo tử tiêu: chống & né Lôi Kiếp, bạo kích tăng; sinh mệnh mỏng.', { kiepDmg: 0.25, kiepDodge: 0.06, crit: 0.02, critMult: 0.10, hp: -0.02 }),
  dc('hauthonguyen', 'Hậu Thổ Nguyên Căn', 'A', { lcMin: 2, purity: 70, awaken: 2, realm: 6, el: ['Thổ'] },
    'Đại địa nguyên căn: phòng ngự, sinh mệnh dày và hồi phục; kém né tránh.', { def: 0.05, hp: 0.06, regen: 0.25, dodge: -0.03 }),
  dc('hukhong', 'Hư Không Linh Căn', 'B', { lcMin: 7, purity: 70, awaken: 2, realm: 7, el: ['Không Gian'] },
    'Hư không xuyên thấu: né tránh, thu hoạch Bí Cảnh cả Linh Thạch lớn; thân thể mỏng.', { dodge: 0.05, loot: 0.08, thach: 0.15, hp: -0.02 }),
  dc('tuenguyet', 'Tuế Nguyệt Đạo Căn', 'B', { lcMin: 7, purity: 70, awaken: 2, realm: 7, el: ['Thời Gian'] },
    'Tuế nguyệt lưu chuyển: tu luyện, hấp thu, giữ tu vi và đột phá tốt; sát thương kém.', { tu: 0.04, bt: 0.02, failKeep: 0.04, absorb: 0.06, atk: -0.02 }),
  dc('hugioi', 'Hư Giới Nguyên Căn', 'C', { lcMin: 7, purity: 80, awaken: 3, realm: 8, el: ['Không Gian', 'Hỗn Độn'] },
    'Hư giới nguyên sơ: Ngộ đạo, hấp thu, thu hoạch và né tránh; phòng ngự thấp.', { dodge: 0.03, ngo: 0.04, absorb: 0.10, loot: 0.05, def: -0.02 }),
  dc('chuthien', 'Chu Thiên Tinh Đấu Căn', 'B', { lcMin: 5, purity: 75, awaken: 2, realm: 7, el: ['Quang', 'Ám', 'Không Gian', 'Thời Gian'] },
    'Tinh đấu chu thiên: Ngộ đạo, đột phá, bạo kích, cơ duyên; sinh mệnh mỏng.', { ngo: 0.04, bt: 0.03, crit: 0.02, loot: 0.04, hp: -0.02 }),
  dc('thaicuc', 'Thái Cực Âm Dương Căn', 'A', { lcMin: 0, purity: 60, awaken: 2, realm: 6, all: ['Thủy', 'Hỏa'] },
    'Âm dương điều hòa (cần linh căn có CẢ Thủy lẫn Hỏa): công/thủ cân bằng, hồi phục và tu luyện nhỉnh hơn.', { atk: 0.03, def: 0.03, regen: 0.30, tu: 0.03 }),
  dc('lucdao', 'Lục Đạo Luân Hồi Căn', 'C', { lcMin: 7, purity: 80, awaken: 3, realm: 8, el: ['Thời Gian', 'Hỗn Độn', 'Sinh Mệnh', 'Ám'] },
    'Lục đạo luân hồi: giữ tu vi khi thất bại, hồi phục, chống Lôi Kiếp; sát thương giảm.', { failKeep: 0.05, regen: 0.40, kiepDmg: 0.12, ngo: 0.02, atk: -0.02 }),
  dc('nhanqua', 'Nhân Quả Thiên Căn', 'B', { lcMin: 5, purity: 75, awaken: 2, realm: 7, el: ['Thời Gian', 'Ám', 'Quang', 'Hỗn Độn'] },
    'Nhân quả báo ứng: giảm sát thương nhận, né tránh, bạo kích, Ngộ đạo; sinh mệnh mỏng.', { dr: 0.03, dodge: 0.03, crit: 0.03, ngo: 0.03, hp: -0.02 }),
  dc('tichdiet', 'Tịch Diệt Đạo Căn', 'B', { lcMin: 5, purity: 75, awaken: 2, realm: 7, el: ['Hủy Diệt', 'Ám', 'Hỗn Độn'] },
    'Tịch diệt vạn vật: công kích, xuyên giáp, bạo kích khủng khiếp; mất sinh mệnh và hồi phục.', { atk: 0.07, pierce: 0.06, critMult: 0.10, hp: -0.03, regen: -0.30 }, ['vansinh']),
  dc('vansinh', 'Vạn Sinh Nguyên Căn', 'C', { lcMin: 5, purity: 80, awaken: 3, realm: 8, el: ['Sinh Mệnh', 'Mộc'], needDao: ['thanhmoc'] },
    'Vạn vật sinh sôi (cần đã có Thanh Mộc Trường Sinh Căn): sinh mệnh, hồi phục, hút máu; sát thương thấp.', { hp: 0.06, regen: 0.80, lifesteal: 0.03, tu: 0.02, atk: -0.03 }, ['tichdiet']),
  dc('thienmenh', 'Thiên Mệnh Đạo Căn', 'C', { lcMin: 7, purity: 80, awaken: 3, realm: 8, el: ['Hỗn Độn', 'Thời Gian', 'Quang'] },
    'Thiên mệnh gia thân: đột phá, thu hoạch, Ngộ đạo, đôi khi tu luyện nhân đôi; né tránh giảm.', { bt: 0.04, loot: 0.06, ngo: 0.03, proc: 0.02, dodge: -0.02 }),
  dc('nguyenso', 'Nguyên Sơ Đạo Căn', 'C', { lcMin: 8, purity: 85, awaken: 3, realm: 9, el: ['Hỗn Độn'] },
    'Nguyên sơ đạo vận: tu luyện, hấp thu, Ngộ đạo, đột phá và chút chỉ số.', { tu: 0.06, absorb: 0.10, ngo: 0.04, bt: 0.02, atk: 0.02, def: 0.02, hp: 0.02 }),
  dc('vandaoquy', 'Vạn Đạo Quy Nguyên Căn', 'C', { lcMin: 7, purity: 90, awaken: 3, realm: 9, evo: true, needCount: 2 },
    'Vạn đạo quy nguyên (cần đã Tiến Hóa Linh Căn thường và ≥ 2 Đạo Căn khác): tu luyện, đột phá, Ngộ đạo, cơ duyên.', { tu: 0.05, bt: 0.03, ngo: 0.03, loot: 0.05, atk: 0.02, def: 0.02, hp: 0.02 }),
  dc('thiendien', 'Thiên Diễn Đạo Căn', 'B', { lcMin: 7, purity: 75, awaken: 2, realm: 8, el: ['Không Gian', 'Thời Gian', 'Hỗn Độn', 'Quang'] },
    'Thiên diễn suy toán: Ngộ đạo và hấp thu rất mạnh, giảm sát thương nhẹ; sinh mệnh mỏng.', { ngo: 0.06, absorb: 0.12, bt: 0.03, dr: 0.02, hp: -0.03 }),
  dc('thamuyen', 'Vô Tận Thâm Uyên Căn', 'B', { lcMin: 5, purity: 75, awaken: 2, realm: 7, el: ['Ám', 'Hủy Diệt', 'Thủy', 'Hỗn Độn'] },
    'Thâm uyên vô tận: công kích, hút máu, bạo kích, sinh mệnh; phòng ngự yếu.', { atk: 0.05, lifesteal: 0.04, crit: 0.02, hp: 0.04, def: -0.04 }, ['chicao']),
  dc('chicao', 'Chí Cao Thiên Đạo Căn', 'C', { lcMin: 8, purity: 95, awaken: 3, realm: 9, el: ['Hỗn Độn'], needCount: 2 },
    'Chí cao thiên đạo (cần ≥ 2 Đạo Căn khác): công/thủ/sinh mệnh, tu luyện, đột phá, Ngộ đạo, nhân đôi tu vi.', { atk: 0.04, def: 0.04, hp: 0.04, tu: 0.05, bt: 0.03, ngo: 0.03, proc: 0.02 }, ['thamuyen']),
];
const DAO_ICON = { A: '🟦', B: '🟪', C: '🟥' };

// ------------------------------------------------------------------ CỘNG HƯỞNG MỚI (10) — điều kiện kiểm bằng `parts` (đủ TẤT CẢ mới kích hoạt)
// parts: variant (id Thể Chất biến dị) · dao (mọi id Đạo Căn) · el (≥1 hành) · awaken (thức tỉnh Linh Căn tối thiểu)
const RESO_NEW = [
  { id: 'huyetngucTula', name: 'Huyết Ngục Tu La Thể', parts: { variant: 'tula', el: ['Hủy Diệt'], awaken: 2 }, cond: 'Tu La Chiến Thể + Linh Căn hành Hủy Diệt (thức tỉnh ≥ Lần II)',
    desc: 'Huyết ngục mở ra: sát khí hóa máu, hút máu và bạo kích tàn bạo.', fx: { atk: 0.04, critMult: 0.10, lifesteal: 0.03, def: -0.02 } },
  { id: 'cuuchuyenNietBan', name: 'Cửu Chuyển Niết Bàn Thể', parts: { variant: 'nietBan', el: ['Sinh Mệnh'], awaken: 2 }, cond: 'Niết Bàn Tiên Thể + Linh Căn hành Sinh Mệnh (thức tỉnh ≥ Lần II)',
    desc: 'Chín lần niết bàn: sinh mệnh và hồi phục kinh người, bền trước Lôi Kiếp.', fx: { hp: 0.04, regen: 0.60, failKeep: 0.03, kiepDmg: 0.08 } },
  { id: 'thaiHuVoTuong', name: 'Thái Hư Vô Tướng Thể', parts: { variant: 'thaiHu', el: ['Không Gian'], awaken: 2 }, cond: 'Thái Hư Đạo Thể + Linh Căn hành Không Gian (thức tỉnh ≥ Lần II)',
    desc: 'Vô tướng thái hư: né tránh, thu hoạch Bí Cảnh và Linh Thạch vượt trội.', fx: { dodge: 0.04, loot: 0.06, thach: 0.15, absorb: 0.06 } },
  { id: 'vanKiem', name: 'Vạn Kiếm Quy Tông Thể', parts: { variant: 'kiemTam', el: ['Kim'], awaken: 2 }, cond: 'Kiếm Tâm Tiên Thể + Linh Căn hành Kim (thức tỉnh ≥ Lần II)',
    desc: 'Vạn kiếm quy tông: xuyên giáp và bạo kích sắc lẹm.', fx: { pierce: 0.05, atk: 0.03, crit: 0.02, critMult: 0.08 } },
  { id: 'longHoang', name: 'Long Hoàng Bất Diệt Thể', parts: { variant: 'chanLong', el: ['Hỗn Độn'], awaken: 2 }, cond: 'Chân Long Bá Thể + Linh Căn Hỗn Độn (thức tỉnh ≥ Lần II)',
    desc: 'Long hoàng bất diệt: giảm sát thương, sinh mệnh và hồi phục dày.', fx: { atk: 0.02, def: 0.02, hp: 0.03, dr: 0.03, regen: 0.40 } },
  { id: 'tuTieuPhat', name: 'Tử Tiêu Thiên Phạt Thể', parts: { variant: 'tuLoi', el: ['Lôi'], awaken: 2 }, cond: 'Tử Lôi Bá Thể + Linh Căn hành Lôi (thức tỉnh ≥ Lần II)',
    desc: 'Thiên phạt tử tiêu: lôi kiếp không còn đáng sợ, bạo kích bốc lôi.', fx: { kiepDmg: 0.15, kiepDodge: 0.05, crit: 0.03, atk: 0.02 } },
  { id: 'vanCoTruongSinh', name: 'Vạn Cổ Trường Sinh Thể', parts: { dao: ['thanhmoc', 'vansinh'] }, cond: 'Đạo Căn Thanh Mộc Trường Sinh Căn + Vạn Sinh Nguyên Căn (cả hai)',
    desc: 'Vạn cổ trường sinh: sinh mệnh, hồi phục, giữ tu vi và tu luyện.', fx: { hp: 0.04, regen: 0.60, failKeep: 0.03, tu: 0.03 } },
  { id: 'luanHoiThienMenh', name: 'Luân Hồi Thiên Mệnh Thể', parts: { dao: ['lucdao', 'thienmenh'] }, cond: 'Đạo Căn Lục Đạo Luân Hồi Căn + Thiên Mệnh Đạo Căn (cả hai)',
    desc: 'Luân hồi thiên mệnh: giữ tu vi, đột phá, Ngộ đạo, cơ duyên và né Lôi Kiếp.', fx: { failKeep: 0.04, bt: 0.03, ngo: 0.03, loot: 0.04, kiepDodge: 0.04 } },
  { id: 'hongMongNguyenThuy', name: 'Hồng Mông Nguyên Thủy Thể', parts: { variant: 'nguyenSo', dao: ['nguyenso'] }, cond: 'Nguyên Sơ Thánh Thể + Đạo Căn Nguyên Sơ Đạo Căn',
    desc: 'Hồng mông nguyên thủy: tu luyện, hấp thu, Ngộ đạo, đột phá và chút chỉ số.', fx: { tu: 0.05, absorb: 0.08, ngo: 0.03, bt: 0.02, atk: 0.01, def: 0.01, hp: 0.01 } },
  { id: 'voTuongHonNguyen', name: 'Vô Tướng Hỗn Nguyên Thể', parts: { variant: 'honNguyen', dao: ['hugioi'] }, cond: 'Hỗn Nguyên Đạo Thể + Đạo Căn Hư Giới Nguyên Căn',
    desc: 'Vô tướng hỗn nguyên: tu luyện, né tránh, hấp thu và chỉ số cân bằng.', fx: { tu: 0.03, dodge: 0.03, absorb: 0.08, atk: 0.01, def: 0.01, hp: 0.01 } },
];

module.exports = { RARITY, THECHAT_NEW, DAO_CAN, DAO_COST, DAO_MAX, DAO_ICON, RESO_NEW };
