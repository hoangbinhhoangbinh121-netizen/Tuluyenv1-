'use strict';
/**
 * ĐOẠT XÁ NGƯỜI CHƠI — chỉ áp dụng cho người ĐÃ TỰ BẬT MỞ (`?doatxa mo`). KHÔNG chiếm tài khoản, KHÔNG xoá nhân vật, KHÔNG đổi cảnh giới/chỉ số/thể chất/linh căn/Nguyên Bảo.
 * Quy trình: Thí Luyện → Cộng Hưởng (nhiệm vụ Linh Hồn thường, progress.mode='plunder') → Gửi báo trước → mục tiêu có `noticeSec` để TỪ CHỐI → hết hạn mà không từ chối ⇒ thực thi.
 * Thực thi (một transaction): nạn nhân mất `loseRate` mỗi loại tài nguyên; người đoạt nhận `gainRate` của PHẦN MẤT (phần còn lại hao hụt). Mọi thứ ghi vào `soul_plunders.summary_json`
 * đủ để admin hoàn tác (`?soul hoantac <mã>`). Tiền tệ đi qua sổ cái; vật phẩm đi qua Inventory Service (inv_log).
 * Chuyển: Linh Thạch · Linh Tinh · vật phẩm giao dịch được & không khoá (kho + cột cũ) · trang bị CHƯA mặc & chưa khoá · công pháp / pháp bảo không đang trang bị · mảnh công pháp.
 * KHÔNG chuyển: Nguyên Bảo, cảnh giới/tu vi/chỉ số/thể chất/linh căn/chủng tộc, Linh Thú, vật phẩm nhiệm vụ/không giao dịch được, đồ đang mặc/dùng.
 */
const D = require('../db');
const CFG = require('../data/soulConfig2284');
const Cu = require('./cultivator');
const Soul = require('./soul');
const Quest = require('./soulQuest');
const Inv = require('./invsvc');
const Ledger = require('./ledger');
const L = require('./soulLifecycle');
const { now: nowSec } = require('../util');

const { tx, fail, base, preCheckPossession } = L._x;
const P = () => CFG.PLUNDER;
const sid = (x) => String(x);
const parseJson = (s, d = {}) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : d; } catch (_) { return d; } };
const realmName = (i) => require('./soulCompatibility').realmName(i);
const CURRENCY_IDS = new Set(['linh_thach', 'linh_tinh', 'nguyen_bao']);
const half = (n, rate) => Math.max(0, Math.floor(n * rate));
const byIdDesc = (a, b) => b - a;

const get = (id) => { const r = D.get('SELECT * FROM soul_plunders WHERE plunder_id = ?', sid(id)); return r ? { ...r, summary: parseJson(r.summary_json) } : null; };
const noticeOf = (victimId) => { const r = D.get("SELECT * FROM soul_plunders WHERE victim_id = ? AND status = 'notice'", sid(victimId)); return r ? { ...r, summary: parseJson(r.summary_json) } : null; };
const outgoingOf = (attackerId) => { const r = D.get("SELECT * FROM soul_plunders WHERE attacker_id = ? AND status = 'notice'", sid(attackerId)); return r ? { ...r, summary: parseJson(r.summary_json) } : null; };
const recentOf = (userId, n = 10) => D.all('SELECT * FROM soul_plunders WHERE attacker_id = ? OR victim_id = ? ORDER BY created_at DESC LIMIT ?', sid(userId), sid(userId), n).map((r) => ({ ...r, summary: parseJson(r.summary_json) }));

const isOpen = (profile) => !!(profile && Soul.extOf(profile).open_plunder);

