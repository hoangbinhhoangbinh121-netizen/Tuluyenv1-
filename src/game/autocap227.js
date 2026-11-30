'use strict';
/**
 * v22.7.2 — TỰ ĐỘNG BÙ CHỈ SỐ theo chuẩn cảnh giới (cùng chuẩn với `?capchiso`).
 *  • Mỗi lần khởi động: nếu "chữ ký" bảng chuẩn khác lần đã bù trước (lần đầu, hoặc sau khi chỉnh hệ số growth227) → quét MỌI người chơi,
 *    ai có chỉ số gốc thấp hơn chuẩn của (cảnh giới, tầng) hiện tại thì được nâng lên đúng chuẩn. CHỈ NÂNG, không bao giờ hạ.
 *  • Sao lưu nhất quán (VACUUM INTO) TRƯỚC khi ghi; không sao lưu được → KHÔNG ghi gì, KHÔNG đánh dấu đã chạy (lần khởi động sau thử lại).
 *  • Tắt: biến môi trường AUTO_CAPCHISO=off (có hiệu lực ngay từ lần khởi động đầu), hoặc bot_settings `autocapchiso` = off (admin `?capchiso auto tat`). Chạy tay: `?capchiso all [xem]`.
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

/** Gọi khi khởi động. Idempotent. */
function run() {
  if (!enabled()) return { skipped: 'off' };
  const sig = signature(); const f = D.get('SELECT value FROM bot_flags WHERE key = ?', FLAG);
  if (f && f.value === sig) return { skipped: 'done' };
  const r = sweep({});
  if (r.aborted) return r;
  D.run('INSERT INTO bot_flags (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', FLAG, sig);
  return r;
}
module.exports = { run, sweep, signature, enabled, FLAG };
