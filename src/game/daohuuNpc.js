'use strict';
/**
 * ĐẠO HỮU NPC 🤖 — các "người chơi giả" do bot tự tạo và tự tu luyện cùng người chơi thật.
 *  • Mỗi NPC là MỘT HÀNG THẬT trong `cultivators` (ID dành riêng, không bao giờ trùng ID Discord) + hồ sơ trong `npc_players`.
 *  • NPC tu luyện bằng ĐÚNG lõi đột phá của game (`doDotpha`) nhưng có TRẦN cảnh giới (mặc định Kết Đan) ⇒ không bao giờ chiếm chỗ người chơi thật ở top.
 *  • Tương tác với người chơi: tu luyện cùng · luận đạo · thử sức · kết bạn · mua bán nhỏ. Mọi phần thưởng đều có hồi chiêu + trần theo ngày.
 *  • Tiền đi qua sổ cái (Ledger), vật phẩm qua Inventory Service. KHÔNG đụng Nguyên Bảo. NPC không bao giờ là mục tiêu Đoạt Xá (không có Linh Hồn "mở").
 * Mọi hàm đồng bộ; thao tác ghi nằm trong D.transaction (ném lỗi ⇒ hoàn tác).
 */
const D = require('../db');
const Cu = require('./cultivator');
const R = require('./realm');
const ST = require('./settings');
const Ledger = require('./ledger');
const Inv = require('./invsvc');
const { CFG, PERSONAS } = require('../data/npcConfig');
const { now } = require('../util');
const K = require('./constants');
const Talk = require('./npcTalk');

let rng = Math.random;
const setRng = (f) => { rng = typeof f === 'function' ? f : Math.random; };
const pick = (a) => a[Math.min(a.length - 1, Math.floor(rng() * a.length))];
const numSetting = (key, def) => { const raw = ST.get(key, ''); const v = Number(raw); return raw !== '' && Number.isFinite(v) ? v : def; };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const sid = (x) => String(x);
const BASE = BigInt(CFG.ID_BASE);

// ---------------------------------------------------------------- cấu hình / công tắc
const enabled = () => String(ST.get('npc', 'on')) !== 'off';
const setEnabled = (on) => ST.set('npc', on ? 'on' : 'off');
const targetCount = () => clamp(Math.floor(numSetting('npc_count', CFG.COUNT)), 0, 60);
/** Trần cảnh giới NPC: KHÔNG GIỚI HẠN theo mặc định (đỉnh = cảnh giới cuối; NPC tự "Phi Thăng" khi tới ải và dừng trước ải Chứng Đạo — xem `ascendIfNeeded`). `?npc canggioi <n>` đặt trần, `?npc canggioi khong` bỏ trần. */
const capSetting = () => { const raw = String(ST.get('npc_max_realm', '')).trim(); if (raw === '' || raw === 'khong') return null; const v = Number(raw); return Number.isFinite(v) ? clamp(Math.floor(v), 0, K.MAX_REALM_IDX) : null; };
const unlimited = () => capSetting() === null;
const maxRealm = () => (unlimited() ? K.MAX_REALM_IDX : capSetting());
const idOf = (i) => (BASE + BigInt(i)).toString();
function isNpcId(uid) { try { const v = BigInt(sid(uid)); return v >= BASE && v < BASE + 1000000n; } catch (_) { return false; } }

const profile = (uid) => D.get('SELECT * FROM npc_players WHERE user_id = ?', sid(uid));
const isNpc = (uid) => isNpcId(uid) && !!profile(uid);
const labelOf = (uid) => { const p = isNpcId(uid) ? profile(uid) : null; return p ? `${CFG.LABEL} ${p.name}` : null; };
const activeNpcs = () => D.all('SELECT * FROM npc_players WHERE active = 1 ORDER BY idx');
const allNpcs = () => D.all('SELECT * FROM npc_players ORDER BY idx');
const line = (npc, kind, level = 0, userKey = '') => Talk.pickLine(npc, kind, level, userKey);
/** Đoạn SQL ` AND CAST(col AS TEXT) NOT IN (...)` ẩn NPC khỏi bảng xếp hạng: tắt tính năng ⇒ ẩn mọi NPC; còn bật ⇒ chỉ ẩn NPC không còn hoạt động. */
function sqlHide(col) {
  const where = enabled() ? 'active = 0' : '1 = 1';
  return ` AND CAST(${col} AS TEXT) NOT IN (SELECT user_id FROM npc_players WHERE ${where})`;
}

