'use strict';
/**
 * BODY PROFILE — Hồ Sơ Thân Thể. Thân thể là đối tượng ĐỘC LẬP với tài khoản Discord, ID riêng (không dùng user ID làm ID thân thể).
 *   native           : thân thể gốc của người chơi (bản chụp cập nhật mỗi lần rời đi)
 *   npc              : thân thể NPC từ danh mục data/soulBodies2284.js (đồng bộ vào bảng khi khởi động)
 *   player_imprint   : BẢN CHỤP thân thể người chơi tự nguyện hiến tặng (copy, có hash; người hiến KHÔNG mất gì)
 * body_state: available | reserved | occupied | sealed | expired.   Mọi chuyển trạng thái dùng UPDATE có điều kiện (chống hai người cùng chiếm một thân thể).
 * Không module nào khác tự đọc snapshot_json — đi qua đây (Body Resolver) và game/soul.js.
 */
const crypto = require('node:crypto');
const D = require('../db');
const K = require('./constants');
const Cu = require('./cultivator');
const T = require('./talent');
const RACE = require('../data/race21');
const CFG = require('../data/soulConfig2284');
const CAT = require('../data/soulBodies2284');
const { now: nowSec } = require('../util');

const sid = (x) => String(x);
const parse = (s, def = {}) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : def; } catch (_) { return def; } };
const TC_NAMES = K.THE_CHAT.map((t) => t.name);
const tcIdx = (name) => Math.max(0, TC_NAMES.indexOf(name));
const hashOf = (snap) => crypto.createHash('sha256').update(JSON.stringify({ ...snap, taken_at: 0 })).digest('hex').slice(0, 32);
const realmName = (i) => { try { return K.REALMS[i].name; } catch (_) { return `bậc ${i}`; } };

/** Bản chụp trạng thái SỐNG của nhân vật (chủng tộc + thể chất + cảnh giới) — thuần đọc. */
function captureLive(userId) {
  const row = Cu.getCultivator(userId); if (!row) return null;
  const rs = D.get('SELECT * FROM race_state WHERE user_id = ?', sid(userId));
  return {
    v: 1, taken_at: nowSec(), realm_index: row.realm_index || 0, stage_index: row.stage_index || 0,
    race: rs ? { race_id: rs.race_id, bloodline_id: rs.bloodline_id || '', bloodline_level: rs.bloodline_level || 0, awakening_stage: rs.awakening_stage || 0, evolved: rs.evolved ? 1 : 0 } : null,
    tc: { name: row.the_chat || 'Phàm Thể', stage: row.the_chat_stage || 0, prog: row.the_chat_prog || 0, variant: row.the_chat_bien_di || '', pity: row.the_chat_pity || 0 },
  };
}
/** Bản chụp từ mẫu NPC (thuần, không DB). */
function fromTemplate(tpl) {
  return {
    v: 1, taken_at: nowSec(), realm_index: tpl.realm_index, stage_index: tpl.stage_index || 0,
    race: { race_id: tpl.race_id, bloodline_id: tpl.bloodline_id || '', bloodline_level: tpl.bloodline_level || 0, awakening_stage: tpl.awaken || 0, evolved: 0 },
    tc: { name: tpl.talent_id, stage: tpl.tc_stage || 0, prog: 0, variant: tpl.variant_id ? ((T.variantById(tpl.variant_id) || {}).name || '') : '', pity: 0 },
    tags: tpl.compatibility_tags || [], body_fx: tpl.body_stats || {}, stability: tpl.stability,
  };
}
/** Giới hạn độ trung thực của BẢN CHỤP người chơi (chống nhân bản trọn vẹn thân thể mạnh): thức tỉnh/huyết mạch/thể chất bị chặn trên, bỏ tiến hóa & biến dị. */
function clampImprint(snap) {
  const s = JSON.parse(JSON.stringify(snap));
  if (s.race) { s.race.awakening_stage = Math.min(s.race.awakening_stage, CFG.IMPRINT_MAX_AWAKEN); if (s.race.bloodline_id) s.race.bloodline_level = Math.min(s.race.bloodline_level, CFG.IMPRINT_MAX_BLOODLINE_LV); if (!CFG.IMPRINT_KEEP_EVOLVED) s.race.evolved = 0; }
  s.tc.stage = Math.min(s.tc.stage, CFG.IMPRINT_MAX_TC_STAGE); s.tc.prog = 0; s.tc.pity = 0; if (!CFG.IMPRINT_KEEP_VARIANT) s.tc.variant = '';
  s.imprint = true; return s;
}
const briefOf = (snap) => {
  if (!snap) return '—'; const r = snap.race && RACE.RACES[snap.race.race_id];
  const bl = r && snap.race.bloodline_id && r.bloodlines[snap.race.bloodline_id];
  return `${r ? r.name : 'Chưa chọn tộc'}${bl ? ` · ${bl.name} Lv.${snap.race.bloodline_level}` : ''} · ${snap.tc.name}${snap.tc.variant ? ` ✦ ${snap.tc.variant}` : ''} · ${realmName(snap.realm_index)}`;
};