// ---------------------------------------------------------------- mở / đóng
function setOpen(userId, on) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  if ((b.row.realm_index || 0) < Soul.unlockRealm()) return { ok: false, msg: `🔒 Đoạt Xá mở từ cảnh giới **${realmName(Soul.unlockRealm())}**.` };
  return tx(() => {
    const was = isOpen(b.profile);
    Soul.saveExt(userId, { open_plunder: on ? 1 : undefined });
    let note = '';
    if (!on) { const n = noticeOf(userId); if (n) { refuseRow(n, 'đóng Đoạt Xá'); note = '\n🛡️ Thông báo đang chờ đã bị huỷ — lần đoạt này **thất bại**.'; } }
    return { ok: true, open: !!on, msg: on
      ? `${was ? 'ℹ️ Bạn đã mở sẵn.' : '🔓 **Đã MỞ Đoạt Xá người chơi.**'}\nNgười chơi **cùng cảnh giới hoặc cao hơn bạn tối đa ${P().maxLower} bậc** có thể nhắm vào bạn. Mỗi lần họ phải qua thí luyện, bạn được **báo trước ${Math.round(P().noticeSec / 60)} phút** và có thể **từ chối** (\`?doatxa tuchoi\` hoặc nút trong tin nhắn riêng). Nếu không từ chối: bạn mất **${Math.round(P().loseRate * 100)}%** tài nguyên (không gồm Nguyên Bảo, cảnh giới, đồ đang mặc). Sau khi bị đoạt bạn được bảo hộ ${Math.round(P().immuneSec / 3600)} giờ. Đóng lại bất cứ lúc nào bằng \`?doatxa dong\`.`
      : `${was ? '🔒 **Đã ĐÓNG Đoạt Xá người chơi** — không ai đoạt được bạn.' : 'ℹ️ Bạn vốn đang đóng.'}${note}` };
  });
}

// ---------------------------------------------------------------- kiểm tra mục tiêu (dùng lúc bắt đầu VÀ lúc gửi báo trước)
function targetCheck(attackerRow, attackerProfile, targetId) {
  if (sid(targetId) === sid(attackerRow.user_id)) return '❌ Không thể tự đoạt chính mình.';
  if (require('./daohuuNpc').isNpcId(targetId)) return '🤖 Đạo hữu NPC không phải người chơi — không thể bị Đoạt Xá.';
  const tr = Cu.getCultivator(targetId); if (!tr) return '❌ Người này chưa tu tiên.';
  const tp = Soul.getSoulProfile(targetId);
  if (!isOpen(tp)) return '🛡️ Người này **chưa mở Đoạt Xá** — không thể đoạt (họ phải tự gõ `?doatxa mo`).';
  const t = nowSec(); const te = Soul.extOf(tp);
  if ((te.plunder_immune_until || 0) > t) return `🛡️ Người này vừa bị đoạt — được bảo hộ thêm ${Quest.fmtDur(te.plunder_immune_until - t)}.`;
  if (noticeOf(targetId)) return '⏳ Người này đang có một lần đoạt khác chờ xử lý.';
  const ar = attackerRow.realm_index || 0; const rr = tr.realm_index || 0;
  if (rr > ar + P().maxHigher) return `⚖️ Người này **cao cảnh giới hơn bạn** (${realmName(rr)} > ${realmName(ar)}) — không thể đoạt.`;
  if (rr < ar - P().maxLower) return `⚖️ Người này thấp hơn bạn quá ${P().maxLower} bậc cảnh giới (${realmName(rr)} so với ${realmName(ar)}) — không đáng để đoạt.`;
  const ae = Soul.extOf(attackerProfile);
  if ((ae.plunder_cd_until || 0) > t) return `⏳ Linh Hồn bạn còn đang hồi sức — đợi ${Quest.fmtDur(ae.plunder_cd_until - t)} nữa mới đoạt người khác được.`;
  const dec = D.get("SELECT updated_at FROM soul_plunders WHERE attacker_id = ? AND victim_id = ? AND status = 'refused' AND updated_at > ? ORDER BY updated_at DESC LIMIT 1", sid(attackerRow.user_id), sid(targetId), t - P().declineCdSec);
  if (dec) return `🚫 Người này vừa từ chối bạn — chờ thêm ${Quest.fmtDur(dec.updated_at + P().declineCdSec - t)} mới thử lại.`;
  return null;
}