// ---------------------------------------------------------------- tạo / tiến triển NPC
const fullHp = (id) => { try { const r = Cu.getCultivator(id); if (r) Cu.updateCultivator(id, { cur_hp: Cu.effectiveMaxHp(r), last_hp_regen: now() }); } catch (_) { /* không chặn */ } };
const breakToNext = (id) => {   // đặt đủ tu vi + gỡ khoá rồi đột phá bằng lõi thật; trả true nếu đổi cảnh giới/tiểu cảnh giới
  const before = Cu.getCultivator(id); if (!before) return false;
  const req = R.tuViRequiredFor(before);
  Cu.updateCultivator(id, { tu_vi: Math.max(before.tu_vi, req), last_dotpha_fail: 0 });
  fullHp(id);
  const { doDotpha } = require('./dotpha'); doDotpha(id);
  const a = Cu.getCultivator(id); return a.realm_index !== before.realm_index || a.stage_index !== before.stage_index;
};
function fastForward(id, targetRealm, extra) {   // lên tới đại cảnh giới `targetRealm` rồi thêm `extra` tiểu cảnh giới (không vượt trần)
  let guard = 0; const stop = Math.min(targetRealm, maxRealm());
  const more = (r) => { const nxt = R.nextStage(r.realm_index, r.stage_index); return nxt && nxt[0] <= stop; };
  for (let r = Cu.getCultivator(id); r.realm_index < stop && guard++ < 400; r = Cu.getCultivator(id)) { if (!more(r)) break; breakToNext(id); }
  for (let k = 0, r = Cu.getCultivator(id); k < extra && guard++ < 400; r = Cu.getCultivator(id)) { if (!more(r)) break; if (breakToNext(id)) k += 1; }
  try { require('./autocap227').rebuildNow(id); } catch (_) { /* chỉ số gốc dựng lại — không chặn */ }
  const r = Cu.getCultivator(id); if (r) Cu.updateCultivator(id, { tu_vi: 0, last_dotpha_fail: 0 }); fullHp(id);
  return Cu.getCultivator(id);
}
function personaFor(i) {
  const p = PERSONAS[i % PERSONAS.length]; const round = Math.floor(i / PERSONAS.length);
  return round ? { ...p, name: `${p.name} ${['II', 'III', 'IV', 'V'][round - 1] || round + 1}` } : p;
}
/** Bảo đảm có đủ `npc_count` NPC hoạt động. Idempotent: chạy lại không tạo trùng. Trả { created, active }. */
function seed() {
  const want = targetCount(); let created = 0;
  for (let i = 0; i < want; i += 1) {
    const id = idOf(i); const p = personaFor(i);
    const have = profile(id);
    if (!have) {
      D.transaction(() => {
        if (!Cu.getCultivator(id)) Cu.createCultivator(id);
        D.run('INSERT INTO npc_players (user_id, idx, name, title, tone, rate, born_at, last_tick, active) VALUES (?,?,?,?,?,?,?,?,1)', id, i, p.name, p.title, p.tone, p.rate, now(), now());
      });
      const sc = Math.min(maxRealm(), CFG.SEED_MAX_REALM); fastForward(id, sc < 1 ? 0 : 1 + Math.floor((i * sc) / Math.max(1, want)), (i * 5) % 6);   // rải cảnh giới khởi đầu từ Luyện Khí (cảnh giới 1) tới trần cho tự nhiên
      created += 1;
    } else if (!have.active) D.run('UPDATE npc_players SET active = 1, last_tick = ? WHERE user_id = ?', now(), id);
  }
  D.run('UPDATE npc_players SET active = 0 WHERE idx >= ?', want);
  return { created, active: D.get('SELECT COUNT(*) AS n FROM npc_players WHERE active = 1').n };
}
/** Ải Chứng Đạo (Tiên Vương Viên Mãn → Tiên Đế) cần một cuộc Đại Kiếp riêng và có thông báo Đế Giả cho cả server ⇒ NPC dừng trước ải này. */
const atChungDaoGate = (row) => { try { const C = require('./chungdao19'); return row.realm_index === C.GATE_REALM && row.stage_index === C.GATE_STAGE; } catch (_) { return false; } };
/** NPC "phi thăng" ngầm khi tới ải: vượt Hóa Thần Viên Mãn → Linh Giới; vào Tiên → Tiên Giới + qua Thiên Nhân Ngũ Suy. Chỉ đặt cờ trạng thái (không thông báo, không thưởng, không đụng người thật). */
function ascendIfNeeded(id, row, nxt) {
  const target = Math.max(row.realm_index, nxt ? nxt[0] : row.realm_index); const patch = {};
  if (target > K.HOATHAN_REALM_IDX && row.world_tier < 1) patch.world_tier = 1;
  if (target >= K.TIEN_START_IDX || row.realm_index >= K.TIEN_START_IDX) {
    if (row.world_tier < 2) patch.world_tier = 2;
    if (!row.thiennhanngusuy_passed) Object.assign(patch, { thiennhanngusuy_passed: 1, ngusuy_stage: 5 });
    if (!row.vuot_thienkiep) patch.vuot_thienkiep = 1;
  }
  if (Object.keys(patch).length) Cu.updateCultivator(id, patch);
}
/** Mỗi lần quét: NPC nhận tu vi theo thời gian trôi; đủ tu vi thì đột phá bằng lõi thật; tới trần cảnh giới thì dừng ở ~99% tu vi cần. */
function tick() {
  if (!enabled()) return { moved: 0, advanced: 0 };
  const cap = maxRealm(); const t = now(); let moved = 0; let advanced = 0;
  for (const p of activeNpcs()) {
    try {
      const el = Math.min(Math.max(0, t - (p.last_tick || t)), CFG.TICK_MAX_HOURS * 3600) / 3600;
      D.run('UPDATE npc_players SET last_tick = ? WHERE user_id = ?', t, p.user_id);
      let row = Cu.getCultivator(p.user_id); if (!row) continue;
      const nxt = R.nextStage(row.realm_index, row.stage_index);
      const held = !nxt || nxt[0] > cap || atChungDaoGate(row);
      if (!held) { ascendIfNeeded(p.user_id, row, nxt); row = Cu.getCultivator(p.user_id); }
      const req = R.tuViRequiredFor(row);
      const gain = Math.floor(el * CFG.HOUR_PCT * req * p.rate);
      const tuVi = held ? Math.min(row.tu_vi + gain, Math.floor(req * 0.99)) : row.tu_vi + gain;
      if (tuVi !== row.tu_vi) { Cu.updateCultivator(p.user_id, { tu_vi: tuVi }); moved += 1; }
      if (!held && tuVi >= req) {
        fullHp(p.user_id);
        const before = Cu.getCultivator(p.user_id);
        require('./dotpha').doDotpha(p.user_id);
        const after = Cu.getCultivator(p.user_id);
        if (after.realm_index !== before.realm_index || after.stage_index !== before.stage_index) advanced += 1;
      }
    } catch (e) { console.error(`⚠️ npc_tick ${p.user_id}:`, e.message); }
  }
  return { moved, advanced };
}
/** Admin: đặt lại toàn bộ NPC (xoá hàng cultivators + kho của NPC rồi tạo lại). Đạo tình người chơi giữ nguyên. */
function reset() {
  for (const p of allNpcs()) {
    D.transaction(() => {
      D.run('DELETE FROM cultivators WHERE user_id = ?', p.user_id);
      try { D.run('DELETE FROM inv_items WHERE user_id = ?', p.user_id); } catch (_) { /* bảng có thể chưa có */ }
      D.run('DELETE FROM npc_players WHERE user_id = ?', p.user_id);
    });
  }
  return seed();
}

