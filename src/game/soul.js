'use strict';
/**
 * SOUL SYSTEM — Hồ Sơ Linh Hồn (Soul Profile) + API tổng hợp. Linh Hồn = danh tính nhân vật; Thân Thể = nền tảng sinh mệnh/thiên phú;
 * Tài khoản Discord = định danh người chơi. Ba khái niệm TÁCH BIỆT: Soul chỉ giữ ID + trạng thái + lịch sử; dữ liệu thân thể ở soul_bodies;
 * `cultivators.user_id` KHÔNG BAO GIỜ bị đổi.
 *
 * Luồng hiệu ứng (một điểm vào duy nhất, giống Chủng Tộc): soul_profiles ──fxOf(row)──▶ talent.bundle (mục "Linh Hồn · Thân Thể", chung trần CAPS)
 *   gồm: chỉ số thân thể NPC × tương thích · suy giảm thích nghi/quá tải (≤ −10%) · Di Sản Trùng Sinh. Chưa dùng tính năng = null = y hệt V22.8.4.
 * Một điểm chặn: breakthroughBlock (đột phá vượt trần cảnh giới của thân thể) và congphapUnmet (trang bị công pháp khi cảnh giới hiệu lực thấp).
 */
const crypto = require('node:crypto');
const D = require('../db');
const CFG = require('../data/soulConfig2284');
const S = require('./settings');
const { now: nowSec } = require('../util');

const sid = (x) => String(x);
const parse = (s, def = {}) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : def; } catch (_) { return def; } };
const newId = (p) => `${p}_${crypto.randomBytes(8).toString('hex')}`;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- cấu hình lúc chạy
const enabled = () => String(S.get('soul', 'on')).toLowerCase() !== 'off';
const numSetting = (key, def) => { const v = Number(S.get(key, '')); return Number.isFinite(v) && S.get(key, '') !== '' ? v : def; };
const unlockRealm = () => numSetting('soul_unlock_realm', CFG.UNLOCK_REALM);
const rebirthRealm = () => numSetting('soul_rebirth_realm', CFG.REBIRTH_REALM);

// ---------------------------------------------------------------- bộ nhớ đệm (hiệu ứng đọc ở đường nóng: talent.bundle)
const cache = new Map(); const CACHE_MS = 20000;
const touch = (uid) => { cache.delete(sid(uid)); };
function cached(uid) {
  uid = sid(uid); const h = cache.get(uid); const t = Date.now();
  if (h && t - h.t < CACHE_MS) return h.v;
  let v = null;
  try {
    const p = D.get('SELECT * FROM soul_profiles WHERE user_id = ?', uid);
    if (p) { const perks = D.all("SELECT legacy_data FROM soul_legacy WHERE soul_id = ? AND legacy_type = 'perk' ORDER BY cycle", p.soul_id).map((r) => parse(r.legacy_data).perk).filter((k) => CFG.PERKS[k]); v = { p, ext: parse(p.ext_json), perks }; }
  } catch (_) { v = null; }   // bảng chưa có (DB cũ chưa migrate) → như chưa dùng
  cache.set(uid, { t, v }); return v;
}