// ---------------------------------------------------------------- áp dụng bản chụp lên NHÂN VẬT CỦA CHÍNH NGƯỜI ĐOẠT XÁ (gọi trong transaction của nơi gọi)
/** Trả { dormantVariant } — Biến Dị không đủ điều kiện (T.checkCond) thì không áp (ngủ yên), ghi chú cho người chơi. */
function applySnapshot(userId, snap, event = 'possession') {
  userId = sid(userId); const t = nowSec(); const notes = {};
  const old = captureLive(userId);
  // 1) Chủng Tộc + Huyết Mạch — dùng ĐÚNG race_state/race_history hiện có (không tạo hệ thứ hai)
  const cur = D.get('SELECT * FROM race_state WHERE user_id = ?', userId);
  if (snap.race) {
    const r = snap.race;
    if (cur) D.run("UPDATE race_state SET race_id = ?, bloodline_id = ?, bloodline_level = ?, awakening_stage = ?, bloodline_exp = 0, evolved = ?, state_json = '{}', version = version + 1, changed_at = ?, updated_at = ? WHERE user_id = ?", r.race_id, r.bloodline_id || '', r.bloodline_level || 0, r.awakening_stage || 0, r.evolved ? 1 : 0, t, t, userId);
    else D.run('INSERT INTO race_state (user_id, race_id, bloodline_id, bloodline_level, awakening_stage, evolved, chosen_at, changed_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', userId, r.race_id, r.bloodline_id || '', r.bloodline_level || 0, r.awakening_stage || 0, r.evolved ? 1 : 0, t, t, t, t);
  } else if (cur) D.run('DELETE FROM race_state WHERE user_id = ?', userId);
  if (cur || snap.race) D.run('INSERT INTO race_history (user_id, event_type, from_state, to_state, cost, ledger_ref, created_at) VALUES (?,?,?,?,?,?,?)', userId, event === 'rebirth' ? 'change' : 'change', JSON.stringify(old && old.race), JSON.stringify(snap.race), 0, `soul:${event}`, t);
  // 2) Thể Chất — dùng cột Thể Chất sẵn có của hồ sơ người chơi (không bảng mới)
  let variant = snap.tc.variant || '';
  if (variant) {
    const v = T.variantByName(variant);
    const sim = { ...Cu.getCultivator(userId), the_chat: snap.tc.name, the_chat_tier: snap.tc.name, the_chat_stage: snap.tc.stage, the_chat_bien_di: '' };
    if (v && v.cond && !T.checkCond(sim, v.cond).ok) { notes.dormantVariant = variant; variant = ''; }
  }
  Cu.updateCultivator(userId, { the_chat: snap.tc.name, ...T.tcFields(snap.tc.name), the_chat_stage: snap.tc.stage || 0, the_chat_prog: snap.tc.prog || 0, the_chat_bien_di: variant, the_chat_pity: snap.tc.pity || 0 });
  // 3) HP hiện tại không vượt Sinh Mệnh tối đa mới
  const after = Cu.getCultivator(userId); const maxHp = Cu.effectiveMaxHp(after);
  if ((after.cur_hp || 0) > maxHp) Cu.updateCultivator(userId, { cur_hp: maxHp });
  return notes;
}

