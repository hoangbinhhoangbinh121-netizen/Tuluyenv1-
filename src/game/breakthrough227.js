'use strict';
/**
 * TĂNG TRƯỞNG KHI ĐỘT PHÁ (nguồn DUY NHẤT tính chỉ số cộng khi đột phá).
 *
 *   plan(row, from, to, kind) → gain { hp, atk, def, spd } (chỉ số GỐC cộng vào cultivators) + parts + gainedLc …
 *   • TIỂU cảnh giới  : minor  = max(sàn tuyệt đối, tieuPct × chỉ số gốc hiện có) × thể chất × thế giới
 *   • ĐẠI cảnh giới   : minor (đúng 1 lần) + nền tảng đại cảnh giới mới + thưởng Lực Chiến (% tăng dần theo từng bậc)
 *   • CHỨNG ĐẠO       : minor + nền tảng ×CHUNGDAO.baseMult + thưởng Lực Chiến CHUNGDAO.lcPct — thay hẳn thưởng đại cảnh giới thường (không cộng chồng).
 *  dotpha.js và chungdao19.js CHỈ gọi plan() rồi ghi kết quả — không module nào tự cộng chỉ số riêng.
 *  report(before, after, plan) lấy số liệu thật từ stat21.snapshot() của hàng trước/sau giao dịch.
 */
const K = require('./constants');
const G = require('../data/growth227');
const { int } = require('../util');

const STATS = ['hp', 'atk', 'def', 'spd'];
const COL = { hp: 'hp', atk: 'atk', def: 'def_', spd: 'spd' };

const groupOf = (realmIdx) => G.GROUPS.find((g) => realmIdx >= g.from && realmIdx <= g.to) || G.GROUPS[G.GROUPS.length - 1];
const worldFactor = (wt) => G.WORLD_FACTOR[Math.max(0, Math.min(Number(wt) || 0, G.WORLD_FACTOR.length - 1))];
const physique = (row) => { const t = (K.THE_CHAT || []).find((x) => row && x.name === row.the_chat); return t ? t.mult : 1.0; };

/** Hệ số sàn tuyệt đối (nhân BASE_GAIN) của 1 cảnh giới. */
function floorK(realmIdx) {
  const g = groupOf(realmIdx); const f = g.floor;
  return f.kind === 'lin' ? f.a + f.b * Math.max(0, realmIdx) : f.a * (f.r ** Math.max(0, realmIdx - f.at));
}
/** % Lực Chiến thưởng khi bước VÀO đại cảnh giới `newRealm` (tăng dần theo từng bậc — khoảng cách giữa các đại cảnh giới càng lớn thưởng càng đậm). */
function majorPct(newRealm) { const g = groupOf(newRealm); return g.majorPct0 + g.majorStep * Math.max(0, newRealm - g.from); }

const baseOf = (row, s) => Math.max(0, Number(row && row[COL[s]]) || 0);
const capRoom = (row, s) => Math.max(0, G.STAT_CAP - baseOf(row, s));

/** Chỉ số cộng cho 1 TIỂU cảnh giới thuộc đại cảnh giới `realmIdx`. `row` có thể null (chỉ dùng sàn). Luôn ≥ 1 trừ khi đã chạm trần an toàn. */
function minorGain(row, realmIdx, worldTier = 0) {
  const g = groupOf(realmIdx); const sc = worldFactor(worldTier) * physique(row); const fk = floorK(realmIdx);
  const out = {};
  for (const s of STATS) {
    const floor = G.BASE_GAIN[s] * fk * sc;
    const rel = baseOf(row, s) * g.tieuPct * sc;
    out[s] = Math.min(capRoom(row, s), Math.max(1, int(Math.max(floor, rel))));
  }
  return out;
}

const add = (a, b) => { const o = {}; for (const s of STATS) o[s] = (a[s] || 0) + (b[s] || 0); return o; };

/**
 * Kế hoạch tăng chỉ số cho 1 bước đột phá từ `from=[r,s]` sang `to=[r,s]`.
 * kind: 'dotpha' | 'chungdao'. Trả về { major, kind, total, parts:{minor,base?,lc?}, gainedLc, pct, group, groupNew, milestone, capped }.
 */