// ---------------------------------------------------------------- hồ sơ
const getSoulProfile = (userId) => D.get('SELECT * FROM soul_profiles WHERE user_id = ?', sid(userId)) || null;
const extOf = (p) => parse(p && p.ext_json);
function saveExt(userId, patch) {
  const p = getSoulProfile(userId); if (!p) return null;
  const ext = { ...extOf(p), ...patch }; for (const k of Object.keys(ext)) if (ext[k] === undefined) delete ext[k];
  D.run('UPDATE soul_profiles SET ext_json = ? WHERE soul_id = ?', JSON.stringify(ext), p.soul_id); touch(userId);   // KHÔNG đổi updated_at: đó là mốc hồi Ổn Định
  return ext;
}
/** Tạo Soul Profile + thân thể gốc (native) nếu chưa có. Idempotent; chỉ thêm dữ liệu, không sửa nhân vật. Trả hồ sơ. */
function ensureProfile(userId) {
  userId = sid(userId);
  const have = getSoulProfile(userId); if (have) return have;
  const Cu = require('./cultivator'); if (!Cu.getCultivator(userId)) return null;
  const B = require('./soulBody'); const t = nowSec();
  return D.transaction(() => {
    const again = getSoulProfile(userId); if (again) return again;
    const soulId = newId('sl'); const bodyId = `nat_${soulId}`; const snap = B.captureLive(userId);
    D.run("INSERT INTO soul_bodies (body_id, body_type, source_user_id, npc_template_id, body_state, snapshot_json, owner_soul_id, snapshot_hash, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", bodyId, 'native', userId, '', 'occupied', JSON.stringify(snap), soulId, B.hashOf(snap), t, t);
    D.run('INSERT INTO soul_profiles (soul_id, user_id, soul_state, current_body_id, origin_body_id, soul_stability, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)', soulId, userId, 'active', bodyId, bodyId, CFG.STABILITY_MAX, t, t);
    logEvent(soulId, userId, 'soul_created', '', bodyId, { native: B.briefOf(snap) });
    touch(userId); return getSoulProfile(userId);
  });
}
function logEvent(soulId, userId, type, fromBody = '', toBody = '', detail = {}) {
  D.run('INSERT INTO soul_history (soul_id, user_id, event_type, from_body_id, to_body_id, detail_json, created_at) VALUES (?,?,?,?,?,?,?)', soulId, sid(userId), type, fromBody || '', toBody || '', JSON.stringify(detail || {}), nowSec());
}
const historyOf = (userId, n = 10, types = null) => {
  const p = getSoulProfile(userId); if (!p) return [];
  const rows = D.all('SELECT * FROM soul_history WHERE soul_id = ? ORDER BY id DESC LIMIT ?', p.soul_id, Math.max(1, n) * (types ? 5 : 1));
  return (types ? rows.filter((r) => types.includes(r.event_type)) : rows).slice(0, n).map((r) => ({ ...r, detail: parse(r.detail_json) }));
};

/** Ổn định Linh Hồn hiện tại (hồi dần theo thời gian, không ghi DB). */
function stabilityOf(p, t = nowSec()) {
  if (!p) return CFG.STABILITY_MAX;
  const gained = Math.max(0, (t - (p.updated_at || t)) / 3600) * CFG.STABILITY_REGEN_PER_HOUR;
  return clamp(Math.round((p.soul_stability + gained) * 10) / 10, 0, CFG.STABILITY_MAX);
}
/** Ghi ổn định mới (đã trừ/cộng), mốc thời gian = bây giờ. Gọi TRONG transaction của nơi gọi. */
function setStability(userId, value, t = nowSec()) {
  D.run('UPDATE soul_profiles SET soul_stability = ?, updated_at = ? WHERE user_id = ?', clamp(value, 0, CFG.STABILITY_MAX), t, sid(userId)); touch(userId);
}

// ---------------------------------------------------------------- hiệu ứng (talent.bundle)
/** Suy giảm hiệu lực hiện tại (0..PENALTY_MAX): thích nghi giảm dần về 0 + quá tải khi cảnh giới thật vượt trần thân thể. */
function penaltyOf(ext, row, t = nowSec()) {
  let pen = 0;
  if (ext && ext.adapt_pen > 0 && ext.adapt_until > t) { const span = Math.max(1, ext.adapt_until - (ext.adapt_from || (ext.adapt_until - CFG.ADAPT_SEC))); pen += ext.adapt_pen * clamp((ext.adapt_until - t) / span, 0, 1); }
  if (ext && ext.cap_realm != null && row && (row.realm_index || 0) > ext.cap_realm) pen += CFG.OVERLOAD_PENALTY;
  return clamp(pen, 0, CFG.PENALTY_MAX);
}
/** Gói hiệu ứng Linh Hồn của 1 hàng cultivators (thuần đọc; null nếu chưa dùng tính năng). */
function fxOf(row) {
  if (!row || !row.user_id) return null;
  const c = cached(row.user_id); if (!c) return null;
  const fx = {}; const parts = []; const add = (k, v) => { fx[k] = (fx[k] || 0) + v; };
  const bodyFx = c.ext.body_fx || {}; const compat = Number(c.ext.compat);
  if (Object.keys(bodyFx).length && Number.isFinite(compat)) { const m = (compat / 100) * CFG.BODY_STAT_SCALE; const f = {}; for (const [k, v] of Object.entries(bodyFx)) { f[k] = v * m; add(k, v * m); } parts.push({ name: 'Chỉ số thân thể', fx: f }); }
  const pen = penaltyOf(c.ext, row); if (pen > 0) { const f = { atk: -pen, def: -pen, hp: -pen, tu: -pen }; for (const [k, v] of Object.entries(f)) add(k, v); parts.push({ name: 'Suy giảm thích nghi', fx: f }); }
  for (const k of c.perks.slice(0, CFG.LEGACY_MAX_PERKS)) { const pk = CFG.PERKS[k]; for (const [a, v] of Object.entries(pk.fx)) add(a, v); parts.push({ name: pk.name, fx: { ...pk.fx } }); }
  if (!parts.length) return null;
  return { fx, parts, label: 'Linh Hồn' };
}