// ---------------------------------------------------------------- bắt đầu (nhiệm vụ Thí Luyện)
function startPlunder(userId, targetId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  return tx(() => {
    const bad = preCheckPossession(b); if (bad) fail(bad);
    const why = targetCheck(b.row, b.profile, targetId); if (why) fail(why);
    const qid = Quest.create(userId, b.profile.soul_id, 'possession', { mode: 'plunder', target_id: sid(targetId), realm0: b.row.realm_index || 0 });
    Soul.logEvent(b.profile.soul_id, userId, 'plunder_start', '', '', { quest: qid, target: sid(targetId) });
    return { ok: true, msg: `🗡️ Bắt đầu **Đoạt Xá người chơi** nhắm vào <@${targetId}>.\nQua **Thí Luyện** và **Cộng Hưởng** rồi dùng \`?doatxa doat xacnhan\` để gửi báo trước. Mục tiêu sẽ được báo trước ${Math.round(P().noticeSec / 60)} phút và có quyền từ chối.` };
  });
}

// ---------------------------------------------------------------- gửi báo trước
function confirmPlunder(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  return tx(() => {
    const q = Quest.activeOf(userId, 'possession'); if (!q || q.progress.mode !== 'plunder') fail('❌ Bạn không có nhiệm vụ Đoạt Xá người chơi nào đang chạy.');
    const ev = Quest.evaluate(q); if (!ev.last || !ev.ready) fail(`⏳ Chưa tới bước cuối (đang ở **${ev.def ? ev.def.name : q.quest_stage}**).`);
    const targetId = q.progress.target_id; const why = targetCheck(b.row, b.profile, targetId);
    if (why) { Quest.finish(q, 'failed'); fail(`${why}\nNhiệm vụ bị huỷ — bạn không mất gì.`); }
    const cost = P().stabilityCost; const st = Soul.stabilityOf(b.profile);
    if (st < cost) fail(`🌫️ Ổn Định hồn không đủ (${Math.floor(st)}/${cost}).`);
    if (!Quest.finish(q, 'done')) fail('⏳ Nhiệm vụ vừa được xử lý ở nơi khác.');
    const t = nowSec(); const id = Soul.newId('pl');
    D.run("INSERT INTO soul_plunders (plunder_id, attacker_id, victim_id, status, notice_at, expires_at, summary_json, created_at, updated_at) VALUES (?,?,?,'notice',?,?,?,?,?)", id, sid(userId), sid(targetId), t, t + P().noticeSec, JSON.stringify({ quest: q.quest_id }), t, t);
    Soul.setStability(userId, st - cost); Soul.saveExt(userId, { plunder_cd_until: t + P().attackerCdSec });
    Soul.logEvent(b.profile.soul_id, userId, 'plunder_notice', '', '', { plunder: id, target: sid(targetId), cost });
    return { ok: true, plunder_id: id, msg: `📨 Đã **báo trước** cho <@${targetId}> (mã \`${id}\`). Họ có **${Math.round(P().noticeSec / 60)} phút** để từ chối; nếu không, việc đoạt tự thực hiện và bạn sẽ nhận kết quả.\nHao Ổn Định hồn ${cost} · hồi sức ${Math.round(P().attackerCdSec / 3600)} giờ.` };
  });
}

// ---------------------------------------------------------------- từ chối
function refuseRow(n, why = '') {
  const t = nowSec();
  const r = D.run("UPDATE soul_plunders SET status = 'refused', updated_at = ?, summary_json = ? WHERE plunder_id = ? AND status = 'notice'", t, JSON.stringify({ ...n.summary, refused: why || 'từ chối' }), n.plunder_id);
  if ((r.changes || 0) !== 1) return false;
  const vp = Soul.getSoulProfile(n.victim_id); if (vp) Soul.logEvent(vp.soul_id, n.victim_id, 'plunder_refuse', '', '', { plunder: n.plunder_id, attacker: n.attacker_id, why });
  const ap = Soul.getSoulProfile(n.attacker_id); if (ap) Soul.logEvent(ap.soul_id, n.attacker_id, 'plunder_refused', '', '', { plunder: n.plunder_id, victim: n.victim_id });
  return true;
}
function refuse(victimId, plunderId = null) {
  return tx(() => {
    const n = noticeOf(victimId); if (!n || (plunderId && n.plunder_id !== plunderId)) fail('📭 Không có lần đoạt nào đang chờ bạn từ chối (có thể đã hết hạn hoặc đã xử lý).');
    if (!refuseRow(n, 'từ chối')) fail('⏳ Việc này vừa được xử lý ở nơi khác.');
    return { ok: true, plunder: n, msg: `🛡️ Bạn đã **TỪ CHỐI** lần đoạt của <@${n.attacker_id}> — không mất gì. Họ phải chờ ${Math.round(P().declineCdSec / 60)} phút mới thử lại với bạn được.` };
  });
}