// ---------------------------------------------------------------- đạo tình
const levelOf = (bond) => { let lv = 0; CFG.BOND_STEPS.forEach((s, i) => { if (bond >= s) lv = i; }); return lv; };
const bondName = (lv) => CFG.BOND_NAMES[Math.min(lv, CFG.BOND_NAMES.length - 1)];
const bondRow = (user, npc) => D.get('SELECT * FROM npc_bonds WHERE user_id = ? AND npc_id = ?', sid(user), sid(npc)) || { user_id: sid(user), npc_id: sid(npc), bond: 0, friend: 0, last_tucung: 0, last_luandao: 0, last_thusuc: 0 };
const ensureBond = (user, npc) => D.run('INSERT OR IGNORE INTO npc_bonds (user_id, npc_id, updated_at) VALUES (?,?,?)', sid(user), sid(npc), now());
const addBond = (user, npc, n) => { ensureBond(user, npc); D.run('UPDATE npc_bonds SET bond = bond + ?, updated_at = ? WHERE user_id = ? AND npc_id = ?', n, now(), sid(user), sid(npc)); };
const friendCount = (user) => D.get('SELECT COUNT(*) AS n FROM npc_bonds WHERE user_id = ? AND friend = 1', sid(user)).n;
const dayKey = () => Inv.dayKey();
const dailyGet = (user, kind) => { const r = D.get('SELECT n FROM npc_daily WHERE user_id = ? AND day = ? AND kind = ?', sid(user), dayKey(), kind); return r ? r.n : 0; };
const dailyAdd = (user, kind, n = 1) => D.run('INSERT INTO npc_daily (user_id, day, kind, n) VALUES (?,?,?,?) ON CONFLICT(user_id, day, kind) DO UPDATE SET n = n + excluded.n', sid(user), dayKey(), kind, n);
const mult = (b, lv) => 1 + CFG.LEVEL_BONUS * lv + (b.friend ? CFG.FRIEND_BONUS : 0);
const fmt = (n) => Number(n).toLocaleString('vi-VN');
const cdText = (s) => { s = Math.max(0, Math.ceil(s)); return s >= 3600 ? `${Math.floor(s / 3600)}g${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}p` : s >= 60 ? `${Math.ceil(s / 60)} phút` : `${s} giây`; };
const realmText = (row) => R.realmDisplay(row.realm_index, row.stage_index, true);