// ---------------------------------------------------------------- danh mục NPC → bảng soul_bodies
/** Đồng bộ danh mục NPC vào DB (INSERT OR IGNORE; không đè trạng thái đang chiếm). Có ID giả ⇒ ném lỗi, không nạp gì. */
function syncCatalog() {
  const errs = CAT.validate(); if (errs.length) throw new Error(`Danh mục thân thể NPC không hợp lệ: ${errs.slice(0, 3).join('; ')}`);
  const t = nowSec(); let added = 0;
  D.transaction(() => { for (const tpl of CAT.BODIES) { const snap = fromTemplate(tpl); const r = D.run("INSERT OR IGNORE INTO soul_bodies (body_id, body_type, source_user_id, npc_template_id, body_state, snapshot_json, owner_soul_id, snapshot_hash, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", `npc:${tpl.id}`, 'npc', '', tpl.id, 'available', JSON.stringify(snap), '', hashOf(snap), t, t); added += r.changes || 0; } });
  return { total: CAT.BODIES.length, added };
}
const rowOf = (bodyId) => { const b = D.get('SELECT * FROM soul_bodies WHERE body_id = ?', sid(bodyId)); return b ? { ...b, snapshot: parse(b.snapshot_json), tpl: b.npc_template_id ? CAT.get(b.npc_template_id) : null } : null; };

/** Chuyển trạng thái CÓ ĐIỀU KIỆN (nguyên tử). Trả true nếu đổi được. */
function transition(bodyId, fromStates, toState, ownerSoulId = null) {
  const marks = fromStates.map(() => '?').join(',');
  const r = D.run(`UPDATE soul_bodies SET body_state = ?, owner_soul_id = COALESCE(?, owner_soul_id), updated_at = ? WHERE body_id = ? AND body_state IN (${marks})`, toState, ownerSoulId, nowSec(), sid(bodyId), ...fromStates);
  return (r.changes || 0) === 1;
}
/** Giữ chỗ thân thể cho 1 Linh Hồn (nguyên tử: hai người cùng bấm → chỉ một người được). */
const reserve = (bodyId, soulId) => transition(bodyId, ['available'], 'reserved', soulId);
/** Trả thân thể về kho: NPC → available (xuất hiện lại); bản chụp người chơi → expired (dùng một lần). Không đụng thân thể gốc. */
function release(bodyId) {
  const b = rowOf(bodyId); if (!b || b.body_type === 'native') return false;
  const to = b.body_type === 'npc' ? 'available' : 'expired';
  const r = D.run("UPDATE soul_bodies SET body_state = ?, owner_soul_id = '', updated_at = ? WHERE body_id = ? AND body_state IN ('reserved','occupied')", to, nowSec(), b.body_id);
  return (r.changes || 0) === 1;
}

/** Tạo bản chụp thân thể người chơi `sourceUserId` (đã giới hạn độ trung thực) — trạng thái 'reserved' cho người nhận. Trả body. */
function createImprint(sourceUserId, targetSoulId) {
  const live = captureLive(sourceUserId); if (!live) return null;
  const snap = clampImprint(live); const id = `imp_${crypto.randomBytes(8).toString('hex')}`; const t = nowSec();
  D.run("INSERT INTO soul_bodies (body_id, body_type, source_user_id, npc_template_id, body_state, snapshot_json, owner_soul_id, snapshot_hash, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)", id, 'player_imprint', sid(sourceUserId), '', 'reserved', JSON.stringify(snap), targetSoulId || '', hashOf(snap), t, t);
  return rowOf(id);
}
/** Kiểm tra bản chụp còn nguyên (hash khớp dữ liệu đã xác nhận). */
const intact = (b) => !!b && hashOf(b.snapshot) === b.snapshot_hash;

/** Danh mục thân thể người chơi này được THẤY (đủ điều kiện xuất hiện + cho phép chiếm hữu + còn trống). KHÔNG hiện thân thể không đủ điều kiện. */
function listFor(userId, { includeLocked = false } = {}) {
  const row = Cu.getCultivator(userId); if (!row) return [];
  const rows = D.all("SELECT body_id FROM soul_bodies WHERE body_type = 'npc' AND body_state = 'available'").map((r) => rowOf(r.body_id)).filter((b) => b && b.tpl);
  return rows.filter((b) => {
    const tp = b.tpl; if ((row.realm_index || 0) < (tp.appear && tp.appear.realm || 0)) return false;
    if (!tp.possession_allowed) return includeLocked;
    return true;
  }).sort((a, b) => a.tpl.realm_index - b.tpl.realm_index || a.tpl.name.localeCompare(b.tpl.name));
}

module.exports = { CFG, CAT, TC_NAMES, tcIdx, hashOf, captureLive, fromTemplate, clampImprint, briefOf, applySnapshot, syncCatalog, rowOf, transition, reserve, release, createImprint, intact, listFor, realmName, parse };
