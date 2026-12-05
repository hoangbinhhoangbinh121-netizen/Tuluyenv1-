'use strict';
/**
 * QUEST ENGINE — nhiệm vụ Đoạt Xá / Trùng Sinh / Thích Nghi. Lưu hoàn toàn trong DB (soul_quests), KHÔNG giữ trong RAM ⇒ sống sót qua khởi động lại.
 * Mọi chuyển trạng thái là UPDATE có điều kiện (… WHERE quest_state='active' AND quest_stage=?) và kiểm changes==1 ⇒ không nhận thưởng hai lần,
 * hai nút bấm cùng lúc chỉ một nút thắng. Chỉ có 1 nhiệm vụ possession/rebirth đang chạy trên mỗi người (chỉ mục duy nhất ux_soul_quests_one_active):
 * Đoạt Xá và Trùng Sinh không thể chạy đồng thời.
 * Mục tiêu (goal.kind): wait (giây kể từ khi vào giai đoạn) · stability (Ổn định hồn tối thiểu). Số liệu ở data/soulConfig2284.js.
 */
const D = require('../db');
const CFG = require('../data/soulConfig2284');
const Soul = require('./soul');
const { now: nowSec } = require('../util');

const sid = (x) => String(x);
const parse = (s) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
const defsOf = (type) => CFG.QUEST[type] || [];
const stageIdx = (type, stage) => defsOf(type).findIndex((s) => s.stage === stage);
const stageDef = (type, stage) => defsOf(type)[stageIdx(type, stage)] || null;
const hydrate = (q) => q ? { ...q, progress: parse(q.progress_json) } : null;

/** Nhiệm vụ đang chạy (possession|rebirth) của người chơi, hoặc loại cụ thể. */
const activeOf = (userId, type = null) => hydrate(type
  ? D.get("SELECT * FROM soul_quests WHERE user_id = ? AND quest_state = 'active' AND quest_type = ? ORDER BY created_at DESC LIMIT 1", sid(userId), type)
  : D.get("SELECT * FROM soul_quests WHERE user_id = ? AND quest_state = 'active' AND quest_type IN ('possession','rebirth') LIMIT 1", sid(userId)));
const byId = (id) => hydrate(D.get('SELECT * FROM soul_quests WHERE quest_id = ?', sid(id)));

/** Tạo nhiệm vụ mới (gọi trong transaction của nơi gọi). Ném lỗi nếu vi phạm "một nhiệm vụ đang chạy" ⇒ nơi gọi rollback. */
function create(userId, soulId, type, progress = {}, ttl = CFG.QUEST_TTL_SEC) {
  const first = defsOf(type)[0]; if (!first) throw new Error(`Loại nhiệm vụ không tồn tại: ${type}`);
  const t = nowSec(); const id = Soul.newId('q');
  try {
    D.run("INSERT INTO soul_quests (quest_id, user_id, soul_id, quest_type, quest_stage, quest_state, progress_json, created_at, updated_at, expires_at) VALUES (?,?,?,?,?,'active',?,?,?,?)", id, sid(userId), soulId, type, first.stage, JSON.stringify({ ...progress, stage_at: t }), t, t, t + ttl);
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) { const err = new Error('Đang có một nhiệm vụ Linh Hồn khác chưa kết thúc.'); err.code = 'QUEST_ACTIVE'; throw err; }
    throw e;
  }
  return id;
}

/** Đánh giá mục tiêu của giai đoạn hiện tại. Không ghi DB. */
function evaluate(q, t = nowSec()) {
  const def = stageDef(q.quest_type, q.quest_stage); if (!def) return { def: null, ready: false, goals: [], last: true };
  const p = q.progress; const prof = Soul.getSoulProfile(q.user_id);
  const goals = def.goals.map((g) => {
    if (g.kind === 'wait') { const left = Math.max(0, (p.stage_at || q.created_at) + g.v - t); return { kind: g.kind, done: left === 0, left, text: left ? `Chờ thêm ${fmtDur(left)}` : 'Đã đủ thời gian tĩnh tâm' }; }
    if (g.kind === 'stability') { const cur = Soul.stabilityOf(prof, t); return { kind: g.kind, done: cur >= g.v, left: 0, text: `Ổn định hồn ${Math.floor(cur)}/${g.v}` }; }
    return { kind: g.kind, done: false, left: 0, text: `Mục tiêu không hỗ trợ: ${g.kind}` };   // loại lạ ⇒ không bao giờ tự qua (an toàn)
  });
  const idx = stageIdx(q.quest_type, q.quest_stage);
  return { def, ready: goals.every((g) => g.done), goals, index: idx, total: defsOf(q.quest_type).length, last: idx === defsOf(q.quest_type).length - 1 };
}
function fmtDur(s) { s = Math.ceil(s); if (s >= 3600) return `${Math.floor(s / 3600)}g${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}p`; if (s >= 60) return `${Math.ceil(s / 60)} phút`; return `${s} giây`; }

/** Sang giai đoạn kế (nguyên tử). Trả { ok, stage } — ok=false nếu ai đó đã chuyển trước / nhiệm vụ không còn active. Không dùng cho giai đoạn cuối. */
function advance(q, extra = {}) {
  const ev = evaluate(q); if (!ev.ready || ev.last) return { ok: false, why: ev.last ? 'last' : 'notready' };
  const next = defsOf(q.quest_type)[ev.index + 1]; const t = nowSec();
  const prog = { ...q.progress, ...extra, stage_at: t };
  const r = D.run("UPDATE soul_quests SET quest_stage = ?, progress_json = ?, updated_at = ? WHERE quest_id = ? AND quest_state = 'active' AND quest_stage = ?", next.stage, JSON.stringify(prog), t, q.quest_id, q.quest_stage);
  return (r.changes || 0) === 1 ? { ok: true, stage: next.stage } : { ok: false, why: 'raced' };
}
/** Ghi thêm dữ liệu vào progress (không đổi giai đoạn), có điều kiện giai đoạn. */
function patch(q, extra) {
  const prog = { ...q.progress, ...extra };
  const r = D.run("UPDATE soul_quests SET progress_json = ?, updated_at = ? WHERE quest_id = ? AND quest_state = 'active' AND quest_stage = ?", JSON.stringify(prog), nowSec(), q.quest_id, q.quest_stage);
  return (r.changes || 0) === 1;
}
/** Kết thúc nhiệm vụ MỘT LẦN: trả true cho đúng 1 người gọi (khoá nhận thưởng). */
function finish(q, state) {
  const r = D.run("UPDATE soul_quests SET quest_state = ?, updated_at = ? WHERE quest_id = ? AND quest_state = 'active'", state, nowSec(), q.quest_id);
  return (r.changes || 0) === 1;
}
/** Các nhiệm vụ đã quá hạn (chưa xử lý). */
const dueExpired = (t = nowSec(), limit = 200) => D.all("SELECT * FROM soul_quests WHERE quest_state = 'active' AND expires_at > 0 AND expires_at < ? LIMIT ?", t, limit).map(hydrate);
const history = (userId, n = 10) => D.all('SELECT * FROM soul_quests WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', sid(userId), n).map(hydrate);

module.exports = { defsOf, stageDef, stageIdx, activeOf, byId, create, evaluate, advance, patch, finish, dueExpired, history, fmtDur };
