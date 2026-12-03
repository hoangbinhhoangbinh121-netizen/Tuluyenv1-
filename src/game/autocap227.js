'use strict';
/**
 * TỰ ĐỘNG BÙ CHỈ SỐ theo chuẩn cảnh giới (cùng chuẩn với `?capchiso`).
 *  • Mỗi lần khởi động: nếu "chữ ký" bảng chuẩn khác lần đã bù trước (lần đầu, hoặc sau khi chỉnh hệ số growth227) → quét MỌI người chơi,
 *    ai có chỉ số gốc thấp hơn chuẩn của (cảnh giới, tầng) hiện tại thì được nâng lên đúng chuẩn. CHỈ NÂNG, không bao giờ hạ.
 *  • Sao lưu nhất quán (VACUUM INTO) TRƯỚC khi ghi; không sao lưu được → KHÔNG ghi gì, KHÔNG đánh dấu đã chạy (lần khởi động sau thử lại).
 *  • Tắt: biến môi trường AUTO_CAPCHISO=off (có hiệu lực ngay từ lần khởi động đầu), hoặc bot_settings `autocapchiso` = off (admin `?capchiso auto tat`). Chạy tay: `?capchiso all [xem]`.
 *  • Bù đột phá +0 (budotpha227): khi khởi động + mỗi 10 phút (`tick`) + ngay sau lần đột phá có chỉ số +0 (`compensateNow`); tắt: AUTO_BUDOTPHA=off hoặc `?budotpha auto tat`.
 *  • DỰNG LẠI theo cảnh giới đã đi qua (V22.8.3): MỖI lần khởi động (không chờ đổi chữ ký) + ngay sau đột phá +0 (`rebuildNow`) + lệnh `?dungla` → ai có chỉ số gốc thấp hơn chuẩn cảnh giới/tầng đang đứng thì được nâng lên đúng chuẩn
 *    (chỉ NÂNG → chạy lại không cộng trùng; phần đã bù theo nhật ký (bt227_comp) được tính vào chỉ số hiện tại nên không bị bù hai lần). Mỗi lần nâng ghi bt227_rebuild (hiện trong `?xembu`). Tắt: AUTO_DUNGLA=off hoặc `?dungla auto tat`.
 *  • Mỗi người được bù ghi 1 dòng admin_log17 (admin_id = 'AUTO', action 'capchiso').
 */
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path'); const crypto = require('node:crypto');
const D = require('../db'); const BT = require('./breakthrough227');

const FLAG = 'v2272_autocap_sig';
const stamp = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const enabled = () => { if (String(process.env.AUTO_CAPCHISO || '').toLowerCase() === 'off') return false; try { return String(require('./settings').get('autocapchiso', 'on')).toLowerCase() !== 'off'; } catch (_) { return true; } };

/** Chữ ký bảng chuẩn: đổi bất kỳ hệ số nào ảnh hưởng chuẩn thì chữ ký đổi → lần khởi động sau tự bù lại. */
function signature() { return crypto.createHash('sha1').update(BT.referenceDigest()).digest('hex').slice(0, 16); }

function backup() {
  const errs = [];
  for (const dir of [path.join(path.dirname(D.DB_PATH), 'db_backups'), path.join(os.tmpdir(), 'tiengioi_db_backups')]) {
    try {
      fs.mkdirSync(dir, { recursive: true }); const dest = path.join(dir, `tutien_PRE_V22_7_2_${stamp()}.db`);
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      D.db().exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
      if (!fs.existsSync(dest) || fs.statSync(dest).size < 1) throw new Error('file sao lưu rỗng');
      return { path: dest, errs };
    } catch (e) { errs.push(`${dir}: ${e.message}`); }
  }
  return { path: null, errs };
}

/** Quét toàn bộ người chơi. dry=true: chỉ đếm. Trả { total, need, fixed, backup, aborted?, error? }. */
function sweep({ dry = false, adminId = 'AUTO' } = {}) {
  const Cu = require('./cultivator');
  const ids = D.all('SELECT user_id FROM cultivators').map((r) => String(r.user_id));
  const todo = [];
  for (const id of ids) { const row = Cu.getCultivator(id); if (!row) continue; const pl = BT.catchUpPlan(row); if (pl && pl.any) todo.push(id); }
  const out = { total: ids.length, need: todo.length, fixed: 0, backup: null, ids: todo };
  if (dry || !todo.length) return out;
  const bk = backup();
  if (!bk.path) return { ...out, aborted: true, error: `⚠️ Không sao lưu được (${bk.errs.join(' | ')}) — CHƯA bù chỉ số cho ${todo.length} người.` };
  out.backup = bk.path;
  for (const id of todo) { try { const r = BT.catchUp(id, adminId, false); if (r.ok && r.changed) out.fixed += 1; } catch (e) { console.error(`⚠️ autocap227 ${id}:`, e.message); } }
  return out;
}

/** Bù các lần đột phá bị +0 (budotpha227). dry = chỉ đếm. Sao lưu trước khi ghi. */
function sweepBudotpha({ dry = false, adminId = 'AUTO' } = {}) {
  const BP = require('./budotpha227'); const todo = BP.usersPending().filter((id) => { const p = BP.plan(id); return p && p.any; });
  const hist = D.get('SELECT COUNT(DISTINCT user_id) AS u, COUNT(*) AS e, SUM(CASE WHEN hp_gain = 0 OR atk_gain = 0 OR def_gain = 0 OR spd_gain = 0 THEN 1 ELSE 0 END) AS z FROM bt227_log') || {};
  const out = { need: todo.length, fixed: 0, backup: null, ids: todo, scannedUsers: hist.u || 0, scannedEvents: hist.e || 0, zeroEvents: hist.z || 0 };
  if (dry || !todo.length) return out;
  const bk = backup(); if (!bk.path) return { ...out, aborted: true, error: `⚠️ Không sao lưu được (${bk.errs.join(' | ')}) — CHƯA bù đột phá cho ${todo.length} người.` };
  out.backup = bk.path;
  for (const id of todo) { try { const r = BP.apply(id, adminId, false); if (r.ok && r.changed) out.fixed += 1; } catch (e) { console.error(`⚠️ budotpha ${id}:`, e.message); } }
  return out;
}