/** Kiểm tra chung trước mọi tương tác. */
function guard(userId, npcArg) {
  if (!enabled()) return { ok: false, msg: '🤖 Đạo Hữu NPC đang tắt.' };
  if (isNpcId(userId)) return { ok: false, msg: '❌ Không hợp lệ.' };
  const row = Cu.getCultivator(userId); if (!row) return { ok: false, msg: '❌ Bạn chưa bắt đầu tu tiên.' };
  const npc = resolve(npcArg); if (!npc) return { ok: false, msg: '❌ Không tìm thấy đạo hữu này. Xem danh sách bằng `?daohuu`.' };
  if (!npc.active) return { ok: false, msg: '❌ Đạo hữu này đang bế quan, không gặp khách.' };
  const nrow = Cu.getCultivator(npc.user_id); if (!nrow) return { ok: false, msg: '❌ Đạo hữu này chưa xuất hiện.' };
  const bond = bondRow(userId, npc.user_id);
  return { ok: true, row, npc, nrow, bond, level: levelOf(bond.bond) };
}
/** Tìm NPC theo số thứ tự (1..n) hoặc ID. */
function resolve(arg) {
  if (arg === undefined || arg === null || arg === '') return null;
  const s = String(arg).trim();
  if (/^\d{1,3}$/.test(s)) { const i = Number(s) - 1; return D.get('SELECT * FROM npc_players WHERE idx = ?', i) || null; }
  return isNpcId(s) ? profile(s) : null;
}

function listFor(userId) {
  return allNpcs().filter((p) => p.active).map((p) => { const row = Cu.getCultivator(p.user_id); const b = bondRow(userId, p.user_id);
    return { npc: p, row, bond: b.bond, level: levelOf(b.bond), friend: !!b.friend, number: p.idx + 1 }; });
}
function detail(userId, npcArg) {
  const g = guard(userId, npcArg); if (!g.ok) return g;
  const { npc, nrow, bond, level } = g; const lo = CFG.BOND_STEPS[level]; const hi = CFG.BOND_STEPS[level + 1];
  const t = now(); const cd = (last, sec) => Math.max(0, last + sec - t);
  return { ok: true, npc, nrow, bond: bond.bond, level, levelName: bondName(level), next: hi === undefined ? null : hi - bond.bond, lo, hi, friend: !!bond.friend, friends: friendCount(userId),
    realm: realmText(nrow), power: Cu.calcLucChien(nrow), mult: mult(bond, level),
    cd: { tucung: cd(bond.last_tucung, CFG.TUCUNG.cdSec), luandao: cd(bond.last_luandao, CFG.LUANDAO.cdSec), thusuc: cd(bond.last_thusuc, CFG.THUSUC.cdSec) },
    day: { reward: dailyGet(userId, 'reward'), rewardCap: CFG.DAILY_REWARD_CAP, thusuc: dailyGet(userId, 'thusuc'), thusucCap: CFG.THUSUC.dailyCap, shop: dailyGet(userId, 'shop'), shopCap: CFG.SHOP.dailyUnits },
    greet: Talk.greeting(npc, { level, canBreak: g.row.tu_vi >= R.tuViRequiredFor(g.row), userKey: sid(userId) }) };
}