// ---------------------------------------------------------------- chuyển tài nguyên
const ownedSet = (v) => Cu.parseIntSet(v);
const joinSet = (s) => [...s].sort((a, b) => a - b).join(',');
function cpEquipped(row) { return new Set(Cu.equippedCongphapTiers(row)); }

/** Tính & ÁP DỤNG chuyển tài nguyên trong transaction hiện tại. Trả summary (đủ để hoàn tác). */
function transferAll(id, victimId, attackerId) {
  const loseR = P().loseRate; const gainR = P().gainRate; const out = { cur: {}, items: [], gear: { gained: [], destroyed: [] }, cp: { lost: [], gained: [], levels: {} }, pb: { lost: [], gained: [] }, frag: [] };
  // 1) tiền tệ — sổ cái
  for (const cur of Ledger.CURRENCIES) {
    const have = Cu.getCultivator(victimId)[cur] || 0; const lost = half(have, loseR); if (lost <= 0) continue;
    const r1 = Ledger.apply(victimId, -lost, { currency: cur, reason: 'doat_xa_nguoi', ref: id, key: `plunder:${id}:v:${cur}` }); if (!r1.ok) throw new Error(`ledger victim ${cur}: ${r1.msg}`);
    const gain = half(lost, gainR); let got = 0;
    if (gain > 0) { const r2 = Ledger.apply(attackerId, gain, { currency: cur, reason: 'doat_xa_nguoi', ref: id, key: `plunder:${id}:a:${cur}` }); if (!r2.ok) throw new Error(`ledger attacker ${cur}: ${r2.msg}`); got = gain; }
    out.cur[cur] = { lost, gain: got };
  }
  // 2) vật phẩm (kho + cột cũ) — Inventory Service
  for (const e of Inv.list(victimId)) {
    const it = e.item; if (!it || CURRENCY_IDS.has(e.id) || (it.legacy_col && CURRENCY_IDS.has(it.legacy_col))) continue;
    if (Inv.tradeBlock(it) || Inv.isLocked(victimId, e.id, e.q)) continue;
    const lost = half(e.qty, loseR); if (lost <= 0) continue;
    if (!Inv.take(victimId, e.id, lost, { q: e.q, why: `doat_xa:${id}` })) throw new Error(`take ${e.id}`);
    const want = half(lost, gainR); const got = want > 0 ? Inv.add(attackerId, e.id, want, { q: e.q, why: `doat_xa:${id}` }) : 0;
    out.items.push({ id: e.id, q: e.q, lost, gain: got });
  }
  // 3) trang bị chưa mặc & chưa khoá: mất 1/2 (phẩm thấp trước); người đoạt nhận phần tốt nhất của số đã mất, còn lại huỷ (có lưu để hoàn tác)
  { const rows = D.all('SELECT * FROM gear WHERE user_id = ? AND equipped = 0 AND locked = 0 ORDER BY q ASC, enh ASC, gear_id ASC', sid(victimId));
    const lostRows = rows.slice(0, half(rows.length, loseR)); const gainN = half(lostRows.length, gainR);
    const best = [...lostRows].sort((a, b) => (b.q - a.q) || (b.enh - a.enh) || (b.gear_id - a.gear_id)).slice(0, gainN); const bestIds = new Set(best.map((r) => r.gear_id));
    for (const r of lostRows) {
      if (bestIds.has(r.gear_id)) { const c = D.run('UPDATE gear SET user_id = ?, equipped = 0 WHERE gear_id = ? AND user_id = ? AND equipped = 0', sid(attackerId), r.gear_id, sid(victimId)); if (c.changes !== 1) throw new Error(`gear ${r.gear_id}`); out.gear.gained.push(r.gear_id); }
      else { const ext = D.get('SELECT * FROM v20_gear WHERE gear_id = ?', r.gear_id) || null; D.run('DELETE FROM v20_gear WHERE gear_id = ?', r.gear_id); const c = D.run('DELETE FROM gear WHERE gear_id = ? AND user_id = ? AND equipped = 0', r.gear_id, sid(victimId)); if (c.changes !== 1) throw new Error(`gear del ${r.gear_id}`); out.gear.destroyed.push({ row: r, ext }); }
    }
  }
  // 4) công pháp & pháp bảo (không đang trang bị): mất 1/2 (bậc thấp trước), người đoạt nhận bậc cao nhất trong số mất mà chưa có
  { const vr = Cu.getCultivator(victimId); const ar = Cu.getCultivator(attackerId);
    const vOwn = ownedSet(vr.cong_phap_owned); const eq = cpEquipped(vr); const cand = [...vOwn].filter((x) => !eq.has(x)).sort((a, b) => a - b);
    const lost = cand.slice(0, half(cand.length, loseR)); const aOwn = ownedSet(ar.cong_phap_owned);
    const gainable = [...lost].sort(byIdDesc).filter((x) => !aOwn.has(x)).slice(0, half(lost.length, gainR));
    if (lost.length) { lost.forEach((x) => vOwn.delete(x)); const lv = Cu.congphapLevelsMap(vr); for (const x of lost) { if (lv[x]) out.cp.levels[x] = lv[x]; delete lv[x]; }
      Cu.updateCultivator(victimId, { cong_phap_owned: joinSet(vOwn) }); Cu.saveCongphapLevels(victimId, lv);
      if (gainable.length) { gainable.forEach((x) => aOwn.add(x)); Cu.updateCultivator(attackerId, { cong_phap_owned: joinSet(aOwn) }); }
      out.cp.lost = lost; out.cp.gained = gainable; }
    const pvOwn = ownedSet(vr.phap_bao_owned); const pEq = Number(vr.phap_bao_equipped || 0); const pc = [...pvOwn].filter((x) => x !== pEq).sort((a, b) => a - b);
    const plost = pc.slice(0, half(pc.length, loseR)); const paOwn = ownedSet(ar.phap_bao_owned); const pgain = [...plost].sort(byIdDesc).filter((x) => !paOwn.has(x)).slice(0, half(plost.length, gainR));
    if (plost.length) { plost.forEach((x) => pvOwn.delete(x)); Cu.updateCultivator(victimId, { phap_bao_owned: joinSet(pvOwn) });
      if (pgain.length) { pgain.forEach((x) => paOwn.add(x)); Cu.updateCultivator(attackerId, { phap_bao_owned: joinSet(paOwn) }); }
      out.pb.lost = plost; out.pb.gained = pgain; }
  }
  // 5) mảnh công pháp
  for (const f of D.all('SELECT frag_id, qty FROM congphap_fragments WHERE user_id = ? AND qty > 0', sid(victimId))) {
    const lost = half(f.qty, loseR); if (lost <= 0) continue; const gain = half(lost, gainR);
    D.run('UPDATE congphap_fragments SET qty = qty - ? WHERE user_id = ? AND frag_id = ? AND qty >= ?', lost, sid(victimId), f.frag_id, lost);
    if (gain > 0) D.run('INSERT INTO congphap_fragments (user_id, frag_id, qty) VALUES (?,?,?) ON CONFLICT(user_id, frag_id) DO UPDATE SET qty = qty + excluded.qty', sid(attackerId), f.frag_id, gain);
    out.frag.push({ id: f.frag_id, lost, gain });
  }
  return out;
}

