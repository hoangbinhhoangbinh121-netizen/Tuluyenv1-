'use strict';
/**
 * Rương Tự Chọn Chứng Đạo v22.6 — logic thuần (giao diện ở ui/chest226Views.js).
 * Luồng: xem gói → chọn 1 gói → xác nhận → open(): trong MỘT D.transaction kiểm tra rương còn + chỗ chứa → trừ 1 rương → cộng ĐÚNG gói đã chọn → ghi chest226_log.
 * Rương chỉ bị trừ khi toàn bộ giao dịch hoàn tất (lỗi → rollback, rương còn nguyên). Mọi thao tác kho qua invsvc; ID vật phẩm lấy từ danh mục chính thức (kiểm tra lúc nạp).
 */
const D = require('../db');
const Inv = require('./invsvc');
const { I } = require('./catalog17');
const { CHEST_ID, PACKS } = require('../data/items_v226');
const { now } = require('../util');

/** Kiểm tra gói ↔ danh mục chính thức. Trả danh sách lỗi (rỗng = hợp lệ). */
function validatePacks() {
  const errs = []; const seen = new Set();
  if (!I.BY_ID[CHEST_ID]) errs.push(`Rương ${CHEST_ID} chưa có trong danh mục.`);
  for (const p of PACKS) {
    if (seen.has(p.key)) errs.push(`Gói trùng khoá: ${p.key}`); seen.add(p.key);
    if (!p.items || !Object.keys(p.items).length) errs.push(`Gói ${p.key} rỗng.`);
    for (const [id, n] of Object.entries(p.items || {})) {
      if (!I.BY_ID[id]) errs.push(`Gói ${p.key}: ID ${id} không có trong danh mục chính thức.`);
      if (!Number.isInteger(n) || n <= 0) errs.push(`Gói ${p.key}: số lượng ${id} không hợp lệ.`);
    }
  }
  return errs;
}
const packOf = (key) => PACKS.find((p) => p.key === key) || null;
const have = (uid) => Inv.qty(uid, CHEST_ID);
const packText = (p) => Inv.fmtItems(Object.entries(p.items).map(([id, qty]) => ({ id, q: 0, qty })));

/** Mở rương theo gói đã chọn. → { ok, pack, got } | { ok:false, error } */
function open(userId, packKey) {
  const uid = String(userId); const p = packOf(packKey);
  if (!p) return { ok: false, error: 'Gói không hợp lệ.' };
  const bad = validatePacks(); if (bad.length) return { ok: false, error: 'Danh sách gói đang lỗi — liên hệ Admin (rương chưa bị trừ).' };
  try {
    return D.transaction(() => {
      if (have(uid) < 1) return { ok: false, error: 'Bạn không còn **Rương Tự Chọn Chứng Đạo** (có thể đã mở ở thao tác trước).' };
      for (const [id, n] of Object.entries(p.items)) {
        const it = I.BY_ID[id]; if (Inv.qty(uid, id) + n > it.stack_limit) return { ok: false, error: `Kho không đủ chỗ chứa **${it.name}** — rương CHƯA bị trừ.` };
      }
      if (!Inv.take(uid, CHEST_ID, 1, { why: `mo ${CHEST_ID} → ${p.key}` })) return { ok: false, error: 'Không trừ được rương (đã dùng ở thao tác khác).' };
      const got = {};
      for (const [id, n] of Object.entries(p.items)) {
        const g = Inv.add(uid, id, n, { why: `ruong chung dao: ${p.key}` });
        if (g < n) throw new Error(`cộng thiếu ${id}`);         // → rollback toàn bộ (trả lại rương)
        got[id] = n;
      }
      D.run('INSERT INTO chest226_log (user_id, chest, pack, items, ts) VALUES (?,?,?,?,?)', uid, CHEST_ID, p.key, JSON.stringify(got), now());
      return { ok: true, pack: p, got };
    });
  } catch (e) { console.error('⚠️ mở Rương Chứng Đạo:', e.message); return { ok: false, error: 'Có lỗi khi trao thưởng — **rương không bị trừ**, hãy thử lại.' }; }
}
const logOf = (userId, n = 10) => D.all('SELECT * FROM chest226_log WHERE user_id = ? ORDER BY id DESC LIMIT ?', String(userId), n);

module.exports = { CHEST_ID, PACKS, validatePacks, packOf, have, packText, open, logOf };
