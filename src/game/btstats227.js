'use strict';
/**
 * v22.7 — Thống kê đột phá · cảnh giới cao nhất từng đạt · thành tựu đột phá.
 * Mọi con số ghi vào bt227_log là SỐ LIỆU THẬT của giao dịch (lấy từ BT.report → stat21.snapshot trước/sau).
 * Thành tựu chỉ để ghi nhận/hiển thị (không kèm tài nguyên) nên không ảnh hưởng cân bằng.
 */
const D = require('../db');
const K = require('./constants');
const G = require('../data/growth227');
const { now } = require('../util');

const ACH = [
  { key: 'bt_10', name: 'Sơ Nhập Đạo Môn', desc: 'Đột phá thành công 10 lần', test: (s) => s.total >= 10 },
  { key: 'bt_50', name: 'Bước Chân Kiên Định', desc: 'Đột phá thành công 50 lần', test: (s) => s.total >= 50 },
  { key: 'bt_100', name: 'Trăm Lần Phá Cảnh', desc: 'Đột phá thành công 100 lần', test: (s) => s.total >= 100 },
  { key: 'bt_300', name: 'Nghịch Thiên Cải Mệnh', desc: 'Đột phá thành công 300 lần', test: (s) => s.total >= 300 },
  { key: 'major_1', name: 'Phá Vỡ Xiềng Xích', desc: 'Đột phá đại cảnh giới lần đầu', test: (s) => s.major >= 1 },
  { key: 'major_5', name: 'Ngũ Trọng Thiên', desc: 'Đột phá 5 đại cảnh giới', test: (s) => s.major >= 5 },
  { key: 'major_10', name: 'Thập Phương Chấn Động', desc: 'Đột phá 10 đại cảnh giới', test: (s) => s.major >= 10 },
  { key: 'major_20', name: 'Nhị Thập Tầng Trời', desc: 'Đột phá 20 đại cảnh giới', test: (s) => s.major >= 20 },
  { key: 'chungdao', name: 'Chứng Đạo Thành Đế', desc: 'Vượt 12 đạo Đế Kiếp, chứng đạo thành Đế', test: (s, ev) => ev.kind === 'chungdao' },
  ...G.GROUPS.map((g) => ({ key: `g_${g.key}`, name: `Nhập ${g.name}`, desc: `Lần đầu bước vào ${g.name}`, test: (s, ev) => ev.to >= g.from && ev.to <= g.to && ev.major })),
  ...Object.entries(G.MILESTONES).map(([r, nm]) => ({ key: `ms_${r}`, name: `Cột Mốc ${nm}`, desc: `Đạt ${nm}`, test: (s, ev) => ev.to >= Number(r) })),
];
const ACH_BY_KEY = Object.fromEntries(ACH.map((a) => [a.key, a]));

const blank = (uid) => ({ user_id: String(uid), minor_ok: 0, major_ok: 0, chungdao_ok: 0, fail_cnt: 0, kiep_fail: 0, best_realm: 0, best_stage: 0, best_at: 0, hp_total: 0, atk_total: 0, def_total: 0, spd_total: 0, lc_total: 0, first_at: 0, last_at: 0 });
const get = (uid) => D.get('SELECT * FROM bt227_stats WHERE user_id = ?', String(uid)) || blank(uid);
const history = (uid, n = 8) => D.all('SELECT * FROM bt227_log WHERE user_id = ? ORDER BY id DESC LIMIT ?', String(uid), n);
const achOf = (uid) => D.all('SELECT key, ts FROM bt227_ach WHERE user_id = ? ORDER BY ts, key', String(uid)).filter((r) => ACH_BY_KEY[r.key]);

/**
 * Ghi 1 lần đột phá THÀNH CÔNG. Gọi BÊN TRONG transaction của giao dịch đột phá.
 * rep = BT.report(...) ; kind = 'minor' | 'major' | 'chungdao'. Trả về mảng thành tựu MỚI (đối tượng ACH).
 */
function record(uid, kind, from, to, worldTier, rep, pct = 0) {
  const u = String(uid); const t = now();
  D.run('INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    u, t, kind, from[0], from[1], to[0], to[1], worldTier, rep.gain.hp, rep.gain.atk, rep.gain.def, rep.gain.spd, rep.gain.lc, pct);
  D.run('INSERT OR IGNORE INTO bt227_stats (user_id, first_at) VALUES (?, ?)', u, t);
  const s0 = get(u);
  const bestNew = to[0] * 1000 + to[1] > s0.best_realm * 1000 + s0.best_stage;
  D.run(`UPDATE bt227_stats SET minor_ok = minor_ok + ?, major_ok = major_ok + ?, chungdao_ok = chungdao_ok + ?,
           hp_total = hp_total + ?, atk_total = atk_total + ?, def_total = def_total + ?, spd_total = spd_total + ?, lc_total = lc_total + ?, last_at = ?,
           best_realm = ?, best_stage = ?, best_at = ? WHERE user_id = ?`,
    kind === 'minor' ? 1 : 0, kind === 'minor' ? 0 : 1, kind === 'chungdao' ? 1 : 0,
    rep.gain.hp, rep.gain.atk, rep.gain.def, rep.gain.spd, rep.gain.lc, t,
    bestNew ? to[0] : s0.best_realm, bestNew ? to[1] : s0.best_stage, bestNew ? t : s0.best_at, u);
  const s = get(u);
  const st = { total: s.minor_ok + s.major_ok, major: s.major_ok };
  const ev = { kind, to: to[0], major: kind !== 'minor' };
  const fresh = [];
  for (const a of ACH) {
    let ok = false; try { ok = !!a.test(st, ev); } catch (_) { ok = false; }
    if (!ok) continue;
    const r = D.run('INSERT OR IGNORE INTO bt227_ach (user_id, key, ts) VALUES (?,?,?)', u, a.key, t);
    if (r && r.changes > 0) fresh.push(a);
  }
  return fresh;
}

function recordFail(uid, kiep = false) {
  const u = String(uid);
  D.run('INSERT OR IGNORE INTO bt227_stats (user_id, first_at) VALUES (?, ?)', u, now());
  D.run('UPDATE bt227_stats SET fail_cnt = fail_cnt + 1, kiep_fail = kiep_fail + ?, last_at = ? WHERE user_id = ?', kiep ? 1 : 0, now(), u);
}

const bestName = (uid) => { const s = get(uid); return s.best_at ? require('./realm').realmDisplay(s.best_realm, s.best_stage, true) : null; };

module.exports = { ACH, ACH_BY_KEY, get, history, achOf, record, recordFail, bestName };