/** Công tắc quét/bù đột phá +0 tự động (khởi động + định kỳ + ngay sau đột phá). Tắt: env AUTO_BUDOTPHA=off hoặc `?budotpha auto tat`. */
const budotphaAuto = () => { if (String(process.env.AUTO_BUDOTPHA || '').toLowerCase() === 'off') return false; try { return String(require('./settings').get('autobudotpha', 'on')).toLowerCase() !== 'off'; } catch (_) { return true; } };
const BK_FLAG = 'v2276_budotpha_last_backup'; const BK_EVERY = 6 * 3600;
/** Quét ĐỊNH KỲ (gọi từ bot.js mỗi vài phút). Sao lưu tối đa 1 lần / 6 giờ (bù chỉ NÂNG chỉ số, mỗi lần bù đều ghi bt227_comp + nhật ký admin). Trả { need, fixed } hoặc null nếu tắt/không có gì. */
function tick() {
  if (!budotphaAuto()) return null;
  const BP = require('./budotpha227'); const todo = BP.usersPending().filter((id) => { const p = BP.plan(id); return p && p.any; });
  if (!todo.length) return null;
  const nowS = Math.floor(Date.now() / 1000); const f = D.get('SELECT value FROM bot_flags WHERE key = ?', BK_FLAG); let bk = null;
  if (!f || nowS - Number(f.value || 0) >= BK_EVERY) {
    bk = backup(); if (!bk.path) return { need: todo.length, fixed: 0, aborted: true, error: `⚠️ Không sao lưu được (${bk.errs.join(' | ')}) — hoãn bù đột phá cho ${todo.length} người.` };
    D.run('INSERT INTO bot_flags (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', BK_FLAG, String(nowS));
  }
  const out = { need: todo.length, fixed: 0, backup: bk && bk.path, ids: todo };
  for (const id of todo) { try { const r = BP.apply(id, 'AUTO', false); if (r.ok && r.changed) out.fixed += 1; } catch (e) { console.error(`⚠️ budotpha ${id}:`, e.message); } }
  return out;
}
/** Bù NGAY cho 1 người (gọi sau khi đột phá mà có chỉ số +0). Im lặng nếu tắt/không cần. Trả kết quả BP.apply hoặc null. */
function compensateNow(uid) {
  if (!budotphaAuto()) return null;
  try { const r = require('./budotpha227').apply(String(uid), 'AUTO', false); return r && r.ok && r.changed ? r : null; } catch (e) { console.error(`⚠️ bù ngay ${uid}:`, e.message); return null; }
}

/** Công tắc dựng lại theo cảnh giới (khởi động + ngay sau đột phá +0). Cũng tắt khi bù theo chuẩn (autocapchiso / AUTO_CAPCHISO) tắt. */
const dunglaAuto = () => {
  if (!enabled() || String(process.env.AUTO_DUNGLA || '').toLowerCase() === 'off') return false;
  try { return String(require('./settings').get('autodungla', 'on')).toLowerCase() !== 'off'; } catch (_) { return true; }
};
/** Dựng lại NGAY cho 1 người (gọi sau đột phá +0). Im lặng nếu tắt / đã đủ chuẩn. Trả kết quả BT.catchUp hoặc null. */
function rebuildNow(uid) {
  if (!dunglaAuto()) return null;
  try { const r = BT.catchUp(String(uid), 'AUTO', false); return r && r.ok && r.changed ? r : null; } catch (e) { console.error(`⚠️ dựng lại ${uid}:`, e.message); return null; }
}

/** Gọi khi khởi động. Idempotent. */
function run() {
  // Bù đột phá +0: LUÔN quét ngay lúc khởi động (độc lập với công tắc bù theo chuẩn cảnh giới), chỉ phụ thuộc công tắc `autobudotpha`.
  let bp = null; try { bp = budotphaAuto() ? sweepBudotpha({}) : null; if (bp && bp.aborted) console.error(bp.error); } catch (e) { console.error('⚠️ bù đột phá (bot vẫn chạy):', e.message); }
  if (!enabled()) return { skipped: 'off', budotpha: bp };
  const sig = signature(); const f = D.get('SELECT value FROM bot_flags WHERE key = ?', FLAG);
  let out;
  if (f && f.value === sig) out = { skipped: 'done' };
  else { out = sweep({}); if (out.aborted) return { ...out, budotpha: bp }; D.run('INSERT INTO bot_flags (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', FLAG, sig); }
  out.budotpha = bp;
  // Dựng lại theo cảnh giới đã đi qua: chạy MỖI lần khởi động (idempotent — chỉ nâng người còn thấp hơn chuẩn, đã đủ thì không đổi gì). Bước trên (khi chữ ký đổi) đã làm xong thì bước này đếm 0.
  if (dunglaAuto()) { try { out.dungla = out.skipped ? sweep({}) : { need: 0, fixed: 0, total: out.total }; if (out.dungla.aborted) console.error(out.dungla.error); } catch (e) { console.error('⚠️ dựng lại theo cảnh giới (bot vẫn chạy):', e.message); } }
  return out;
}
module.exports = { run, sweep, sweepBudotpha, tick, compensateNow, rebuildNow, dunglaAuto, budotphaAuto, signature, enabled, FLAG };