function plan(row, from, to, kind = 'dotpha', opts = {}) {
  const wt = row ? row.world_tier : 0;
  const minor = minorGain(row, from[0], wt);
  const major = to[0] > from[0];
  const out = { major, kind: major ? kind : 'minor', from, to, worldTier: wt, group: groupOf(from[0]), groupNew: groupOf(to[0]), parts: { minor }, gainedLc: 0, pct: 0, milestone: null, capped: false };
  let total = minor;
  if (major) {
    const Cu = require('./cultivator');
    const cd = kind === 'chungdao';
    const L = Math.max(0, opts.L != null ? opts.L : Cu.calcLucChien(row));
    const pct = cd ? G.CHUNGDAO.lcPct : majorPct(to[0]);
    const gainedLc = int(L * pct); const share = int(gainedLc / 7);
    const sc = worldFactor(wt) * physique(row); const bm = cd ? G.CHUNGDAO.baseMult : 2; const fk = floorK(to[0]);
    const base = {}; const lc = {};
    for (const s of STATS) { base[s] = Math.max(1, int(G.BASE_GAIN[s] * fk * sc * bm)); lc[s] = share; }
    out.parts.base = base; out.parts.lc = lc; out.gainedLc = gainedLc; out.pct = pct; out.milestone = G.MILESTONES[to[0]] || null;
    total = add(add(minor, base), lc);
  }
  const fin = {};
  for (const s of STATS) { const room = capRoom(row, s); fin[s] = Math.min(total[s], room); if (total[s] >= room) out.capped = true; }   // `>=`: room = 0 (đã chạm trần) cũng phải báo, không im lặng +0
  out.total = fin;
  return out;
}

/** Patch cho Cu.updateCultivator từ kế hoạch (cộng vào chỉ số gốc hiện có). */
function patchFor(row, pl) {
  return { hp: row.hp + pl.total.hp, atk: row.atk + pl.total.atk, def_: row.def_ + pl.total.def, spd: row.spd + pl.total.spd };
}

/** Lực Chiến "thuần chỉ số": giữ tu vi của hàng TRƯỚC để phần tu vi tiêu hao khi đột phá không làm lệch phần tăng thật. */
function lcNeutral(after, before) { const Cu = require('./cultivator'); return Cu.calcLucChien({ ...after, tu_vi: before.tu_vi }); }

/**
 * Báo cáo SỐ LIỆU THẬT: so snapshot() trước/sau (đã gồm công pháp, pháp bảo, thể chất, rương…).
 * `before`/`after`: hàng cultivators trước/sau giao dịch.
 */
function report(before, after, pl) {
  const S = require('./stat21');
  const b = S.snapshot(before); const a = S.snapshot(after);
  const lcA = lcNeutral(after, before);
  const g = {
    hp: a.maxHp - b.maxHp, atk: a.atk - b.atk, def: a.def - b.def, spd: a.spd - b.spd, lc: lcA - b.lucChien,
  };
  return {
    before: { hp: b.maxHp, atk: b.atk, def: b.def, spd: b.spd, lc: b.lucChien }, after: { hp: a.maxHp, atk: a.atk, def: a.def, spd: a.spd, lc: lcA, lcNow: a.lucChien },
    gain: g, base: pl ? pl.total : null, plan: pl || null, snapshotOk: b.check.ok && a.check.ok,
    oldName: require('./realm').realmDisplay(before.realm_index, before.stage_index, true), newName: require('./realm').realmDisplay(after.realm_index, after.stage_index, true),
  };
}