/** Thực thi một thông báo đã tới hạn. Mọi bước trong một transaction; điều kiện thay đổi (đã đóng mở, mất cảnh giới…) ⇒ huỷ không mất gì. */
function execute(plunderId) {
  return tx(() => {
    const n = get(plunderId); if (!n || n.status !== 'notice') fail('Không còn ở trạng thái chờ.');
    const t = nowSec(); const vp = Soul.getSoulProfile(n.victim_id); const vr = Cu.getCultivator(n.victim_id); const ar = Cu.getCultivator(n.attacker_id); const ap = Soul.getSoulProfile(n.attacker_id);
    const cancel = (m) => { D.run("UPDATE soul_plunders SET status = 'cancelled', updated_at = ?, summary_json = ? WHERE plunder_id = ? AND status = 'notice'", t, JSON.stringify({ ...n.summary, cancelled: m }), n.plunder_id); return { ok: true, cancelled: true, plunder: get(n.plunder_id), msg: `⛔ Lần đoạt bị huỷ: ${m}. Không ai mất gì.` }; };
    if (!vr || !ar || !vp || !ap) return cancel('dữ liệu một bên không còn');
    if (!isOpen(vp)) return cancel('mục tiêu đã đóng Đoạt Xá');
    const rr = vr.realm_index || 0; const aRealm = ar.realm_index || 0;
    if (rr > aRealm + P().maxHigher || rr < aRealm - P().maxLower) return cancel('chênh lệch cảnh giới không còn hợp lệ');
    if ((Soul.extOf(vp).plunder_immune_until || 0) > t) return cancel('mục tiêu đang được bảo hộ');
    if (require('./maintenance').isOn()) fail('bảo trì');
    const r = D.run("UPDATE soul_plunders SET status = 'done', executed_at = ?, updated_at = ? WHERE plunder_id = ? AND status = 'notice'", t, t, n.plunder_id);
    if ((r.changes || 0) !== 1) fail('Đã xử lý ở nơi khác.');
    const sum = transferAll(n.plunder_id, n.victim_id, n.attacker_id);
    D.run('UPDATE soul_plunders SET summary_json = ? WHERE plunder_id = ?', JSON.stringify({ ...n.summary, ...sum }), n.plunder_id);
    Soul.saveExt(n.victim_id, { plunder_immune_until: t + P().immuneSec });
    Soul.logEvent(vp.soul_id, n.victim_id, 'plunder_victim', '', '', { plunder: n.plunder_id, attacker: n.attacker_id });
    Soul.logEvent(ap.soul_id, n.attacker_id, 'plunder_win', '', '', { plunder: n.plunder_id, victim: n.victim_id });
    return { ok: true, plunder: get(n.plunder_id), summary: sum, msg: describe(sum, 'attacker') };
  });
}

