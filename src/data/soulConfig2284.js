'use strict';
/**
 * CẤU HÌNH CÂN BẰNG — ĐOẠT XÁ · TRÙNG SINH · LỤC ĐẠO LUÂN HỒI (một nguồn duy nhất; logic không chứa số).
 * Mọi con số ở đây là ĐỀ XUẤT đã chạy mô phỏng (scripts/sim_soul2284.js), CHƯA được người thiết kế duyệt — chỉnh bằng sửa file này
 * (một số mốc có thể ghi đè lúc chạy bằng `?soul cauhinh`: soul_unlock_realm, soul_rebirth_realm, soul).
 */
const HOUR = 3600;
module.exports = {
  VERSION: 1,
  // ---- mở khoá (chỉ số cảnh giới: 0 Phàm Nhân … 3 Kết Đan … 8 Đại Thừa …)
  UNLOCK_REALM: 3,            // Đoạt Xá: từ Kết Đan
  REBIRTH_REALM: 8,           // Trùng Sinh: từ Đại Thừa
  REBIRTH_COOLDOWN_SEC: 7 * 24 * HOUR,
  OFFER_TTL_SEC: 24 * HOUR,   // lời mời hiến thân hết hạn sau 24 giờ
  QUEST_TTL_SEC: 3 * 24 * HOUR, // nhiệm vụ Đoạt Xá/Trùng Sinh hết hạn nếu bỏ dở
  RESERVE_TTL_SEC: 3 * 24 * HOUR,
  IMPRINT_COOLDOWN_SEC: 24 * HOUR,   // một người hiến thân tối đa 1 bản chụp mới / 24 giờ (chống nhân bản)
  // ---- bản chụp thân thể người chơi: độ trung thực (chống nhân bản trọn vẹn thân thể mạnh)
  IMPRINT_MAX_AWAKEN: 1, IMPRINT_MAX_BLOODLINE_LV: 2, IMPRINT_MAX_TC_STAGE: 1, IMPRINT_KEEP_VARIANT: false, IMPRINT_KEEP_EVOLVED: false,
  // ---- Linh Hồn
  STABILITY_MAX: 100, STABILITY_REGEN_PER_HOUR: 2, STABILITY_COST_FACTOR: 0.15,   // dung hợp tốn (100−tương thích)×0.15 ổn định
  MIN_STABILITY_TO_START: 30,
  // ---- tương thích (tổng 100): trọng số từng yếu tố
  COMPAT: { realm: 40, race: 20, bloodline: 10, theChat: 15, stability: 10, tag: 5, realmGapStep: 4, minScore: 35, capPerScore: 20, warnBelow: 55, maxOverload: 3 },   // maxOverload: Linh Hồn không được cao hơn trần cảnh giới của thân thể quá 3 bậc (thân thể quá nhỏ so với hồn → bài xích)
  // ---- hậu quả
  // PHẢN PHỆ (chốt theo yêu cầu): Dung Hợp vào thân thể có cảnh giới CAO HƠN Linh Hồn → có xác suất bị phản phệ.
  // Phản phệ: Dung Hợp thất bại (không đổi sang thân thể đó, ở nguyên thân hiện tại) · hạ Thể Chất 1 bậc · khoá Đoạt Xá 1 giờ.
  // Xác suất = chênh lệch cảnh giới × chancePerGap, tối đa chanceMax. (Hai số xác suất là ĐỀ XUẤT — chưa được duyệt.)
  BACKLASH: { chancePerGap: 0.15, chanceMax: 0.75, lockSec: 3600, tcDrop: 1 },
  // ĐOẠT XÁ NGƯỜI CHƠI (chốt theo yêu cầu): chỉ đoạt người ĐÃ BẬT MỞ; có báo trước + quyền từ chối; nạn nhân mất loseRate, người đoạt nhận gainRate của PHẦN MẤT (phần còn lại hao hụt).
  // Không chuyển: Nguyên Bảo, cảnh giới/thể chất/linh căn/chỉ số, Linh Thú, vật phẩm nhiệm vụ/không giao dịch được, đồ đang mặc/khoá. Các số là ĐỀ XUẤT.
  PLUNDER: { loseRate: 0.5, gainRate: 0.5, noticeSec: 10 * 60, immuneSec: 24 * HOUR, attackerCdSec: 6 * HOUR, declineCdSec: 1 * HOUR, maxLower: 2, maxHigher: 0, stabilityCost: 15 },
  PENALTY_MAX: 0.10,          // suy giảm hiệu lực tối đa (công/thủ/sinh mệnh/tu luyện) = trần sàn của talent.bundle
  OVERLOAD_PENALTY: 0.04,     // cộng thêm khi cảnh giới thật CAO hơn trần cảnh giới của thân thể
  ADAPT_SEC: 48 * HOUR,       // thời gian ổn định thân thể: suy giảm giảm dần về 0
  ADAPT_QUEST_SEC: 6 * HOUR,  // nhiệm vụ "thích nghi" hoàn thành sớm → hết suy giảm ngay
  BODY_STAT_SCALE: 1.0,       // chỉ số thân thể NPC nhân với (tương thích/100)×scale
  // ---- nhiệm vụ: danh sách mục tiêu theo giai đoạn. kind: wait(sec) | stability(min) | pvp_win(n) | breakthrough(n)
  QUEST: {
    possession: [
      { stage: 'thi_luyen', name: 'Thí Luyện Linh Hồn', goals: [{ kind: 'wait', v: 30 * 60 }, { kind: 'stability', v: 30 }] },
      { stage: 'cong_huong', name: 'Cộng Hưởng', goals: [{ kind: 'wait', v: 60 * 60 }] },
      { stage: 'dung_hop', name: 'Dung Hợp', goals: [] },   // chờ xác nhận bằng nút
    ],
    rebirth: [
      { stage: 'hoi_co', name: 'Hồi Cố Nhân Sinh', goals: [] },
      { stage: 'van_tam', name: 'Vấn Tâm', goals: [{ kind: 'wait', v: 30 * 60 }] },
      { stage: 'nghiep_qua', name: 'Nghiệp Quả', goals: [{ kind: 'wait', v: 60 * 60 }] },
      { stage: 'luc_dao', name: 'Lục Đạo Chuyển Sinh', goals: [] },
    ],
    adaptation: [{ stage: 'thich_nghi', name: 'Thích Nghi Thân Thể', goals: [{ kind: 'wait', v: 6 * HOUR }] }],
  },
  // ---- Trùng Sinh
  REBIRTH_CANDIDATES: 3,
  REBIRTH_TC_WEIGHTS: [40, 28, 16, 9, 4, 2, 0.8, 0.2],   // trọng số phẩm cấp Thể Chất (chỉ số 0..7)
  REBIRTH_FLOOR_PER_CYCLES: 2, REBIRTH_FLOOR_MAX: 3,     // mỗi 2 lần trùng sinh nâng sàn phẩm cấp thêm 1 (tối đa +3)
  LEGACY_MAX_PERKS: 3,
  // Di Sản chọn khi Vấn Tâm (1 lựa chọn/lần). fx dùng khoá của talent.CAPS và chịu chung trần.
  PERKS: {
    ky_uc_dao_canh: { name: 'Ký Ức Đạo Cảnh', desc: 'Nhớ lại đường tu: tu luyện nhanh hơn một chút.', fx: { tu: 0.02 } },
    than_hon_ben: { name: 'Thần Hồn Bền Bỉ', desc: 'Hồn lực vững: sinh mệnh và phòng ngự nhỉnh hơn.', fx: { hp: 0.015, def: 0.015 } },
    nghiep_luc: { name: 'Nghiệp Lực Tích Tụ', desc: 'Nghiệp lực hóa sức mạnh: công kích nhỉnh hơn.', fx: { atk: 0.02 } },
    ngo_dao: { name: 'Ngộ Đạo Tiền Kiếp', desc: 'Kinh nghiệm tiền kiếp: tỉ lệ ngộ đạo và đột phá nhỉnh hơn.', fx: { ngo: 0.015, bt: 0.01 } },
  },
};
