'use strict';
/**
 * GIFCODE v22.6 — mã quà tặng do Admin tự tạo/quản lý (không cần sửa source), chạy CHUNG một cửa với hệ mã cũ.
 *  • Một cửa nhập: redeem() — mã GIFCODE (DB) được tra trước; không có thì rơi về hệ mã cũ (inventory.redeemCode: CODE_DEFINITIONS + redeemed_codes + duyệt admin) — mã cũ, lịch sử cũ giữ NGUYÊN.
 *  • Trao thưởng chỉ qua Inventory Service (invsvc) + Cu.updateCultivator; toàn bộ nhận quà nằm trong MỘT D.transaction:
 *      kiểm tra → tăng used_count có điều kiện → ghi gifcode_claims (UNIQUE code_id,user_id,n) → cộng quà. Lỗi ở bất kỳ bước nào ⇒ ROLLBACK (không mất lượt, không nhận nửa vời).
 *  • Không phân biệt hoa/thường (code_norm = IN HOA không khoảng trắng); khoá DB chặn nhận trùng kể cả khi hai lệnh đua nhau.
 *  • Quà hợp lệ = Linh Thạch / Linh Tinh (số nguyên dương, có trần) + vật phẩm ID CHÍNH THỨC của danh mục (parse bằng invsvc.parseList).
 */
const D = require('../db');
const Cu = require('./cultivator');
const Inv = require('./invsvc');
const K = require('./constants');
const { I } = require('./catalog17');
const { now, int } = require('../util');

const VN_OFF = 7 * 3600;                         // giờ Việt Nam (UTC+7)
const CODE_RE = /^[A-Z0-9_-]{3,32}$/;
const MAX_CUR = 1e10;                            // trần Linh Thạch / Linh Tinh mỗi mã
const MAX_LINES = 20;

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
// Chuẩn hoá tên mã: bỏ khoảng trắng, IN HOA, BỎ DẤU tiếng Việt (bàn phím điện thoại hay tự thêm dấu: dedao → đêđạo), ký tự lạ ngoài chữ/số/-/_ bị bỏ.
const normCode = (raw) => String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'D').normalize('NFKC').replace(/[\s\u200b-\u200d\ufeff]+/g, '').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
const fmtNum = (n) => Number(n).toLocaleString('vi-VN');
const fmtTs = (t) => (t ? `<t:${int(t)}:f>` : '—');
const isAdmin = (id) => (K.ADMIN_CODE_APPROVER_IDS || []).some((x) => String(x) === String(id));

// ------------------------------------------------------------------ đọc dữ liệu
const byNorm = (norm) => D.get('SELECT * FROM gifcodes WHERE code_norm = ?', norm) || null;
const byId = (id) => D.get('SELECT * FROM gifcodes WHERE id = ?', id) || null;
const rewardsOf = (g) => { try { const r = JSON.parse(g.rewards || '{}'); return { linh_thach: int(r.linh_thach) || 0, linh_tinh: int(r.linh_tinh) || 0, items: Array.isArray(r.items) ? r.items : [] }; } catch (_) { return { linh_thach: 0, linh_tinh: 0, items: [] }; } };
const scopeText = (g) => (g.scope === 'all' ? 'Mọi server' : `Server ${String(g.scope).slice(6)}`);
const realmName = (i) => (K.REALMS[i] ? K.REALMS[i].name : `#${i}`);

/** Trạng thái hiện tại: 'revoked' | 'locked' | 'not_started' | 'expired' | 'exhausted' | 'active'. */
function statusOf(g, t = now()) {
  if (g.deleted) return 'revoked';
  if (g.locked) return 'locked';
  if (g.start_at && t < g.start_at) return 'not_started';
  if (g.end_at && t >= g.end_at) return 'expired';
  if (g.max_uses > 0 && g.used_count >= g.max_uses) return 'exhausted';
  return 'active';
}
const STATUS_TEXT = { revoked: '🗑️ Đã thu hồi', locked: '🔒 Đang khóa', not_started: '⏳ Chưa bắt đầu', expired: '⌛ Hết hạn', exhausted: '📭 Hết lượt', active: '🟢 Đang hoạt động' };

function rewardLines(r) {
  const out = [];
  if (r.linh_thach) out.push(`💎 **${fmtNum(r.linh_thach)}** Linh Thạch`);
  if (r.linh_tinh) out.push(`🌠 **${fmtNum(r.linh_tinh)}** Linh Tinh`);
  if (r.items && r.items.length) out.push(`🎒 ${Inv.fmtItems(r.items)}`);
  return out;
}