// ---------------------------------------------------------------------------------------------------------
//  CHUẨN CHỈ SỐ THEO CẢNH GIỚI (dùng cho lệnh admin ?capchiso): chỉ số gốc của một người "đi đúng đường" từ Phàm Nhân tới (cảnh giới, tầng) hiện tại
//  — thể chất thường, không công pháp/trang bị, cộng theo CHÍNH công thức đột phá ở trên (cùng nguồn, không bảng riêng dễ lệch).
// ---------------------------------------------------------------------------------------------------------
let REF = null;
const START = { hp: 100, atk: 10, def: 10, spd: 10 };
const wtOfRealm = (r) => (r <= K.HOATHAN_REALM_IDX ? 0 : r < K.DOKIEP_REALM_IDX + 1 ? 1 : 2);
function buildReference() {
  const R = require('./realm'); const map = new Map(); const row = { the_chat: 'Phàm Thể', hp: START.hp, atk: START.atk, def_: START.def, spd: START.spd, world_tier: 0 };
  let flat = 0; let r = 0; let st = 0;
  const lcOf = () => 3 * row.atk + 2 * row.def_ + 1.5 * row.spd + 0.5 * row.hp + flat;
  map.set(0, { hp: row.hp, atk: row.atk, def: row.def_, spd: row.spd, flat });
  for (;;) {
    const nxt = R.nextStage(r, st); if (!nxt) break;
    row.world_tier = wtOfRealm(r);
    // cửa ải Chuẩn Tiên Đế Viên Mãn → Tiên Đế BẮT BUỘC đi qua Chứng Đạo (dotpha.js chặn đột phá thường) → chuẩn phải dùng thưởng Chứng Đạo.
    const CD = require('./chungdao19'); const isGate = r === CD.GATE_REALM && st === CD.GATE_STAGE;
    const pl = plan(row, [r, st], nxt, isGate ? 'chungdao' : 'dotpha', { L: lcOf() });
    row.hp += pl.total.hp; row.atk += pl.total.atk; row.def_ += pl.total.def; row.spd += pl.total.spd;
    if (nxt[0] > r && nxt[0] === K.DOKIEP_REALM_IDX) flat += K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS;
    [r, st] = nxt; map.set(r * 1000 + st, { hp: row.hp, atk: row.atk, def: row.def_, spd: row.spd, flat });
  }
  return map;
}
/** Chỉ số gốc chuẩn tại (cảnh giới, tầng); null nếu ngoài bảng. */
function referenceStats(realmIdx, stageIdx) { if (!REF) REF = buildReference(); return REF.get(realmIdx * 1000 + stageIdx) || null; }

/** Chuỗi tóm tắt toàn bảng chuẩn (dùng làm chữ ký cho autocap227). */
function referenceDigest() { if (!REF) REF = buildReference(); let s = ''; for (const [k, v] of REF) s += `${k}:${v.hp},${v.atk},${v.def},${v.spd},${v.flat};`; return s; }

/** Kế hoạch bù chỉ số cho 1 hàng cultivators (CHỈ NÂNG, không bao giờ hạ). */
function catchUpPlan(row) {
  const ref = referenceStats(row.realm_index, row.stage_index); if (!ref) return null;
  const need = {}; let any = false;
  for (const s of STATS) { const cur = baseOf(row, s); const tgt = Math.min(ref[s], G.STAT_CAP); need[s] = Math.max(0, int(tgt - cur)); if (need[s] > 0) any = true; }
  const flatNeed = Math.max(0, int(ref.flat - (Number(row.ruong_bonus_lucchien) || 0)));
  return { ref, need, flatNeed, any: any || flatNeed > 0 };
}

/** Áp dụng bù chỉ số cho 1 người chơi (admin). dry = chỉ xem trước. Trả về { ok, msg?, before, after, plan }. */
function catchUp(userId, adminId, dry = false) {
  const Cu = require('./cultivator'); const D = require('../db'); const S = require('./stat21');
  const row = Cu.getCultivator(userId); if (!row) return { ok: false, msg: 'Người này chưa tu tiên (không có hồ sơ).' };
  const pl = catchUpPlan(row); if (!pl) return { ok: false, msg: 'Cảnh giới của người này nằm ngoài bảng chuẩn.' };
  const before = S.snapshot(row);
  if (dry || !pl.any) return { ok: true, changed: false, dry, plan: pl, before, after: before, row };
  let after;
  D.transaction(() => {
    const patch = { hp: row.hp + pl.need.hp, atk: row.atk + pl.need.atk, def_: row.def_ + pl.need.def, spd: row.spd + pl.need.spd };
    if (pl.flatNeed > 0) patch.ruong_bonus_lucchien = (Number(row.ruong_bonus_lucchien) || 0) + pl.flatNeed;
    Cu.updateCultivator(userId, patch);
    const nr = Cu.getCultivator(userId); Cu.updateCultivator(userId, { cur_hp: Cu.effectiveMaxHp(nr) });
    after = S.snapshot(Cu.getCultivator(userId));
    D.run('INSERT INTO bt227_rebuild (user_id, ts, realm, stage, hp, atk, def, spd, flat, who) VALUES (?,?,?,?,?,?,?,?,?,?)', String(userId), require('../util').now(), row.realm_index, row.stage_index, pl.need.hp, pl.need.atk, pl.need.def, pl.need.spd, pl.flatNeed, String(adminId));
    try { require('./admin17').log(adminId, 'capchiso', userId, `HP+${pl.need.hp} ATK+${pl.need.atk} DEF+${pl.need.def} SPD+${pl.need.spd} flatLC+${pl.flatNeed} @${row.realm_index}/${row.stage_index}`); } catch (_) { /* nhật ký không được làm hỏng thao tác */ }
  });
  return { ok: true, changed: true, dry: false, plan: pl, before, after, row };
}