// ---------------------------------------------------------------- tu luyện cùng · luận đạo
function sitTogether(userId, npcArg, kind) {   // kind: 'tucung' | 'luandao'
  const g = guard(userId, npcArg); if (!g.ok) return g;
  const C = kind === 'tucung' ? CFG.TUCUNG : CFG.LUANDAO; const colLast = kind === 'tucung' ? 'last_tucung' : 'last_luandao';
  const t = now(); const left = g.bond[colLast] + C.cdSec - t;
  if (left > 0) return { ok: false, msg: `⏳ ${kind === 'tucung' ? 'Vừa tu luyện cùng' : 'Vừa luận đạo'} rồi — chờ **${cdText(left)}** nữa.` };
  if (dailyGet(userId, 'reward') >= CFG.DAILY_REWARD_CAP) return { ok: false, msg: `🌙 Hôm nay bạn đã nhận đủ **${CFG.DAILY_REWARD_CAP}** lần thưởng tu vi từ đạo hữu NPC — mai quay lại nhé.` };
  const req = R.tuViRequiredFor(g.row);
  let m = mult(g.bond, g.level); if (g.row.realm_index - g.nrow.realm_index > 1) m *= CFG.GAP_PENALTY;
  const want = Math.floor(req * C.pct * m); const room = Math.max(0, req - g.row.tu_vi); const reward = Math.min(want, room);
  const gainBond = kind === 'tucung' ? 2 : 1; const lvBefore = g.level;
  D.transaction(() => {
    ensureBond(userId, g.npc.user_id);
    D.run(`UPDATE npc_bonds SET ${colLast} = ?, updated_at = ? WHERE user_id = ? AND npc_id = ?`, t, t, sid(userId), g.npc.user_id);
    addBond(userId, g.npc.user_id, gainBond); dailyAdd(userId, 'reward', 1);
    if (reward > 0) Cu.updateCultivator(userId, { tu_vi: new Cu.Delta(reward) });
  });
  const nb = bondRow(userId, g.npc.user_id); const lvAfter = levelOf(nb.bond);
  const gap = g.row.realm_index - g.nrow.realm_index > 1 ? '\n_(đạo hữu thấp hơn bạn hơn 1 đại cảnh giới nên chỉ giúp được một nửa)_' : '';
  const full = reward <= 0 ? '\n_Tu vi của bạn đã đủ để đột phá — hãy đột phá để nhận thêm._' : '';
  return { ok: true, reward, bondGain: gainBond, bond: nb.bond, level: lvAfter, levelUp: lvAfter > lvBefore, npc: g.npc, talk: line(g.npc, kind, g.level, userId),
    msg: `${CFG.LABEL} **${g.npc.name}** (${realmText(g.nrow)}): ${line(g.npc, kind, g.level, userId)}\n${kind === 'tucung' ? '🧘 Tu luyện cùng' : '🗣️ Luận đạo'}: **+${fmt(reward)} tu vi** · đạo tình +${gainBond} (${bondName(lvAfter)}, ${nb.bond})${lvAfter > lvBefore ? `\n🎉 **Đạo tình tăng cấp: ${bondName(lvAfter)}!**` : ''}${gap}${full}` };
}
const tuCung = (u, n) => sitTogether(u, n, 'tucung');
const luanDao = (u, n) => sitTogether(u, n, 'luandao');

// ---------------------------------------------------------------- thử sức
const winChance = (playerPower, npcPower) => clamp(1 / (1 + Math.pow(Math.max(1, npcPower) / Math.max(1, playerPower), 1.5)), 0.05, 0.95);
function thuSuc(userId, npcArg) {
  const g = guard(userId, npcArg); if (!g.ok) return g;
  const C = CFG.THUSUC; const t = now(); const left = g.bond.last_thusuc + C.cdSec - t;
  if (left > 0) return { ok: false, msg: `⏳ Vừa thử sức xong — chờ **${cdText(left)}** nữa.` };
  if (dailyGet(userId, 'thusuc') >= C.dailyCap) return { ok: false, msg: `🌙 Hôm nay bạn đã thử sức đủ **${C.dailyCap}** lần — mai tiếp nhé.` };
  const pp = Cu.calcLucChien(g.row); const np = Cu.calcLucChien(g.nrow); const p = winChance(pp, np); const win = rng() < p;
  const tier = Math.min(g.nrow.realm_index, g.row.realm_index + 1);   // không lấy thưởng theo cảnh giới NPC vượt xa bạn
  const lt = win ? Math.floor(C.ltBase * (1 + tier) ** 2 * (1 + CFG.LEVEL_BONUS * g.level)) : 0;
  const lvBefore = g.level;
  D.transaction(() => {
    ensureBond(userId, g.npc.user_id);
    D.run('UPDATE npc_bonds SET last_thusuc = ?, updated_at = ? WHERE user_id = ? AND npc_id = ?', t, t, sid(userId), g.npc.user_id);
    addBond(userId, g.npc.user_id, 1); dailyAdd(userId, 'thusuc', 1);
    if (lt > 0) { const r = Ledger.apply(userId, lt, { currency: 'linh_thach', reason: 'npc_thu_suc', ref: g.npc.user_id, key: Ledger.nonce(`npc:ts:${userId}:${g.npc.user_id}`) }); if (!r.ok) throw new Error(`ledger: ${r.msg}`); }
  });
  const nb = bondRow(userId, g.npc.user_id); const lvAfter = levelOf(nb.bond);
  return { ok: true, win, chance: p, linhThach: lt, bond: nb.bond, level: lvAfter, levelUp: lvAfter > lvBefore, npc: g.npc, playerPower: pp, npcPower: np,
    msg: `⚔️ **Thử sức với ${CFG.LABEL} ${g.npc.name}** (${realmText(g.nrow)} · lực chiến ${fmt(np)} vs bạn ${fmt(pp)} · cơ hội thắng ${Math.round(p * 100)}%)\n${win ? `🏆 **Bạn thắng!** ${line(g.npc, 'win', g.level, userId)}\n💎 +**${fmt(lt)}** Linh Thạch` : `💫 **Bạn thua.** ${line(g.npc, 'lose', g.level, userId)}\n_(Thử sức chỉ là so tài — không mất gì.)_`}\nĐạo tình +1 (${bondName(lvAfter)}, ${nb.bond})${lvAfter > lvBefore ? `\n🎉 **Đạo tình tăng cấp: ${bondName(lvAfter)}!**` : ''}` };
}

