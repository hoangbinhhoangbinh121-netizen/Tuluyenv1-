'use strict';
/**
 * Bù chỉ số cho các lần đột phá đã ghi nhận nhưng chỉ số tăng = 0 (do trần chỉ số cũ 1e13 chặn).
 *  • Nguồn: bt227_log (mỗi lần đột phá thành công đã ghi chỉ số tăng thật). Lần nào có ≥1 chỉ số tăng = 0 mà chưa bù → tính lại theo công thức đột phá hiện tại.
 *  • Chỉ bù đúng các chỉ số đã bị +0 của lần đó (chỉ số đã tăng bình thường thì không bù); mỗi lần chỉ bù MỘT lần (bt227_comp).
 *  • Mô phỏng tuần tự từ cũ tới mới (chỉ số tăng dần như thật). Không đụng tu vi, cảnh giới, tài nguyên.
 */
const D = require('../db'); const Cu = require('./cultivator'); const BT = require('./breakthrough227');
const { now } = require('../util');
const STATS = ['hp', 'atk', 'def', 'spd'];
const COL = { hp: 'hp', atk: 'atk', def: 'def_', spd: 'spd' };

/** Các lần đột phá thiếu chỉ số, chưa bù. */
function pending(uid) {
  return D.all(`SELECT l.* FROM bt227_log l LEFT JOIN bt227_comp c ON c.log_id = l.id
                WHERE l.user_id = ? AND c.log_id IS NULL AND (l.hp_gain = 0 OR l.atk_gain = 0 OR l.def_gain = 0 OR l.spd_gain = 0) ORDER BY l.id`, String(uid));
}
const gainOf = (ev, s) => Number(ev[`${s}_gain`]) || 0;

/** Kế hoạch bù (không ghi). Trả { events:[{ev, owed}], total, count } — chỉ những lần thật sự có chỉ số được bù (>0). */
function plan(uid) {
  const row = Cu.getCultivator(uid); if (!row) return null;
  const sim = { ...row }; const events = []; const total = { hp: 0, atk: 0, def: 0, spd: 0 };
  for (const ev of pending(uid)) {
    const pl = BT.plan(sim, [ev.from_realm, ev.from_stage], [ev.to_realm, ev.to_stage], ev.kind === 'chungdao' ? 'chungdao' : 'dotpha', { L: Cu.calcLucChien(sim) });
    const owed = {}; let sum = 0;
    for (const s of STATS) { owed[s] = gainOf(ev, s) === 0 ? pl.total[s] : 0; sum += owed[s]; }
    if (sum <= 0) continue;
    for (const s of STATS) { sim[COL[s]] = (Number(sim[COL[s]]) || 0) + owed[s]; total[s] += owed[s]; }
    events.push({ ev, owed });
  }
  return { row, events, total, count: events.length, any: events.length > 0 };
}

/** Áp dụng bù cho 1 người. dry = chỉ xem. */
function apply(uid, who = 'AUTO', dry = false) {
  const S = require('./stat21'); const pl = plan(uid);
  if (!pl) return { ok: false, msg: 'Người này chưa tu tiên (không có hồ sơ).' };
  const before = S.snapshot(pl.row);
  if (dry || !pl.any) return { ok: true, changed: false, dry, plan: pl, before, after: before };
  let after;
  D.transaction(() => {
    const row = Cu.getCultivator(uid);
    Cu.updateCultivator(uid, { hp: row.hp + pl.total.hp, atk: row.atk + pl.total.atk, def_: row.def_ + pl.total.def, spd: row.spd + pl.total.spd });
    Cu.updateCultivator(uid, { cur_hp: Cu.effectiveMaxHp(Cu.getCultivator(uid)) });
    const t = now();
    for (const { ev, owed } of pl.events) D.run('INSERT OR IGNORE INTO bt227_comp (log_id, user_id, ts, hp, atk, def, spd) VALUES (?,?,?,?,?,?,?)', ev.id, String(uid), t, owed.hp, owed.atk, owed.def, owed.spd);
    after = S.snapshot(Cu.getCultivator(uid));
    try { require('./admin17').log(who, 'budotpha', uid, `${pl.count} lần · HP+${pl.total.hp} ATK+${pl.total.atk} DEF+${pl.total.def} SPD+${pl.total.spd}`); } catch (_) { /* nhật ký không được làm hỏng bù */ }
  });
  return { ok: true, changed: true, dry: false, plan: pl, before, after };
}

/** Người chơi có phần bù đang chờ? (dùng cho quét toàn server). */
function usersPending() {
  return D.all(`SELECT DISTINCT l.user_id AS u FROM bt227_log l LEFT JOIN bt227_comp c ON c.log_id = l.id
                WHERE c.log_id IS NULL AND (l.hp_gain = 0 OR l.atk_gain = 0 OR l.def_gain = 0 OR l.spd_gain = 0)`).map((r) => String(r.u));
}
module.exports = { pending, plan, apply, usersPending };