// ---------------------------------------------------------------- chặn / hạn chế
const capRealmOf = (userId) => { const c = cached(userId); return c && c.ext.cap_realm != null ? Number(c.ext.cap_realm) : null; };
/** Chuỗi lý do nếu đột phá lên `nxt` ([realm,stage]) vượt trần cảnh giới của thân thể hiện tại; null = được. */
function breakthroughBlock(row, nxt) {
  if (!row || !nxt) return null;
  const cap = capRealmOf(row.user_id); if (cap == null || nxt[0] <= cap) return null;
  let name = `bậc ${cap}`; try { name = require('./constants').REALMS[cap].name; } catch (_) { /* giữ mặc định */ }
  return `🫥 **Thân thể hiện tại** (Đoạt Xá) chỉ chịu được tới **${name}** — Linh Hồn không thể đột phá cao hơn khi chưa đổi thân thể phù hợp hơn.\nDùng \`?doatxa xem\` để xem độ tương thích, hoặc \`?doatxa timthan\` tìm thân thể khác / trở về thân thể gốc.`;
}
/** Lý do KHÔNG được trang bị công pháp `book` do cảnh giới hiệu lực của thân thể thấp hơn yêu cầu; null = được. */
function congphapUnmet(row, book) {
  if (!row || !book) return null;
  const cap = capRealmOf(row.user_id); if (cap == null) return null;
  if ((row.world_tier || 0) > (book.require_world || 0)) return null;   // đã vượt giới vực của sách: giống unmetReason
  const eff = Math.min(row.realm_index || 0, cap);
  if ((book.require_realm || 0) <= eff) return null;
  let name = `bậc ${book.require_realm}`; try { name = require('./constants').REALMS[book.require_realm].name; } catch (_) { /* mặc định */ }
  return `thân thể hiện tại (Đoạt Xá) chưa chịu nổi — cần cảnh giới hiệu lực **${name}**`;
}

// ---------------------------------------------------------------- API tổng hợp
function getActiveBody(userId) {
  const p = getSoulProfile(userId); if (!p || !p.current_body_id) return null;
  const b = D.get('SELECT * FROM soul_bodies WHERE body_id = ?', p.current_body_id); return b ? { ...b, snapshot: parse(b.snapshot_json) } : null;
}
const getBodySnapshot = (userId) => { const b = getActiveBody(userId); return b ? b.snapshot : null; };
/** Thân thể hiệu lực = bản chụp thân thể hiện tại + trạng thái SỐNG (chủng tộc/thể chất đang ghi trong DB) + hệ quả (trần, suy giảm). */
function getEffectiveBody(userId) {
  const B = require('./soulBody'); const p = getSoulProfile(userId); const c = p ? cached(userId) : null;
  const Cu = require('./cultivator'); const row = Cu.getCultivator(userId);
  const live = row ? B.captureLive(userId) : null;
  return { profile: p, body: getActiveBody(userId), live, ext: c ? c.ext : {}, penalty: c && row ? penaltyOf(c.ext, row) : 0, capRealm: c && c.ext.cap_realm != null ? Number(c.ext.cap_realm) : null };
}
/** Hàng nhân vật + lớp Linh Hồn (KHÔNG sửa hàng gốc): cảnh giới hiệu lực, quá tải, chỉ số đã gồm mọi nguồn. */
function getEffectiveCultivator(userId) {
  const Cu = require('./cultivator'); const row = Cu.getCultivator(userId); if (!row) return null;
  const eb = getEffectiveBody(userId); const cap = eb.capRealm;
  const effRealm = cap == null ? row.realm_index : Math.min(row.realm_index, cap);
  let stats = null; try { stats = require('./stat21').snapshot(row); } catch (_) { /* thiếu module: bỏ qua */ }
  return { row, soul: eb.profile, body: eb.body, capRealm: cap, effectiveRealm: effRealm, overload: cap != null && row.realm_index > cap, penalty: eb.penalty, stats };
}

module.exports = {
  CFG, enabled, unlockRealm, rebirthRealm, numSetting, sid, parse, newId, clamp,
  touch, ensureProfile, getSoulProfile, getSoulProfileFor: getSoulProfile, extOf, saveExt, logEvent, historyOf, stabilityOf, setStability,
  penaltyOf, fxOf, capRealmOf, breakthroughBlock, congphapUnmet, getActiveBody, getBodySnapshot, getEffectiveBody, getEffectiveCultivator,
};