// ---------------------------------------------------------------- kết bạn
const friendCost = (nrow) => CFG.FRIEND_COST_BASE * (1 + nrow.realm_index) ** 2;
function ketBan(userId, npcArg) {
  const g = guard(userId, npcArg); if (!g.ok) return g;
  if (g.bond.friend) return { ok: false, msg: `🤝 Bạn và **${g.npc.name}** đã là đạo hữu rồi.` };
  if (g.level < CFG.FRIEND_MIN_BOND) return { ok: false, msg: `❌ Đạo tình chưa đủ — cần cấp **${bondName(CFG.FRIEND_MIN_BOND)}** (${CFG.BOND_STEPS[CFG.FRIEND_MIN_BOND]} điểm), hiện **${g.bond.bond}**. Hãy tu luyện cùng / luận đạo / thử sức thêm.` };
  if (friendCount(userId) >= CFG.FRIEND_MAX) return { ok: false, msg: `❌ Bạn đã có đủ **${CFG.FRIEND_MAX}** đạo hữu NPC. Dùng \`?daohuu huyban <số>\` để kết thúc một mối quan hệ (không hoàn tiền).` };
  const cost = friendCost(g.nrow);
  try {
    D.transaction(() => {
      const r = Ledger.apply(userId, -cost, { currency: 'linh_thach', reason: 'npc_ket_ban', ref: g.npc.user_id, key: Ledger.nonce(`npc:kb:${userId}:${g.npc.user_id}`) });
      if (!r.ok) { const e = new Error(r.short ? `short:${r.have}` : r.msg); e.short = !!r.short; throw e; }
      ensureBond(userId, g.npc.user_id);
      D.run('UPDATE npc_bonds SET friend = 1, updated_at = ? WHERE user_id = ? AND npc_id = ?', now(), sid(userId), g.npc.user_id);
    });
  } catch (e) { return { ok: false, msg: e.short ? `❌ Không đủ Linh Thạch — kết bạn với đạo hữu cảnh giới này cần **${fmt(cost)}**.` : `❌ ${e.message}` }; }
  return { ok: true, cost, npc: g.npc, msg: `${CFG.LABEL} **${g.npc.name}**: ${line(g.npc, 'friend', g.level, userId)}\n🤝 Đã kết thành **đạo hữu** (−${fmt(cost)} Linh Thạch). Thưởng từ đạo hữu này **+${Math.round(CFG.FRIEND_BONUS * 100)}%**. (${friendCount(userId)}/${CFG.FRIEND_MAX})` };
}
function huyBan(userId, npcArg) {
  const g = guard(userId, npcArg); if (!g.ok) return g;
  if (!g.bond.friend) return { ok: false, msg: '❌ Hai bạn chưa kết bạn.' };
  D.run('UPDATE npc_bonds SET friend = 0, updated_at = ? WHERE user_id = ? AND npc_id = ?', now(), sid(userId), g.npc.user_id);
  return { ok: true, msg: `👋 Đã kết thúc quan hệ đạo hữu với **${g.npc.name}** (đạo tình vẫn giữ nguyên).` };
}