// ---------------------------------------------------------------- mô tả kết quả
const fmt = (n) => Number(n).toLocaleString('vi-VN');
function describe(sum, side = 'attacker') {
  const k = side === 'victim' ? 'lost' : 'gain'; const verb = side === 'victim' ? 'mất' : 'nhận';
  const lines = [];
  for (const [cur, v] of Object.entries(sum.cur || {})) if (v[k] > 0) lines.push(`• ${cur === 'linh_tinh' ? 'Linh Tinh' : 'Linh Thạch'}: ${verb} **${fmt(v[k])}**`);
  const items = (sum.items || []).filter((x) => x[k] > 0); if (items.length) { const nm = (id) => { try { const c = require('./catalog17'); return (c.I.BY_ID[id] || {}).name || id; } catch (_) { return id; } };
    lines.push(`• Vật phẩm (${items.length} loại): ${items.slice(0, 8).map((x) => `${nm(x.id)} ×${fmt(x[k])}`).join(', ')}${items.length > 8 ? ` … +${items.length - 8}` : ''}`); }
  const g = sum.gear || { gained: [], destroyed: [] }; const gN = side === 'victim' ? g.gained.length + g.destroyed.length : g.gained.length; if (gN) lines.push(`• Trang bị: ${verb} **${gN}** món`);
  const c = sum.cp || { lost: [], gained: [] }; const cN = side === 'victim' ? c.lost.length : c.gained.length; if (cN) lines.push(`• Công pháp: ${verb} **${cN}** quyển (tầng ${(side === 'victim' ? c.lost : c.gained).join(', ')})`);
  const p = sum.pb || { lost: [], gained: [] }; const pN = side === 'victim' ? p.lost.length : p.gained.length; if (pN) lines.push(`• Pháp bảo: ${verb} **${pN}** món (tầng ${(side === 'victim' ? p.lost : p.gained).join(', ')})`);
  const fr = (sum.frag || []).filter((x) => x[k] > 0); if (fr.length) lines.push(`• Mảnh công pháp: ${verb} ${fr.reduce((s, x) => s + x[k], 0)} mảnh`);
  const head = side === 'victim' ? '💀 **BỊ ĐOẠT XÁ** — bạn đã mất:' : '🗡️ **ĐOẠT XÁ THÀNH CÔNG** — bạn nhận được:';
  return `${head}\n${lines.length ? lines.join('\n') : '_(đối phương gần như trắng tay)_'}`;
}

