'use strict';
/**
 * INHERITANCE ENGINE — kế thừa GIỚI HẠN khi Đoạt Xá (quyết định thiết kế: limited). Một nơi duy nhất quyết định cái gì GIỮ / cái gì ĐỔI.
 *   LINH HỒN GIỮ NGUYÊN (không bao giờ bị chạm): Discord ID, soul ID, lịch sử, Di Sản, Linh Thạch, vật phẩm, Pháp Bảo, Linh Thú, Tông Môn, công pháp ĐÃ SỞ HỮU, tiến độ tu vi.
 *   LẤY TỪ THÂN THỂ: chủng tộc, huyết mạch, thể chất (+ biến dị nếu đủ điều kiện), chỉ số thân thể (× tương thích), trần cảnh giới hiệu lực.
 *   CẢNH GIỚI: Linh Hồn giữ tiến độ thật; cảnh giới HIỆU LỰC bị giới hạn bởi trần (cap_realm). Không tự nâng, không tự hạ.
 *   CÔNG PHÁP: được kiểm tra lại; quyển vượt cảnh giới hiệu lực bị THÁO TẠM (khoá), KHÔNG xoá — trở lại thân thể phù hợp sẽ được trang bị lại.
 * Tài sản KHÔNG BAO GIỜ tự chuyển giữa người chơi: bản chụp thân thể chỉ chứa chủng tộc/thể chất/cảnh giới, không chứa tài sản.
 */
const CFG = require('../data/soulConfig2284');
const Soul = require('./soul');
const Cu = require('./cultivator');
const K = require('./constants');
const { now: nowSec } = require('../util');

const KEPT = ['Discord ID', 'ID Linh Hồn', 'Lịch sử & Di Sản', 'Linh Thạch / vật phẩm', 'Pháp Bảo', 'Linh Thú', 'Tông Môn', 'Công pháp đã sở hữu', 'Tiến độ tu vi'];
const FROM_BODY = ['Chủng tộc', 'Huyết mạch', 'Thể chất', 'Chỉ số thân thể', 'Trần cảnh giới hiệu lực'];

/** Phần ext_json mới cho Linh Hồn sau khi nhập thân thể `snap` với kết quả tương thích `compat`. Thuần hàm. */
function buildExt(snap, compat, t = nowSec()) {
  const loss = Math.max(0, 100 - compat.score) / 100;               // càng kém hợp càng suy giảm lâu & nặng
  const pen = Math.min(CFG.PENALTY_MAX, CFG.PENALTY_MAX * (0.25 + loss));
  return {
    compat: compat.score, cap_realm: compat.capRealm, body_fx: { ...(snap.body_fx || {}) },
    adapt_pen: pen, adapt_from: t, adapt_until: t + CFG.ADAPT_SEC,
  };
}
/** Ext khi TRỞ VỀ thân thể gốc: không trần, không chỉ số thân thể, không suy giảm. */
const nativeExt = () => ({ compat: undefined, cap_realm: undefined, body_fx: undefined, adapt_pen: undefined, adapt_from: undefined, adapt_until: undefined });

const unmetBooks = (row, cap) => {
  const CP = require('./congphapV16'); const out = [];
  for (const t of Cu.equippedCongphapTiers(row)) { const b = CP.book(t); if (!b || (row.world_tier || 0) > (b.require_world || 0)) continue; const eff = Math.min(row.realm_index || 0, cap == null ? 99 : cap); if ((b.require_realm || 0) > eff) out.push(t); }
  return out;
};
/** Tháo TẠM các công pháp vượt cảnh giới hiệu lực; ghi vào ext.locked_tiers. Gọi sau khi ext.cap_realm đã lưu. Trả danh sách bậc bị khoá. */
function lockCongphap(userId) {
  const row = Cu.getCultivator(userId); if (!row) return [];
  const cap = Soul.capRealmOf(userId); const bad = unmetBooks(row, cap);
  const prev = (Soul.extOf(Soul.getSoulProfile(userId)).locked_tiers) || [];
  if (!bad.length) return prev;
  const cur = Cu.equippedCongphapTiers(row); const CP = require('./congphapV16');
  const keep = cur.filter((t) => !bad.includes(t));
  CP.setEquipped(userId, keep);   // saveSlots — công pháp vẫn nằm trong cong_phap_owned
  const locked = [...new Set([...prev, ...bad])]; Soul.saveExt(userId, { locked_tiers: locked }); return locked;
}
/** Trang bị lại công pháp đã khoá nếu giờ đủ điều kiện và còn ô trống. Trả danh sách đã trang bị lại. */
function restoreCongphap(userId) {
  const p = Soul.getSoulProfile(userId); if (!p) return [];
  const locked = (Soul.extOf(p).locked_tiers) || []; if (!locked.length) return [];
  const row = Cu.getCultivator(userId); const CP = require('./congphapV16'); const cap = Soul.capRealmOf(userId);
  const cur = Cu.equippedCongphapTiers(row); const own = Cu.ownedCongphapTiers(row); const back = []; const still = [];
  for (const t of locked) {
    const b = CP.book(t); const eff = Math.min(row.realm_index || 0, cap == null ? 99 : cap);
    if (b && own.has(t) && ((row.world_tier || 0) > (b.require_world || 0) || (b.require_realm || 0) <= eff) && cur.length + back.length < K.CONGPHAP_MAX_EQUIP_SLOTS) back.push(t); else if (own.has(t)) still.push(t);
  }
  if (back.length) CP.setEquipped(userId, [...cur, ...back]);
  Soul.saveExt(userId, { locked_tiers: still.length ? still : undefined }); return back;
}
module.exports = { KEPT, FROM_BODY, buildExt, nativeExt, lockCongphap, restoreCongphap, unmetBooks };