// ---------------------------------------------------------------- mua bán nhỏ
let _elig = null;
function eligible() {
  if (_elig) return _elig;
  const { I } = require('./catalog17');
  _elig = I.ITEMS.filter((x) => x.can_trade && x.can_sell && !x.quality && (x.rarity || 0) <= 2 && x.store === 'tbl' && x.nominal > 0).sort((a, b) => (a.id < b.id ? -1 : 1));
  return _elig;
}
const weekNo = () => Number(String(Inv.weekKey()).replace(/\D/g, '')) || 0;
/** Mặt hàng sở trường của NPC: xác định theo (idx, tuần) — đổi mỗi tuần, cùng tuần ai xem cũng như nhau. */
function shopOf(npcArg) {
  const npc = typeof npcArg === 'object' && npcArg ? npcArg : resolve(npcArg); if (!npc) return [];
  const pool = eligible(); if (!pool.length) return [];
  const n = Math.min(pool.length, npc.tone === 'merchant' ? CFG.SHOP.itemsMerchant : CFG.SHOP.items);
  const out = []; const used = new Set(); const w = weekNo();
  for (let k = 0; k < n; k += 1) {
    let pos = (npc.idx * 97 + k * 131 + w * 17) % pool.length; while (used.has(pos)) pos = (pos + 1) % pool.length;
    used.add(pos); const it = pool[pos];
    out.push({ id: it.id, name: it.name, emoji: it.emoji, nominal: it.nominal, cat: it.cat });
  }
  return out;
}
const sellPrice = (nominal) => Math.ceil(nominal * CFG.SHOP.sellMult);                 // người chơi MUA từ NPC
const buyPrice = (nominal, level) => Math.floor(nominal * (CFG.SHOP.buyBase + CFG.SHOP.buyPerLevel * level));   // NPC MUA từ người chơi
function shopView(userId, npcArg) {
  const g = guard(userId, npcArg); if (!g.ok) return g;
  const items = shopOf(g.npc).map((x) => ({ ...x, buy: sellPrice(x.nominal), sell: buyPrice(x.nominal, g.level), have: Inv.qty(userId, x.id, 0) }));
  return { ok: true, npc: g.npc, level: g.level, items, used: dailyGet(userId, 'shop'), cap: CFG.SHOP.dailyUnits, talk: line(g.npc, 'trade', g.level, userId) };
}
function trade(userId, npcArg, itemId, qty, side) {   // side: 'buy' (người chơi mua) | 'sell'
  const g = guard(userId, npcArg); if (!g.ok) return g;
  qty = Math.floor(Number(qty)); if (!(qty >= 1) || qty > CFG.SHOP.dailyUnits) return { ok: false, msg: `❌ Số lượng phải từ 1 đến ${CFG.SHOP.dailyUnits}.` };
  const it = shopOf(g.npc).find((x) => x.id === itemId); if (!it) return { ok: false, msg: '❌ Đạo hữu này không giao dịch món đó (xem `?daohuu muaban <số>`).' };
  const used = dailyGet(userId, 'shop'); if (used + qty > CFG.SHOP.dailyUnits) return { ok: false, msg: `🌙 Hạn mức mua bán hôm nay còn **${Math.max(0, CFG.SHOP.dailyUnits - used)}** món (tối đa ${CFG.SHOP.dailyUnits}/ngày).` };
  const unit = side === 'buy' ? sellPrice(it.nominal) : buyPrice(it.nominal, g.level); const total = unit * qty;
  try {
    D.transaction(() => {
      if (side === 'buy') {
        const r = Ledger.apply(userId, -total, { currency: 'linh_thach', reason: 'npc_mua', ref: `${g.npc.user_id}:${itemId}`, key: Ledger.nonce(`npc:buy:${userId}`) });
        if (!r.ok) { const e = new Error(r.short ? 'short' : r.msg); e.short = !!r.short; throw e; }
        const got = Inv.add(userId, itemId, qty, { q: 0, why: `npc_mua:${g.npc.user_id}` }); if (got < qty) { const e = new Error('full'); e.full = true; throw e; }
      } else {
        const have = Inv.qty(userId, itemId, 0); if (have < qty) { const e = new Error('nohave'); e.nohave = have; throw e; }
        if (Inv.isLocked(userId, itemId, 0)) { const e = new Error('locked'); e.locked = true; throw e; }
        if (!Inv.take(userId, itemId, qty, { q: 0, why: `npc_ban:${g.npc.user_id}` })) throw new Error('take');
        const r = Ledger.apply(userId, total, { currency: 'linh_thach', reason: 'npc_ban', ref: `${g.npc.user_id}:${itemId}`, key: Ledger.nonce(`npc:sell:${userId}`) }); if (!r.ok) throw new Error(`ledger: ${r.msg}`);
      }
      dailyAdd(userId, 'shop', qty);
      if (dailyGet(userId, `tb:${g.npc.user_id}`) < 1) { dailyAdd(userId, `tb:${g.npc.user_id}`, 1); ensureBond(userId, g.npc.user_id); addBond(userId, g.npc.user_id, 1); }
    });
  } catch (e) {
    if (e.short) return { ok: false, msg: `❌ Không đủ Linh Thạch (cần **${fmt(total)}**).` };
    if (e.full) return { ok: false, msg: '❌ Kho đầy — không nhận được thêm món này.' };
    if (e.nohave !== undefined) return { ok: false, msg: `❌ Bạn chỉ có **${e.nohave}** món này.` };
    if (e.locked) return { ok: false, msg: '🔒 Món này đang bị khoá — không bán được.' };
    return { ok: false, msg: `❌ ${e.message}` };
  }
  return { ok: true, total, unit, qty, item: it, side, npc: g.npc, msg: `${CFG.LABEL} **${g.npc.name}**: ${line(g.npc, 'trade', g.level, userId)}\n${side === 'buy' ? '🛒 Mua' : '💰 Bán'} **${qty}× ${it.name}** — ${side === 'buy' ? '−' : '+'}**${fmt(total)}** Linh Thạch (${fmt(unit)}/món)` };
}
const buy = (u, n, id, q) => trade(u, n, id, q, 'buy');
const sell = (u, n, id, q) => trade(u, n, id, q, 'sell');