const { fmtNum } = require('../util');
const sg = (n) => `${n >= 0 ? '+' : '−'}${fmtNum(Math.abs(n))}`;

/**
 * Khối chữ "ĐỘT PHÁ THÀNH CÔNG" theo mẫu spec §7 — mọi con số lấy từ `rep` (kết quả giao dịch thật), KHÔNG có số minh họa.
 * opts: { achs:[ACH], flatLc:number }
 */
function successText(rep, opts = {}) {
  const pl = rep.plan; const L = [];
  const head = pl && pl.kind === 'chungdao' ? '👑 **CHỨNG ĐẠO THÀNH ĐẾ — ĐỘT PHÁ CẢNH GIỚI THÀNH CÔNG!**' : pl && pl.major ? '🌌 **ĐỘT PHÁ ĐẠI CẢNH GIỚI THÀNH CÔNG!**' : '🌌 **ĐỘT PHÁ CẢNH GIỚI THÀNH CÔNG!**';
  L.push(head, `Cảnh giới cũ: **${rep.oldName}**`, `Cảnh giới mới: **${rep.newName}**`, '', '📈 **Chỉ số tăng trưởng**');
  const row = (ic, nm, k) => `${ic} ${nm}: **${sg(rep.gain[k])}** (${fmtNum(rep.before[k])} → ${fmtNum(rep.after[k])})`;
  L.push(row('❤️', 'HP', 'hp'), row('⚔️', 'ATK', 'atk'), row('🛡️', 'DEF', 'def'), row('⚡', 'SPD', 'spd'), row('🔥', 'Lực Chiến', 'lc'));
  if (opts.flatLc) L.push(`   ↳ trong đó **+${fmtNum(opts.flatLc)}** là thưởng cộng thẳng khi chạm Độ Kiếp.`);
  if (pl && pl.capped) L.push(`⚠️ Chỉ số gốc đã chạm **trần an toàn (${fmtNum(G.STAT_CAP)})** nên phần tăng bị cắt bớt.`);
  if (pl && pl.major) {
    const p = pl.parts; const h = (k) => fmtNum(p[k].hp);
    L.push('', `👑 Hệ số **${pl.groupNew.name}** · thưởng Lực Chiến **+${Math.round(pl.pct * 100)}%** (HP gồm: tầng +${h('minor')} · nền tảng đại cảnh giới +${h('base')} · thưởng Lực Chiến +${h('lc')}).`);
    if (pl.milestone) L.push('', `${pl.groupNew.emoji} **CỘT MỐC ${pl.milestone.toUpperCase()}!** ${pl.groupNew.omen}`);
    if (pl.milestone && pl.groupNew.proclaim) L.push('', proclaimText(pl.groupNew));
    else L.push(`${pl.groupNew.emoji} ${pl.groupNew.omen}`);
  }
  for (const a of opts.achs || []) L.push(`🏅 Thành tựu mới: **${a.name}** — ${a.desc}`);
  L.push('', '✨ Thiên Đạo công nhận, tu vi tiến thêm một bước!');
  return L.join('\n');
}

/** Lời tuyên cáo của cột mốc (nếu nhóm có): tiêu đề + các đoạn trích dẫn + câu chốt. */
function proclaimText(g) {
  const pc = g && g.proclaim; if (!pc) return '';
  return [`**「 ${pc.title} 」**`, ...pc.lines.map((x) => `> *“${x}”*`), `**“${pc.tagline}”**`].join('\n');
}

module.exports = { proclaimText, referenceDigest, referenceStats, catchUpPlan, catchUp, successText, groupOf, worldFactor, physique, floorK, majorPct, minorGain, plan, patchFor, report, lcNeutral, STATS, GROUPS: G.GROUPS, MILESTONES: G.MILESTONES, CHUNGDAO: G.CHUNGDAO, STAT_CAP: G.STAT_CAP };