// ---------------------------------------------------------------- hoàn tác (admin)
function revert(plunderId, byAdmin = '') {
  return tx(() => {
    const n = get(plunderId); if (!n) fail('❌ Không có mã này.'); if (n.status !== 'done') fail(`❌ Chỉ hoàn tác được lần đã thực thi (trạng thái: ${n.status}).`);
    const s = n.summary; const id = n.plunder_id; const v = n.victim_id; const a = n.attacker_id; const short = [];
    for (const [cur, x] of Object.entries(s.cur || {})) {
      const r1 = Ledger.apply(v, x.lost, { currency: cur, reason: 'hoan_tac_doat_xa', ref: id, key: `plunder:${id}:rv:v:${cur}` }); if (!r1.ok) throw new Error('ledger revert victim');
      const have = Cu.getCultivator(a)[cur] || 0; const back = Math.min(have, x.gain);
      if (back > 0) Ledger.apply(a, -back, { currency: cur, reason: 'hoan_tac_doat_xa', ref: id, key: `plunder:${id}:rv:a:${cur}` }); if (back < x.gain) short.push(`${cur} thiếu ${fmt(x.gain - back)}`);
    }
    for (const x of s.items || []) {
      Inv.add(v, x.id, x.lost, { q: x.q, why: `hoan_tac:${id}` });
      if (x.gain > 0) { const have = Inv.qty(a, x.id, x.q); const back = Math.min(have, x.gain); if (back > 0) Inv.take(a, x.id, back, { q: x.q, why: `hoan_tac:${id}` }); if (back < x.gain) short.push(`${x.id} thiếu ${x.gain - back}`); }
    }
    for (const gid of (s.gear && s.gear.gained) || []) { const c = D.run('UPDATE gear SET user_id = ?, equipped = 0 WHERE gear_id = ? AND user_id = ?', sid(v), gid, sid(a)); if (c.changes !== 1) short.push(`trang bị #${gid} không còn ở người đoạt`); }
    for (const d of (s.gear && s.gear.destroyed) || []) {
      const cols = Object.keys(d.row); D.run(`INSERT OR IGNORE INTO gear (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((k) => d.row[k]));
      if (d.ext) { const ec = Object.keys(d.ext); D.run(`INSERT OR IGNORE INTO v20_gear (${ec.join(',')}) VALUES (${ec.map(() => '?').join(',')})`, ...ec.map((k) => d.ext[k])); }
    }
    { const vr = Cu.getCultivator(v); const ar = Cu.getCultivator(a); const vOwn = ownedSet(vr.cong_phap_owned); const aOwn = ownedSet(ar.cong_phap_owned);
      for (const x of s.cp.lost || []) vOwn.add(x); for (const x of s.cp.gained || []) aOwn.delete(x);
      Cu.updateCultivator(v, { cong_phap_owned: joinSet(vOwn) }); Cu.updateCultivator(a, { cong_phap_owned: joinSet(aOwn) });
      const lv = Cu.congphapLevelsMap(Cu.getCultivator(v)); for (const [k, val] of Object.entries(s.cp.levels || {})) lv[k] = val; Cu.saveCongphapLevels(v, lv);
      const pv = ownedSet(vr.phap_bao_owned); const pa = ownedSet(ar.phap_bao_owned); for (const x of s.pb.lost || []) pv.add(x); for (const x of s.pb.gained || []) pa.delete(x);
      Cu.updateCultivator(v, { phap_bao_owned: joinSet(pv) }); Cu.updateCultivator(a, { phap_bao_owned: joinSet(pa) });
    }
    for (const f of s.frag || []) {
      D.run('INSERT INTO congphap_fragments (user_id, frag_id, qty) VALUES (?,?,?) ON CONFLICT(user_id, frag_id) DO UPDATE SET qty = qty + excluded.qty', sid(v), f.id, f.lost);
      if (f.gain > 0) D.run('UPDATE congphap_fragments SET qty = MAX(0, qty - ?) WHERE user_id = ? AND frag_id = ?', f.gain, sid(a), f.id);
    }
    D.run("UPDATE soul_plunders SET status = 'reverted', updated_at = ?, summary_json = ? WHERE plunder_id = ?", nowSec(), JSON.stringify({ ...s, reverted_by: sid(byAdmin) }), id);
    Soul.saveExt(v, { plunder_immune_until: undefined });
    const vp = Soul.getSoulProfile(v); if (vp) Soul.logEvent(vp.soul_id, v, 'plunder_revert', '', '', { plunder: id, by: sid(byAdmin), short });
    return { ok: true, short, msg: `↩️ Đã hoàn tác \`${id}\`: trả lại cho <@${v}> toàn bộ phần bị mất; thu hồi từ <@${a}> phần đã nhận (nếu còn).${short.length ? `\n⚠️ Không thu hồi đủ: ${short.join('; ')}.` : ''}` };
  });
}

// ---------------------------------------------------------------- vòng nền
const dueNotices = (t = nowSec()) => D.all("SELECT * FROM soul_plunders WHERE status = 'notice' AND notified = 0 ORDER BY created_at LIMIT 50").map((r) => ({ ...r, summary: parseJson(r.summary_json) }));
const dueExecutions = (t = nowSec()) => D.all("SELECT * FROM soul_plunders WHERE status = 'notice' AND expires_at <= ? ORDER BY expires_at LIMIT 50", t).map((r) => ({ ...r, summary: parseJson(r.summary_json) }));
const markNotified = (id) => D.run('UPDATE soul_plunders SET notified = 1 WHERE plunder_id = ?', sid(id));
const pendingResults = () => D.all("SELECT * FROM soul_plunders WHERE status IN ('done','cancelled') AND result_notified = 0 ORDER BY updated_at LIMIT 50").map((r) => ({ ...r, summary: parseJson(r.summary_json) }));
const markResultNotified = (id) => D.run('UPDATE soul_plunders SET result_notified = 1 WHERE plunder_id = ?', sid(id));
/** Thực thi các thông báo tới hạn (đồng bộ). Trả danh sách kết quả. */
function runDue(t = nowSec()) {
  const out = []; for (const n of dueExecutions(t)) { try { const r = execute(n.plunder_id); out.push({ id: n.plunder_id, ok: r.ok, cancelled: !!r.cancelled, msg: r.msg }); } catch (e) { console.error('[plunder execute]', n.plunder_id, e.message); out.push({ id: n.plunder_id, ok: false, msg: e.message }); } }
  return out;
}

module.exports = { isOpen, setOpen, targetCheck, startPlunder, confirmPlunder, refuse, execute, revert, describe, get, noticeOf, outgoingOf, recentOf,
  dueNotices, markNotified, pendingResults, markResultNotified, runDue, transferAll, P };