// ---------------------------------------------------------------- trò chuyện (theo bộ GenZ: hiểu ý → nói tự nhiên; buồn thì nghiêm túc; không bịa nghĩa từ lóng)
const lastChat = new Map();
function talk(userId, npcArg, text) {
  const g = guard(userId, npcArg); if (!g.ok) return g;
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!text) return { ok: false, msg: '❌ Hãy nói gì đó. Ví dụ: `?daohuu noi 3 cột sống là gì`.' };
  const t = now(); if (t - (lastChat.get(sid(userId)) || 0) < 3) return { ok: false, msg: '⏳ Nói chậm lại một chút nha.' };
  lastChat.set(sid(userId), t); if (lastChat.size > 5000) lastChat.clear();
  const req = R.tuViRequiredFor(g.row); const pct = req > 0 ? Math.floor((100 * g.row.tu_vi) / req) : 0;
  const progressText = `Bạn đang ở **${realmText(g.row)}**, tu vi **${pct}%** mức cần để đột phá${pct >= 100 ? ' — đủ rồi, đột phá đi!' : ''}. Mình thì ở **${realmText(g.nrow)}**.`;
  const r = Talk.reply(g.npc, text, { level: g.level, userKey: sid(userId), progressText, greeting: Talk.greeting(g.npc, { level: g.level, userKey: sid(userId) }) });
  let bondNote = '';
  if (!['crisis', 'rude'].includes(r.intent) && dailyGet(userId, `chat:${g.npc.user_id}`) < 1) {
    D.transaction(() => { dailyAdd(userId, `chat:${g.npc.user_id}`, 1); addBond(userId, g.npc.user_id, 1); });
    const lv = levelOf(bondRow(userId, g.npc.user_id).bond); bondNote = `\n_Đạo tình +1 (trò chuyện lần đầu hôm nay)${lv > g.level ? ` · 🎉 lên cấp **${bondName(lv)}**` : ''}_`;
  }
  return { ok: true, intent: r.intent, text: r.text, npc: g.npc, msg: `${CFG.LABEL} **${g.npc.name}**: ${r.text}${bondNote}` };
}

// ---------------------------------------------------------------- bảng xếp hạng
/** Hạng của các Đạo Hữu NPC: `rank` = hạng trong toàn Thiên Kiêu Bảng (cùng bộ lọc ẩn), `pos` = hạng riêng giữa các NPC. */
function rankings(limit = 10) {
  if (!enabled()) return { total: 0, rows: [] };
  const all = D.all('SELECT user_id, world_tier, realm_index, stage_index, tu_vi FROM cultivators WHERE 1 = 1' + require('./lbHide').sqlNot('user_id') + sqlHide('user_id')
    + ' ORDER BY world_tier DESC, realm_index DESC, stage_index DESC, tu_vi DESC');
  const rows = [];
  all.forEach((r, i) => { if (isNpcId(r.user_id)) { const p = profile(r.user_id); if (p) rows.push({ rank: i + 1, pos: rows.length + 1, idx: p.idx, name: p.name, title: p.title, tier: r.world_tier, realm_index: r.realm_index, stage_index: r.stage_index, tu_vi: r.tu_vi, id: String(r.user_id) }); } });
  return { total: rows.length, players: all.length - rows.length, rows: rows.slice(0, limit) };
}

// ---------------------------------------------------------------- admin
function status() {
  const rows = allNpcs().map((p) => { const r = Cu.getCultivator(p.user_id); return { p, r }; });
  return { enabled: enabled(), count: targetCount(), maxRealm: maxRealm(), unlimited: unlimited(), active: rows.filter((x) => x.p.active).length, total: rows.length,
    rows: rows.map(({ p, r }) => ({ idx: p.idx, id: p.user_id, name: p.name, title: p.title, active: !!p.active, realm: r ? realmText(r) : '?', tuVi: r ? r.tu_vi : 0, rate: p.rate })),
    bonds: (D.get('SELECT COUNT(*) AS n FROM npc_bonds') || {}).n || 0, friends: (D.get('SELECT COUNT(*) AS n FROM npc_bonds WHERE friend = 1') || {}).n || 0 };
}

module.exports = {
  CFG, setRng, enabled, setEnabled, targetCount, maxRealm, idOf, isNpcId, isNpc, profile, labelOf, activeNpcs, allNpcs, line, sqlHide, rankings,
  seed, tick, reset, levelOf, bondName, resolve, listFor, detail, tuCung, luanDao, thuSuc, winChance, ketBan, huyBan, friendCost,
  shopOf, shopView, buy, sell, sellPrice, buyPrice, status, friendCount, fmt, realmText, cdText, talk, unlimited, ascendIfNeeded, atChungDaoGate,
};