// ------------------------------------------------------------------ phân tích cấu hình do Admin nhập
/** "Linh Thạch x5000" / "Linh Tinh 3" / "Tên vật phẩm x2, ..." → { linh_thach, linh_tinh, items:[{id,q,qty}] } */
function parseRewards(text) {
  const parts = String(text || '').split(/[\n;,]+/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return { ok: false, err: 'Chưa nhập phần thưởng.' };
  if (parts.length > MAX_LINES) return { ok: false, err: `Tối đa ${MAX_LINES} dòng phần thưởng.` };
  const r = { linh_thach: 0, linh_tinh: 0, items: [] }; const itemParts = [];
  for (const p of parts) {
    const m = /^(.*?)\s*(?:[x×*:=]|\s)\s*([\d.,_]+)$/i.exec(p);
    const nm = m ? fold(m[1]) : fold(p);
    if (nm === 'linh thach' || nm === 'linh tinh') {
      if (!m) return { ok: false, err: `Thiếu số lượng cho "${p}".` };
      const n = Number.parseInt(m[2].replace(/[.,_]/g, ''), 10);
      if (!Number.isSafeInteger(n) || n <= 0 || n > MAX_CUR) return { ok: false, err: `Số lượng ${p} không hợp lệ (1–${fmtNum(MAX_CUR)}).` };
      r[nm === 'linh thach' ? 'linh_thach' : 'linh_tinh'] += n;
    } else itemParts.push(p);
  }
  if (r.linh_thach > MAX_CUR || r.linh_tinh > MAX_CUR) return { ok: false, err: 'Tổng tiền tệ vượt trần cho phép.' };
  if (itemParts.length) {
    const pl = Inv.parseList(itemParts.join(', '));
    if (!pl.ok) return { ok: false, err: pl.err };
    for (const x of pl.items) {
      const it = I.BY_ID[x.id];
      if (!it) return { ok: false, err: `Vật phẩm không tồn tại trong danh mục: ${x.id}` };
      if (!Number.isInteger(x.qty) || x.qty <= 0 || x.qty > it.stack_limit) return { ok: false, err: `Số lượng của ${it.name} không hợp lệ.` };
    }
    r.items = pl.items.map((x) => ({ id: x.id, q: x.q || 0, qty: x.qty }));
  }
  if (!r.linh_thach && !r.linh_tinh && !r.items.length) return { ok: false, err: 'Chưa có phần thưởng hợp lệ.' };
  return { ok: true, rewards: r };
}
function rewardsToText(r) {
  const out = [];
  if (r.linh_thach) out.push(`Linh Thạch x${r.linh_thach}`);
  if (r.linh_tinh) out.push(`Linh Tinh x${r.linh_tinh}`);
  for (const x of r.items || []) { const it = I.BY_ID[x.id]; out.push(`${it ? it.name : x.id}${x.q ? ` (${I.qName(x.q)})` : ''} x${x.qty}`); }
  return out.join('\n');
}

/** Giờ Việt Nam: "2026-12-31 23:59" · "31/12/2026 23:59" · "+30d" / "+12h" / "+90m" (tính từ bây giờ) · "0"/"khong"/rỗng = không đặt. */
function parseTime(s) {
  const t = String(s ?? '').trim(); const f = fold(t);
  if (!t || f === '0' || f === 'khong' || f === 'none' || f === '-') return { ok: true, ts: 0 };
  let m = /^\+(\d+)\s*([dhm])$/i.exec(t);
  if (m) { const n = Number(m[1]); const k = { d: 86400, h: 3600, m: 60 }[m[2].toLowerCase()]; return { ok: true, ts: now() + n * k }; }
  let y; let mo; let d; let hh = 0; let mi = 0;
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(t);
  if (m) { [y, mo, d] = [m[1], m[2], m[3]]; hh = m[4] || 0; mi = m[5] || 0; } else {
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(t);
    if (!m) return { ok: false, err: `Thời gian "${t}" sai định dạng (dùng 2026-12-31 23:59 hoặc 31/12/2026 23:59 hoặc +30d; 0 = không đặt).` };
    [d, mo, y] = [m[1], m[2], m[3]]; hh = m[4] || 0; mi = m[5] || 0;
  }
  [y, mo, d, hh, mi] = [y, mo, d, hh, mi].map(Number);
  const ts = Math.floor(Date.UTC(y, mo - 1, d, hh, mi) / 1000) - VN_OFF;
  const chk = new Date((ts + VN_OFF) * 1000);
  if (!Number.isFinite(ts) || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d || hh > 23 || mi > 59) return { ok: false, err: `Ngày giờ "${t}" không tồn tại.` };
  return { ok: true, ts };
}
const timeToText = (ts) => (ts ? new Date((ts + VN_OFF) * 1000).toISOString().slice(0, 16).replace('T', ' ') : '0');

function parseRealm(s) {
  const t = String(s ?? '').trim(); if (!t || fold(t) === 'khong' || t === '-') return { ok: true, idx: null };
  if (/^\d+$/.test(t)) { const n = Number(t); return n >= 0 && n < K.REALMS.length ? { ok: true, idx: n } : { ok: false, err: `Cảnh giới #${n} không tồn tại (0–${K.REALMS.length - 1}).` }; }
  const f = fold(t); const i = K.REALMS.findIndex((r) => fold(r.name) === f);
  return i >= 0 ? { ok: true, idx: i } : { ok: false, err: `Không có cảnh giới "${t}" (gõ số 0–${K.REALMS.length - 1} hoặc tên đại cảnh giới, vd: Tiên Đế).` };
}
function parseScope(s, guildId) {
  const t = fold(s); if (!t || t === 'all' || t === 'tat ca' || t === 'moi server') return { ok: true, scope: 'all' };
  if (t === 'server' || t === 'guild' || t === 'nay') return guildId ? { ok: true, scope: `guild:${guildId}` } : { ok: false, err: 'Phạm vi "server" cần dùng lệnh trong server.' };
  const m = /^(?:guild:)?(\d{15,25})$/.exec(t);
  return m ? { ok: true, scope: `guild:${m[1]}` } : { ok: false, err: 'Phạm vi: all (mọi server) · server (server này) · hoặc ID server.' };
}
/** Khối "khóa=giá trị" mỗi dòng → cấu hình. base = giá trị hiện có (khi sửa). */
function parseConfig(text, base = {}, guildId = '') {
  const cfg = { max_uses: 0, per_user: 1, start_at: 0, end_at: 0, min_realm: 0, max_realm: -1, scope: 'all', public: 0, only_users: '', ...base };
  const ALIAS = { luot: 'max_uses', soluot: 'max_uses', toida: 'max_uses', max: 'max_uses', moitk: 'per_user', moitaikhoan: 'per_user', mottk: 'per_user', batdau: 'start_at', start: 'start_at', hethan: 'end_at', ketthuc: 'end_at', end: 'end_at',
    canhgioi: 'min_realm', canhgioitoithieu: 'min_realm', canhgioitoida: 'max_realm', phamvi: 'scope', congkhai: 'public', public: 'public', nguoichoi: 'only_users', riengcho: 'only_users', chicho: 'only_users', userid: 'only_users' };
  for (const line of String(text || '').split('\n')) {
    const l = line.trim(); if (!l) continue;
    const m = /^([^=:]+?)\s*[=:]\s*(.*)$/.exec(l);
    if (!m) return { ok: false, err: `Dòng cấu hình "${l}" phải có dạng khóa=giá trị.` };
    const key = ALIAS[fold(m[1]).replace(/[\s_-]+/g, '')]; const v = m[2].trim();
    if (!key) return { ok: false, err: `Khóa "${m[1].trim()}" không hợp lệ (luot · moi_tk · bat_dau · het_han · canh_gioi · canh_gioi_toi_da · pham_vi · cong_khai · nguoi_choi).` };
    if (key === 'max_uses' || key === 'per_user' || key === 'public') {
      const n = /^\d+$/.test(v) ? Number(v) : (key === 'max_uses' && (fold(v) === 'khong' || fold(v) === 'vo han') ? 0 : NaN);
      if (!Number.isSafeInteger(n) || n < 0 || n > 1e9) return { ok: false, err: `"${m[1].trim()}" phải là số nguyên không âm.` };
      if (key === 'per_user' && n < 1) return { ok: false, err: 'moi_tk phải ≥ 1.' };
      if (key === 'public' && n > 1) return { ok: false, err: 'cong_khai là 0 hoặc 1.' };
      cfg[key] = n;
    } else if (key === 'start_at' || key === 'end_at') { const r = parseTime(v); if (!r.ok) return r; cfg[key] = r.ts; }
    else if (key === 'min_realm') { const r = parseRealm(v); if (!r.ok) return r; cfg.min_realm = r.idx === null ? 0 : r.idx; }
    else if (key === 'max_realm') { const r = parseRealm(v); if (!r.ok) return r; cfg.max_realm = r.idx === null ? -1 : r.idx; }
    else if (key === 'only_users') {
      if (!v || fold(v) === 'khong' || fold(v) === 'tat ca' || v === '0' || v === '-') cfg.only_users = '';
      else {
        const ids = v.split(/[\s,;]+/).map((x) => x.replace(/[<@!>]/g, '')).filter(Boolean);
        if (!ids.length || ids.length > 50 || ids.some((x) => !/^\d{15,25}$/.test(x))) return { ok: false, err: 'nguoi_choi phải là ID Discord (15–25 chữ số), nhiều người cách nhau bằng dấu phẩy; 0 = ai cũng nhập được.' };
        cfg.only_users = [...new Set(ids)].join(',');
      }
    } else if (key === 'scope') { const r = parseScope(v, guildId); if (!r.ok) return r; cfg.scope = r.scope; }
  }
  if (cfg.start_at && cfg.end_at && cfg.end_at <= cfg.start_at) return { ok: false, err: 'Thời gian kết thúc phải SAU thời gian bắt đầu.' };
  if (cfg.max_realm >= 0 && cfg.max_realm < cfg.min_realm) return { ok: false, err: 'Cảnh giới tối đa phải ≥ cảnh giới tối thiểu.' };
  return { ok: true, cfg };
}
const configToText = (g) => [
  `luot=${g.max_uses}`, `moi_tk=${g.per_user}`, `bat_dau=${timeToText(g.start_at)}`, `het_han=${timeToText(g.end_at)}`,
  `canh_gioi=${g.min_realm}`, `canh_gioi_toi_da=${g.max_realm >= 0 ? g.max_realm : 'khong'}`, `pham_vi=${g.scope === 'all' ? 'all' : g.scope.slice(6)}`, `cong_khai=${g.public ? 1 : 0}`, `nguoi_choi=${g.only_users || 0}`,
].join('\n');

// ------------------------------------------------------------------ quản trị
function legacyHas(norm) { try { return !!require('./inventory').CODES[norm]; } catch (_) { return false; } }

/** Tạo mã mới. o = { code, rewardsText, configText, description, notice, adminId, guildId, system } */
function createCode(o) {
  const norm = normCode(o.code);
  if (!CODE_RE.test(norm)) return { ok: false, error: 'Tên mã chỉ gồm chữ không dấu, số, "-" hoặc "_" (3–32 ký tự).' };
  if (legacyHas(norm)) return { ok: false, error: `Tên **${norm}** trùng một mã cũ của hệ thống — hãy chọn tên khác.` };
  if (byNorm(norm)) return { ok: false, error: `Mã **${norm}** đã tồn tại (kể cả mã đã thu hồi — lịch sử luôn được giữ). Hãy chọn tên khác hoặc dùng sửa mã.` };
  const rw = parseRewards(o.rewardsText); if (!rw.ok) return { ok: false, error: rw.err };
  const cf = parseConfig(o.configText, {}, o.guildId); if (!cf.ok) return { ok: false, error: cf.err };
  const c = cf.cfg; const t = now();
  if (c.end_at && c.end_at <= t) return { ok: false, error: 'Thời gian kết thúc đã qua — mã sẽ hết hạn ngay khi tạo.' };
  const desc = String(o.description || '').trim().slice(0, 500); const notice = String(o.notice || '').trim().slice(0, 500);
  const r = D.run(`INSERT INTO gifcodes (code_norm, code, description, notice, rewards, max_uses, per_user, start_at, end_at, min_realm, max_realm, scope, public, only_users, system, created_by, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, norm, norm, desc, notice, JSON.stringify(rw.rewards), c.max_uses, c.per_user, c.start_at, c.end_at, c.min_realm, c.max_realm, c.scope, c.public, c.only_users, o.system || '', String(o.adminId || ''), t, t);
  return { ok: true, gc: byId(r.lastInsertRowid) };
}
/** Sửa mã (giữ used_count & lịch sử). Trường undefined = giữ nguyên. */
function editCode(code, o) {
  const g = byNorm(normCode(code)); if (!g || g.deleted) return { ok: false, error: `Không có mã **${normCode(code)}** (hoặc đã thu hồi).` };
  let rewards = g.rewards;
  if (o.rewardsText !== undefined) { const rw = parseRewards(o.rewardsText); if (!rw.ok) return { ok: false, error: rw.err }; rewards = JSON.stringify(rw.rewards); }
  let c = { max_uses: g.max_uses, per_user: g.per_user, start_at: g.start_at, end_at: g.end_at, min_realm: g.min_realm, max_realm: g.max_realm, scope: g.scope, public: g.public, only_users: g.only_users };
  if (o.configText !== undefined) { const cf = parseConfig(o.configText, c, o.guildId); if (!cf.ok) return { ok: false, error: cf.err }; c = cf.cfg; }
  D.run(`UPDATE gifcodes SET description = ?, notice = ?, rewards = ?, max_uses = ?, per_user = ?, start_at = ?, end_at = ?, min_realm = ?, max_realm = ?, scope = ?, public = ?, only_users = ?, updated_at = ? WHERE id = ?`,
    o.description !== undefined ? String(o.description).trim().slice(0, 500) : g.description, o.notice !== undefined ? String(o.notice).trim().slice(0, 500) : g.notice,
    rewards, c.max_uses, c.per_user, c.start_at, c.end_at, c.min_realm, c.max_realm, c.scope, c.public, c.only_users, now(), g.id);
  return { ok: true, gc: byId(g.id) };
}
function setLocked(code, locked) {
  const g = byNorm(normCode(code)); if (!g || g.deleted) return { ok: false, error: `Không có mã **${normCode(code)}** (hoặc đã thu hồi).` };
  if (!!g.locked === !!locked) return { ok: false, error: `Mã **${g.code}** ${locked ? 'đã bị khóa từ trước' : 'đang mở sẵn'}.` };
  D.run('UPDATE gifcodes SET locked = ?, updated_at = ? WHERE id = ?', locked ? 1 : 0, now(), g.id);
  return { ok: true, gc: byId(g.id) };
}
/** Thu hồi (xóa MỀM): mã không còn nhập được; lịch sử nhận quà và tên mã được giữ (không cho dùng lại tên). */
function revokeCode(code) {
  const g = byNorm(normCode(code)); if (!g) return { ok: false, error: `Không có mã **${normCode(code)}**.` };
  if (g.deleted) return { ok: false, error: `Mã **${g.code}** đã được thu hồi từ trước.` };
  D.run('UPDATE gifcodes SET deleted = 1, updated_at = ? WHERE id = ?', now(), g.id);
  return { ok: true, gc: byId(g.id) };
}
function listCodes({ includeRevoked = false } = {}) { return D.all(`SELECT * FROM gifcodes ${includeRevoked ? '' : 'WHERE deleted = 0'} ORDER BY id DESC LIMIT 100`); }
function statsOf(code) {
  const g = byNorm(normCode(code)); if (!g) return null;
  const c = D.get('SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS u, MIN(ts) AS first, MAX(ts) AS last FROM gifcode_claims WHERE code_id = ?', g.id);
  const recent = D.all('SELECT user_id, ts FROM gifcode_claims WHERE code_id = ? ORDER BY id DESC LIMIT 5', g.id);
  return { gc: g, claims: c.n, users: c.u, first: c.first, last: c.last, recent, status: statusOf(g) };
}
function totals() {
  const t = D.get('SELECT COUNT(*) AS codes, COALESCE(SUM(used_count),0) AS used FROM gifcodes WHERE deleted = 0');
  const a = D.all('SELECT * FROM gifcodes WHERE deleted = 0').filter((g) => statusOf(g) === 'active').length;
  return { codes: t.codes, used: t.used, active: a };
}

// ------------------------------------------------------------------ người chơi
class GrantError extends Error {}
function grantInTx(userId, g, why) {
  const r = rewardsOf(g); const got = { linh_thach: 0, linh_tinh: 0, items: [] };
  if (r.linh_thach > 0) { if (!Cu.updateCultivator(userId, { linh_thach: new Cu.Delta(r.linh_thach) })) throw new GrantError('Không cộng được Linh Thạch.'); got.linh_thach = r.linh_thach; }
  if (r.linh_tinh > 0) { if (!Cu.updateCultivator(userId, { linh_tinh: new Cu.Delta(r.linh_tinh) })) throw new GrantError('Không cộng được Linh Tinh.'); got.linh_tinh = r.linh_tinh; }
  for (const x of r.items) {
    const it = I.BY_ID[x.id]; if (!it) throw new GrantError(`Vật phẩm ${x.id} không còn trong danh mục.`);
    const g2 = Inv.add(userId, x.id, x.qty, { q: x.q || 0, why });
    if (g2 < x.qty) throw new GrantError(`Kho đầy: không nhận hết **${it.name}** (nhận được ${g2}/${x.qty}). Dọn kho rồi nhập lại — mã CHƯA bị tính lượt.`);
    got.items.push({ id: x.id, q: x.q || 0, qty: x.qty });
  }
  return got;
}
/** Kiểm tra điều kiện nhận (không ghi gì). → null nếu hợp lệ, hoặc chuỗi lỗi. */
function whyNot(g, row, guildId, claimedBefore, t = now()) {
  const st = statusOf(g, t);
  const code = g.code;
  if (st === 'revoked') return `❌ Mã **${code}** không tồn tại hoặc đã bị thu hồi.`;
  if (st === 'locked') return `🔒 Mã **${code}** đang bị tạm khóa.`;
  if (st === 'not_started') return `⏳ Mã **${code}** chưa đến giờ nhận (bắt đầu ${fmtTs(g.start_at)}).`;
  if (st === 'expired') return `⌛ Mã **${code}** đã hết hạn.`;
  if (st === 'exhausted') return `📭 Mã **${code}** đã hết lượt nhận (giới hạn ${g.max_uses}).`;
  if (g.only_users && !g.only_users.split(',').includes(String(row.user_id ?? ''))) return `🔐 Mã **${code}** là mã riêng — không dành cho tài khoản của bạn.`;
  if (g.scope !== 'all' && g.scope !== `guild:${guildId || ''}`) return `🌐 Mã **${code}** không áp dụng ở server này.`;
  if (row.realm_index < g.min_realm) return `🔰 Mã **${code}** cần cảnh giới tối thiểu **${realmName(g.min_realm)}**.`;
  if (g.max_realm >= 0 && row.realm_index > g.max_realm) return `🔰 Mã **${code}** chỉ dành cho cảnh giới tối đa **${realmName(g.max_realm)}**.`;
  if (claimedBefore >= g.per_user) return `❌ Bạn đã nhận mã **${code}** rồi${g.per_user > 1 ? ` (tối đa ${g.per_user} lần/tài khoản)` : ' — mỗi tài khoản chỉ nhận một lần'}.`;
  return null;
}
/** Nhận mã GIFCODE (DB). → { ok, msg, got?, gc? } — đúng một transaction. */
function claim(userId, guildId, rawCode) {
  const norm = normCode(rawCode); const uid = String(userId);
  try {
    return D.transaction(() => {
      const g = byNorm(norm); if (!g) return { ok: false, notFound: true };
      const row = Cu.getCultivator(uid); if (!row) return { ok: false, msg: '❌ Bạn chưa bắt đầu tu tiên, dùng `/batdau` trước.' };
      const before = D.get('SELECT COUNT(*) AS n FROM gifcode_claims WHERE code_id = ? AND user_id = ?', g.id, uid).n;
      const bad = whyNot(g, row, guildId, before); if (bad) return { ok: false, msg: bad };
      const up = D.run('UPDATE gifcodes SET used_count = used_count + 1 WHERE id = ? AND locked = 0 AND deleted = 0 AND (max_uses = 0 OR used_count < max_uses)', g.id);
      if (up.changes !== 1) return { ok: false, msg: `📭 Mã **${g.code}** đã hết lượt nhận.` };
      const got = grantInTx(uid, g, `gifcode ${g.code}`);
      D.run('INSERT INTO gifcode_claims (code_id, user_id, n, guild_id, ts, rewards) VALUES (?,?,?,?,?,?)', g.id, uid, before + 1, String(guildId || ''), now(), JSON.stringify(got));
      const lines = rewardLines(got);
      const msg = `✅ Nhận GIFCODE **${g.code}** thành công!${g.description ? `\n_${g.description}_` : ''}\n${lines.join('\n')}${g.notice ? `\n\n📣 ${g.notice}` : ''}\n\nVào **Kho Đồ** để xem vật phẩm.`;
      return { ok: true, msg, got, gc: g };
    });
  } catch (e) {
    if (e instanceof GrantError) return { ok: false, msg: `⚠️ ${e.message}` };
    if (/UNIQUE/i.test(String(e.message))) return { ok: false, msg: '❌ Bạn đã nhận mã này rồi (yêu cầu trùng lặp bị chặn).' };
    console.error('⚠️ gifcode claim:', e.message);
    return { ok: false, msg: '⚠️ Có lỗi khi trao quà — **không có gì bị trừ hay cộng**, hãy thử lại sau.' };
  }
}
/** MỘT cửa nhập mã cho cả /nhapgifcode, /nhapcode và ô "Nhập Code" của Kho Đồ. → [message, requestId|null] */
function redeem(userId, member, guildId, rawCode) {
  const Inv0 = require('./inventory');
  const norm = normCode(rawCode);
  if (!norm) return ['❌ Vui lòng nhập mã code.', null];
  const row = Cu.getCultivator(userId);
  if (!row) return ['❌ Bạn chưa bắt đầu tu tiên, dùng `/batdau` trước.', null];
  if (byNorm(norm)) { const r = claim(userId, guildId, norm); return [r.msg, null]; }
  const res = Inv0.redeemCode(userId, member, rawCode);   // hệ mã cũ: giữ nguyên hành vi
  if (/không tồn tại hoặc đã hết hạn/.test(res[0]) && norm !== String(rawCode || '').trim().toUpperCase()) res[0] += `\n_(Bot đọc mã bạn gõ là **${norm}** — kiểm tra lại chính tả; bàn phím điện thoại có thể tự thêm dấu.)_`;
  return res;
}

const mask = (c) => (c.length <= 4 ? `${c[0]}***` : `${c.slice(0, 2)}${'*'.repeat(Math.min(8, c.length - 4))}${c.slice(-2)}`);
/** Thông tin mã cho người chơi (có tên mã → xem chi tiết nếu mã còn tồn tại; không có → danh sách mã đang hoạt động). */
function infoFor(userId, guildId, rawCode) {
  const row = Cu.getCultivator(userId);
  if (rawCode) {
    const g = byNorm(normCode(rawCode)); if (!g || g.deleted || (g.only_users && !g.only_users.split(',').includes(String(userId)))) return null;
    return { one: g, status: statusOf(g), claimed: D.get('SELECT COUNT(*) AS n FROM gifcode_claims WHERE code_id = ? AND user_id = ?', g.id, String(userId)).n };
  }
  const list = D.all('SELECT * FROM gifcodes WHERE deleted = 0 ORDER BY id DESC LIMIT 50').filter((g) => statusOf(g) === 'active' && (g.scope === 'all' || g.scope === `guild:${guildId || ''}`) && (!g.only_users || g.only_users.split(',').includes(String(userId))));
  return { list: list.map((g) => ({ g, shown: g.public ? g.code : mask(g.code), claimed: D.get('SELECT COUNT(*) AS n FROM gifcode_claims WHERE code_id = ? AND user_id = ?', g.id, String(userId)).n, eligible: !!row && row.realm_index >= g.min_realm && (g.max_realm < 0 || row.realm_index <= g.max_realm) })) };
}
/** Lịch sử nhận quà của người chơi: GIFCODE mới (có thưởng) + mã cũ (cultivators.redeemed_codes — chỉ tên). */
function historyOf(userId, n = 15) {
  const mine = D.all('SELECT c.ts, c.n, c.rewards, g.code FROM gifcode_claims c JOIN gifcodes g ON g.id = c.code_id WHERE c.user_id = ? ORDER BY c.id DESC LIMIT ?', String(userId), n)
    .map((x) => { let r = {}; try { r = JSON.parse(x.rewards); } catch (_) { /* bỏ qua */ } return { ts: x.ts, code: x.code, n: x.n, rewards: r }; });
  const row = Cu.getCultivator(userId); const legacy = [];
  if (row && row.redeemed_codes) {
    let CODES = {}; try { CODES = require('./inventory').CODES; } catch (_) { /* bỏ qua */ }
    for (const c of String(row.redeemed_codes).split(',').map((x) => x.trim().toUpperCase()).filter(Boolean)) legacy.push({ code: c, label: CODES[c] ? CODES[c].label : '' });
  }
  return { mine, legacy };
}

// ------------------------------------------------------------------ mã hệ thống: DEDAO2026 (tạo đúng MỘT lần)
const DEDAO = { code: 'DEDAO2026', flag: 'gifcode226_dedao2026', maxUses: 100, days: 30,
  rewards: 'Rương Tự Chọn Chứng Đạo x1, Đan Tẩy Tủy Nửa Tác Dụng x1',
  description: 'GIFCODE độc quyền cộng đồng Thiên Tông — mừng Đại Đế giáng lâm.', notice: 'Mở **Kho Đồ → Rương Chứng Đạo** để chọn 1 gói nguyên liệu hỗ trợ Chứng Đạo. Đan Tẩy Tủy Nửa Tác Dụng dùng ở Kho Đồ.' };
/** Mã RIÊNG tặng một người chơi (chỉ tài khoản đó nhập được). Admin đổi quà/lượt/hạn bằng /suagifcode; muốn tặng người khác: /taogifcode + dòng nguoi_choi=<ID>. */
const VIP = { code: 'THIENAN2026', flag: 'gifcode226_thienan2026', userId: '1532766525490987068',
  rewards: 'Linh Thạch x2000000000, Linh Tinh x300, Rương Thần Bí x5, Đan Dược Phá Giới x5, Đan Tẩy Tủy Nửa Tác Dụng x1, Rương Tự Chọn Chứng Đạo x1',
  description: 'Thiên Ân riêng tặng đạo hữu — tri ân đồng hành cùng Thiên Tông.', notice: 'Chúc đạo hữu tu hành thuận lợi, sớm chứng đạo thành Đế!' };

/** Gọi khi bot khởi động. Cờ bot_flags đảm bảo mỗi mã hệ thống chỉ được tạo MỘT lần: Admin đã xóa/sửa/khóa thì lần khởi động sau KHÔNG tạo lại, KHÔNG đặt lại lượt. */
function ensureOne(def, spec) {
  try {
    if (D.get('SELECT value FROM bot_flags WHERE key = ?', def.flag)) return { code: def.code, created: false, why: 'flag' };
    if (byNorm(def.code)) { D.run('INSERT OR REPLACE INTO bot_flags (key, value) VALUES (?, ?)', def.flag, 'exists'); return { code: def.code, created: false, why: 'exists' }; }
    const r = createCode({ code: def.code, rewardsText: def.rewards, description: def.description, notice: def.notice, adminId: 'system', system: spec.system, configText: spec.config });
    if (!r.ok) { console.error(`⚠️ ${def.code} chưa phát hành (phần thưởng/cấu hình không hợp lệ):`, r.error); return { code: def.code, created: false, why: r.error }; }
    D.run('INSERT OR REPLACE INTO bot_flags (key, value) VALUES (?, ?)', def.flag, String(now()));
    console.log(`🎁 Đã phát hành GIFCODE ${def.code} (một lần duy nhất).`);
    return { code: def.code, created: true, gc: r.gc };
  } catch (e) { console.error(`⚠️ ensureSystemCodes(${def.code}):`, e.message); return { code: def.code, created: false, why: e.message }; }
}
function ensureSystemCodes() {
  const t = now();
  return [
    ensureOne(DEDAO, { system: 'dedao2026', config: `luot=${DEDAO.maxUses}\nmoi_tk=1\nbat_dau=0\nhet_han=${timeToText(t + DEDAO.days * 86400)}\ncanh_gioi=0\npham_vi=all\ncong_khai=1` }),
    ensureOne(VIP, { system: 'thienan2026', config: `luot=1\nmoi_tk=1\nbat_dau=0\nhet_han=0\ncanh_gioi=0\npham_vi=all\ncong_khai=0\nnguoi_choi=${VIP.userId}` }),
  ];
}

module.exports = {
  normCode, fold, isAdmin, byNorm, rewardsOf, rewardLines, rewardsToText, statusOf, STATUS_TEXT, scopeText, realmName, fmtTs,
  parseRewards, parseTime, parseRealm, parseScope, parseConfig, configToText, timeToText,
  createCode, editCode, setLocked, revokeCode, listCodes, statsOf, totals,
  whyNot, claim, redeem, infoFor, historyOf, ensureSystemCodes, DEDAO, VIP, mask,
};
