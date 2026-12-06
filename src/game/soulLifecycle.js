'use strict';
/**
 * LIFECYCLE — vòng đời Linh Hồn: Đoạt Xá (Tầm Thân → Thí Luyện → Cộng Hưởng → Dung Hợp), Hiến Thân (lời mời hai bước xác nhận), Trùng Sinh (Hồi Cố → Vấn Tâm → Nghiệp Quả → Lục Đạo Chuyển Sinh)
 * và dọn dẹp định kỳ. Mọi bước thay đổi dữ liệu nằm trong MỘT transaction DB: lỗi ở đâu cũng ROLLBACK toàn bộ, không để lại trạng thái dở dang.
 * Giao diện/lệnh KHÔNG chứa logic: chỉ gọi các hàm ở đây và hiển thị { ok, msg, ... }.
 * Nguyên tắc: Đoạt Xá chỉ đổi thân thể TRONG GAME của chính người gọi; không chiếm tài khoản Discord, không xoá nhân vật người khác, không chuyển tài sản.
 */
const D = require('../db');
const CFG = require('../data/soulConfig2284');
const Cu = require('./cultivator');
const T = require('./talent');
const K = require('./constants');
const Soul = require('./soul');
const Body = require('./soulBody');
const Compat = require('./soulCompatibility');
const Inh = require('./soulInheritance');
const Quest = require('./soulQuest');
const { now: nowSec } = require('../util');

const sid = (x) => String(x);
class Fail extends Error {}
const fail = (msg) => { throw new Fail(msg); };
/** Chạy fn trong transaction; Fail ⇒ { ok:false, msg } (đã rollback), lỗi lạ ⇒ ném lên. */
function tx(fn) {
  try { const r = D.transaction(fn); return r && typeof r === 'object' && 'ok' in r ? r : { ok: true, ...(r || {}) }; }
  catch (e) { if (e instanceof Fail) return { ok: false, msg: e.message }; if (e && e.code === 'QUEST_ACTIVE') return { ok: false, msg: `⏳ ${e.message}` }; throw e; }
  finally { /* cache hiệu ứng có thể đã bị làm bẩn bởi giao dịch bị huỷ */ }
}
const realmName = Compat.realmName;
const raceRowOf = (uid) => D.get('SELECT race_id, bloodline_id FROM race_state WHERE user_id = ?', sid(uid));
const pct = (x) => `${Math.round(x * 10) / 10}`;

// ---------------------------------------------------------------- chung
function base(userId) {
  if (!Soul.enabled()) return { err: '🔒 Hệ thống Linh Hồn đang tạm đóng.' };
  const row = Cu.getCultivator(userId); if (!row) return { err: '❌ Bạn chưa bắt đầu tu tiên.' };
  const profile = Soul.ensureProfile(userId); if (!profile) return { err: '❌ Không tạo được hồ sơ Linh Hồn.' };
  return { row, profile };
}
const onNative = (p) => p.current_body_id === p.origin_body_id;
function compatFor(row, profile, snap) { return Compat.score(Compat.soulOf(row, raceRowOf(row.user_id), Soul.stabilityOf(profile)), Compat.bodyOf(snap)); }

/** Tổng quan phục vụ giao diện (đọc thuần). */
function overview(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const { row, profile } = b; const eb = Soul.getEffectiveBody(userId); const quest = Quest.activeOf(userId); const adapt = Quest.activeOf(userId, 'adaptation');
  const legacy = D.all('SELECT * FROM soul_legacy WHERE soul_id = ? ORDER BY cycle, legacy_type', profile.soul_id).map((r) => ({ ...r, data: Soul.parse(r.legacy_data) }));
  const body = eb.body; const live = Body.captureLive(userId);
  return {
    ok: true, row, profile, lockLeft: Math.max(0, (Soul.extOf(profile).lock_until || 0) - nowSec()), ext: eb.ext, body, bodyBrief: Body.briefOf(live), isNative: onNative(profile), stability: Soul.stabilityOf(profile),
    penalty: eb.penalty, capRealm: eb.capRealm, compat: eb.ext.compat == null ? null : eb.ext.compat, quest, questEval: quest ? Quest.evaluate(quest) : null, adapt,
    legacy, perks: legacy.filter((l) => l.legacy_type === 'perk').map((l) => l.data.perk),
    unlocked: (row.realm_index || 0) >= Soul.unlockRealm(), rebirthUnlocked: (row.realm_index || 0) >= Soul.rebirthRealm(),
    unlockRealm: Soul.unlockRealm(), rebirthRealm: Soul.rebirthRealm(),
    plunder: (() => { try { const PL = require('./soulPlunder'); const e = Soul.extOf(profile); const t = nowSec(); return { open: PL.isOpen(profile), immuneLeft: Math.max(0, (e.plunder_immune_until || 0) - t), cdLeft: Math.max(0, (e.plunder_cd_until || 0) - t), incoming: PL.noticeOf(userId), outgoing: PL.outgoingOf(userId) }; } catch (_) { return null; } })(),
  };
}

// ---------------------------------------------------------------- ĐOẠT XÁ
function preCheckPossession(b) {
  const { row, profile } = b;
  if ((row.realm_index || 0) < Soul.unlockRealm()) return `🔒 Đoạt Xá mở từ cảnh giới **${realmName(Soul.unlockRealm())}** (bạn đang ở ${realmName(row.realm_index || 0)}).`;
  const lk = (Soul.extOf(profile).lock_until || 0) - nowSec();
  if (lk > 0) return `🔒 Linh Hồn đang bị **phản phệ** — Đoạt Xá bị khoá thêm ${Quest.fmtDur(lk)}.`;
  if (Quest.activeOf(row.user_id)) return '⏳ Bạn đang có một nhiệm vụ Linh Hồn chưa kết thúc (Đoạt Xá/Trùng Sinh không chạy song song). Dùng `?doatxa hientrang`.';
  if (Soul.stabilityOf(profile) < CFG.MIN_STABILITY_TO_START) return `🌫️ Linh Hồn đang bất ổn (${Math.floor(Soul.stabilityOf(profile))}/${CFG.STABILITY_MAX}). Cần ≥ ${CFG.MIN_STABILITY_TO_START} — hãy chờ hồi phục.`;
  return null;
}
/** Danh sách thân thể NPC người này được thấy, kèm độ tương thích và lý do bị khoá (nếu `all`). */
function catalog(userId, { all = false } = {}) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const out = [];
  for (const body of Body.listFor(userId, { includeLocked: all })) {
    const why = Compat.eligibility(b.row, body.tpl, Soul.unlockRealm()); const comp = compatFor(b.row, b.profile, body.snapshot);
    out.push({ body, tpl: body.tpl, compat: comp, why });
  }
  return { ok: true, items: out, row: b.row, profile: b.profile, unlocked: !preCheckPossession(b) || (b.row.realm_index || 0) >= Soul.unlockRealm() };
}
function previewBody(userId, bodyId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const body = Body.rowOf(bodyId); if (!body) return { ok: false, msg: '❌ Không tìm thấy thân thể này.' };
  if (body.body_type === 'npc' && (b.row.realm_index || 0) < ((body.tpl && body.tpl.appear && body.tpl.appear.realm) || 0)) return { ok: false, msg: '🌫️ Thân thể này chưa hiện ra với bạn.' };
  if (body.body_type !== 'npc' && body.owner_soul_id !== b.profile.soul_id) return { ok: false, msg: '🌫️ Thân thể này không dành cho bạn.' };
  const comp = compatFor(b.row, b.profile, body.snapshot); const why = body.tpl ? Compat.eligibility(b.row, body.tpl, Soul.unlockRealm()) : [];
  const backlash = Compat.backlashChance(b.row.realm_index || 0, (body.snapshot && body.snapshot.realm_index) || 0);
  return { ok: true, body, compat: comp, why, backlash, cost: Math.round((100 - comp.score) * CFG.STABILITY_COST_FACTOR * 10) / 10, row: b.row };
}

/** Bắt đầu Đoạt Xá thân thể NPC (hoặc bản chụp đã dành riêng cho bạn). Nguyên tử: giữ chỗ + tạo nhiệm vụ cùng một transaction. */
function startPossession(userId, bodyId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const bad = preCheckPossession(b); if (bad) return { ok: false, msg: bad };
  return tx(() => {
    const { row, profile } = b; const body = Body.rowOf(bodyId); if (!body) fail('❌ Không tìm thấy thân thể này.');
    if (body.body_type === 'native') fail('❌ Đây là thân thể gốc — dùng `?doatxa trove` để trở về.');
    if (body.body_id === profile.current_body_id) fail('❌ Linh Hồn đang ở trong thân thể này rồi.');
    if (body.body_type === 'npc') {
      const why = Compat.eligibility(row, body.tpl || {}, Soul.unlockRealm()); if (!body.tpl) fail('❌ Mẫu thân thể không còn trong danh mục.'); if (why.length) fail(`🔒 Chưa đủ điều kiện: ${why.join('; ')}.`);
      if ((row.realm_index || 0) < ((body.tpl.appear && body.tpl.appear.realm) || 0)) fail('🌫️ Thân thể này chưa hiện ra với bạn.');
    } else if (body.owner_soul_id !== profile.soul_id) fail('🌫️ Thân thể này không dành cho bạn.');
    const comp = compatFor(row, profile, body.snapshot);
    if (!comp.ok) fail(comp.tooSmall ? `💔 Thân thể quá nhỏ so với Linh Hồn (trần hiệu lực ${comp.capName}, thấp hơn cảnh giới của bạn ${comp.overload} bậc > ${CFG.COMPAT.maxOverload}). Linh Hồn bị bài xích.` : `💔 Độ tương thích **${comp.score}/100** — dưới ngưỡng tối thiểu **${comp.minScore}**. Linh Hồn sẽ bị bài xích, không thể bắt đầu.`);
    if (body.body_state === 'available') { if (!Body.reserve(body.body_id, profile.soul_id)) fail('⚔️ Thân thể này vừa bị người khác giữ chỗ. Hãy chọn thân thể khác.'); }
    else if (!(body.body_state === 'reserved' && body.owner_soul_id === profile.soul_id)) fail('⚔️ Thân thể này hiện không còn trống.');
    const qid = Quest.create(userId, profile.soul_id, 'possession', { body_id: body.body_id, compat0: comp.score });
    Soul.logEvent(profile.soul_id, userId, 'possession_start', profile.current_body_id, body.body_id, { compat: comp.score, quest: qid });
    return { quest_id: qid, compat: comp, body, msg: `🕯️ **Tầm Thân** hoàn tất — Linh Hồn đã khoá mục tiêu **${body.tpl ? body.tpl.name : 'thân thể hiến tặng'}** (tương thích ${comp.score}/100). Bước kế: **Thí Luyện Linh Hồn**.` };
  });
}

/** Tiến hành bước kế của nhiệm vụ đang chạy (Đoạt Xá hoặc Trùng Sinh). Không bao giờ tự Dung Hợp/Chuyển Sinh — hai bước cuối cần xác nhận riêng. */
function continueQuest(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const q = Quest.activeOf(userId); if (!q) return { ok: false, msg: 'Bạn không có nhiệm vụ Linh Hồn nào đang chạy.' };
  const ev = Quest.evaluate(q);
  if (q.quest_type === 'rebirth') return rebirthContinue(userId, q, ev);
  if (ev.last && q.progress.mode === 'plunder') return { ok: true, needConfirm: true, quest: q, eval: ev, msg: `🗡️ Đã tới bước cuối **Đoạt Xá người chơi** — dùng nút **Gửi báo trước** (hoặc \`?doatxa doat xacnhan\`). Mục tiêu sẽ được báo trước và có quyền từ chối.` };
  if (ev.last) return { ok: true, needConfirm: true, quest: q, eval: ev, msg: `🔥 Đã tới **${ev.def.name}** — dùng nút **Xác nhận Dung Hợp** (hoặc \`?doatxa batdau xacnhan\`). Đây là bước không thể quay lại.` };
  if (!ev.ready) return { ok: false, quest: q, eval: ev, msg: `⏳ **${ev.def.name}** chưa xong:\n${ev.goals.filter((g) => !g.done).map((g) => `• ${g.text}`).join('\n')}` };
  const r = Quest.advance(q); if (!r.ok) return { ok: false, msg: '⏳ Nhiệm vụ vừa được xử lý ở nơi khác. Xem lại bằng `?doatxa hientrang`.' };
  Soul.logEvent(b.profile.soul_id, userId, 'quest_stage', '', '', { quest: q.quest_id, from: q.quest_stage, to: r.stage });
  const nd = Quest.stageDef(q.quest_type, r.stage); return { ok: true, advanced: true, stage: r.stage, msg: `✨ Hoàn tất **${ev.def.name}**. Giai đoạn kế: **${nd.name}**.` };
}

let rng = () => require('node:crypto').randomInt(0, 1e6) / 1e6;
/** Chỉ dùng cho kiểm thử: đặt bộ sinh số ngẫu nhiên (trả số trong [0,1)); không truyền = trở về mặc định. */
const setRng = (fn) => { rng = fn || (() => require('node:crypto').randomInt(0, 1e6) / 1e6); };
/** Hạ Thể Chất `n` bậc (tiến độ + biến dị về 0). Hạ cả thể chất đang dùng lẫn bản chụp thân gốc (nếu đang ở thân mượn, để hình phạt không "bốc hơi" khi trở về). Trả { from, to, dropped }. */
function dropTheChat(userId, profile, n) {
  const names = Body.TC_NAMES; const row = Cu.getCultivator(userId); const from = row.the_chat || names[0];
  const lower = (name) => names[Math.max(0, Body.tcIdx(name) - n)];
  const to = lower(from);
  if (to !== from) Cu.updateCultivator(userId, { the_chat: to, ...T.tcFields(to), the_chat_stage: 0, the_chat_prog: 0, the_chat_bien_di: '', the_chat_pity: 0 });
  if (onNative(profile)) { const live = Body.captureLive(userId); D.run('UPDATE soul_bodies SET snapshot_json = ?, snapshot_hash = ?, updated_at = ? WHERE body_id = ?', JSON.stringify(live), Body.hashOf(live), nowSec(), profile.origin_body_id); }
  else { const nat = Body.rowOf(profile.origin_body_id); if (nat) { const sn = nat.snapshot; const nt = lower(sn.tc.name); if (nt !== sn.tc.name) { sn.tc = { ...sn.tc, name: nt, stage: 0, prog: 0, variant: '', pity: 0 }; D.run('UPDATE soul_bodies SET snapshot_json = ?, snapshot_hash = ?, updated_at = ? WHERE body_id = ?', JSON.stringify(sn), Body.hashOf(sn), nowSec(), nat.body_id); } } }
  return { from, to, dropped: to !== from };
}
/** Dung Hợp — bước cuối, một transaction duy nhất. */
function confirmFusion(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const res = tx(() => {
    const { profile } = b; const q = Quest.activeOf(userId, 'possession'); if (!q) fail('❌ Không có nhiệm vụ Đoạt Xá nào đang chạy.');
    if (q.progress.mode === 'plunder') fail('⚔️ Đây là **Đoạt Xá người chơi**, không phải Dung Hợp thân thể — dùng `?doatxa doat xacnhan`.');
    const ev = Quest.evaluate(q); if (!ev.last || !ev.ready) fail(`⏳ Chưa tới bước Dung Hợp (đang ở **${ev.def ? ev.def.name : q.quest_stage}**).`);
    const body = Body.rowOf(q.progress.body_id); if (!body) { Quest.finish(q, 'failed'); fail('❌ Thân thể mục tiêu không còn. Nhiệm vụ bị huỷ — không mất gì.'); }
    if (!(body.body_state === 'reserved' && body.owner_soul_id === profile.soul_id)) { Quest.finish(q, 'failed'); fail('❌ Thân thể đã mất giữ chỗ. Nhiệm vụ bị huỷ — không mất gì.'); }
    if (!Body.intact(body)) { Quest.finish(q, 'failed'); Body.release(body.body_id); fail('❌ Dữ liệu thân thể không còn khớp (hash). Giao dịch bị huỷ an toàn.'); }
    if (body.body_type === 'npc' && (!body.tpl || !body.tpl.possession_allowed)) { Quest.finish(q, 'failed'); Body.release(body.body_id); fail('❌ Thân thể này vừa bị phong ấn. Nhiệm vụ bị huỷ — không mất gì.'); }
    const row = Cu.getCultivator(userId); const comp = compatFor(row, profile, body.snapshot);
    if (!comp.ok) { Quest.finish(q, 'failed'); Body.release(body.body_id); fail(`💔 Tương thích hiện tại chỉ còn **${comp.score}/100** (dưới ${comp.minScore}). Linh Hồn bài xích — nhiệm vụ thất bại, không mất tài sản.`); }
    // PHẢN PHỆ: thân thể cao cảnh giới hơn Linh Hồn → có xác suất. Trúng: KHÔNG đổi thân thể, hạ Thể Chất 1 bậc, khoá Đoạt Xá 1 giờ (giao dịch này VẪN commit).
    const bl = Compat.backlashChance(row.realm_index || 0, body.snapshot.realm_index || 0);
    if (bl.chance > 0 && rng() < bl.chance) {
      const tNow = nowSec(); const dr = dropTheChat(userId, profile, CFG.BACKLASH.tcDrop);
      Quest.finish(q, 'failed'); Body.release(body.body_id);
      Soul.saveExt(userId, { lock_until: tNow + CFG.BACKLASH.lockSec }); Soul.touch(userId);
      Soul.logEvent(profile.soul_id, userId, 'backlash', profile.current_body_id, body.body_id, { chance: bl.chance, gap: bl.gap, from: dr.from, to: dr.to });
      return { ok: false, backlash: true, chance: bl.chance, dropped: dr, msg: [`💥 **PHẢN PHỆ!** Thân thể cao hơn Linh Hồn ${bl.gap} bậc cảnh giới (rủi ro ${Math.round(bl.chance * 100)}%) — Linh Hồn bị xé rách, Dung Hợp thất bại.`,
        dr.dropped ? `• Thể Chất bị hạ: **${dr.from}** → **${dr.to}** (tiến độ & biến dị về 0)` : `• Thể Chất đã ở bậc thấp nhất (**${dr.from}**), không hạ thêm`,
        `• Đoạt Xá bị **khoá ${CFG.BACKLASH.lockSec / 3600} giờ**`, '• Linh Hồn ở nguyên thân thể hiện tại; tài sản và cảnh giới không mất.'].join('\n') };
    }
    const fromBody = profile.current_body_id; const t = nowSec();
    // rời thân thể cũ: thân gốc → ghi lại bản chụp mới nhất rồi niêm phong; thân khác → trả về kho
    if (onNative(profile)) { const live = Body.captureLive(userId); D.run("UPDATE soul_bodies SET snapshot_json = ?, snapshot_hash = ?, body_state = 'sealed', updated_at = ? WHERE body_id = ?", JSON.stringify(live), Body.hashOf(live), t, fromBody); }
    else Body.release(fromBody);
    const cost = Math.round((100 - comp.score) * CFG.STABILITY_COST_FACTOR * 10) / 10;
    // NPC = MẪU thân thể: chỉ độc quyền trong lúc giữ chỗ (nhiệm vụ), xong thì trả về kho để người khác cũng dùng được (không khan hiếm 19 thân thể). Bản chụp người chơi = dùng một lần, giữ 'occupied'.
    if (!Body.transition(body.body_id, ['reserved'], body.body_type === 'npc' ? 'available' : 'occupied', body.body_type === 'npc' ? '' : profile.soul_id)) fail('⚔️ Thân thể vừa đổi trạng thái — giao dịch được huỷ an toàn, hãy thử lại.');
    D.run('UPDATE soul_profiles SET current_body_id = ?, possession_count = possession_count + 1 WHERE soul_id = ?', body.body_id, profile.soul_id);
    Soul.saveExt(userId, { ...Inh.buildExt(body.snapshot, comp, t), locked_tiers: undefined });
    Soul.setStability(userId, Soul.stabilityOf(profile, t) - cost, t);
    const notes = Body.applySnapshot(userId, body.snapshot, 'possession');
    if (!Quest.finish(q, 'completed')) fail('⏳ Nhiệm vụ vừa được hoàn tất ở nơi khác (chống nhận hai lần).');
    const locked = Inh.lockCongphap(userId);
    const old = Quest.activeOf(userId, 'adaptation'); if (old) Quest.finish(old, 'cancelled');
    Quest.create(userId, profile.soul_id, 'adaptation', { body_id: body.body_id }, CFG.ADAPT_SEC);
    Soul.logEvent(profile.soul_id, userId, 'possession_done', fromBody, body.body_id, { compat: comp.score, cap: comp.capRealm, cost, dormant: notes.dormantVariant || '', locked });
    return { compat: comp, body, cost, locked, notes, msg: [
      `🌀 **Dung Hợp thành công** — Linh Hồn nhập vào **${body.tpl ? body.tpl.name : 'thân thể hiến tặng'}**.`,
      `• Tương thích **${comp.score}/100** · trần cảnh giới hiệu lực **${comp.capName}** · hao Ổn Định hồn **${pct(cost)}**`,
      `• Giữ nguyên: Linh Thạch, vật phẩm, Pháp Bảo, Linh Thú, Tông Môn, công pháp đã sở hữu, tu vi.`,
      notes.dormantVariant ? `• Biến Dị **${notes.dormantVariant}** của thân thể chưa đủ điều kiện nên ngủ yên.` : null,
      locked.length ? `• ${locked.length} công pháp vượt cảnh giới hiệu lực đã được **tháo tạm** (không mất).` : null,
      `• Thân thể đang thích nghi trong ${CFG.ADAPT_SEC / 3600} giờ (suy giảm giảm dần) — hoàn tất nhiệm vụ **Thích Nghi** để hết suy giảm sớm.`,
    ].filter(Boolean).join('\n') };
  });
  Soul.touch(userId); return res;
}

/** Huỷ nhiệm vụ đang chạy (Đoạt Xá/Trùng Sinh) — không mất gì (Ổn Định hồn chỉ trừ lúc Dung Hợp). */
function cancelQuest(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  return tx(() => {
    const q = Quest.activeOf(userId); if (!q) fail('Bạn không có nhiệm vụ nào để huỷ.');
    if (!Quest.finish(q, 'cancelled')) fail('⏳ Nhiệm vụ vừa được xử lý ở nơi khác.');
    if (q.progress.body_id) Body.release(q.progress.body_id);
    Soul.logEvent(b.profile.soul_id, userId, `${q.quest_type}_cancel`, '', q.progress.body_id || '', { quest: q.quest_id, stage: q.quest_stage });
    return { msg: `🛑 Đã huỷ nhiệm vụ **${q.quest_type === 'rebirth' ? 'Trùng Sinh' : 'Đoạt Xá'}**. Thân thể được trả về, không mất gì.` };
  });
}

/** Trở về thân thể gốc. Không có nhiệm vụ đang chạy. */
function returnNative(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const res = tx(() => {
    const { profile } = b; if (onNative(profile)) fail('Linh Hồn đang ở thân thể gốc rồi.');
    if (Quest.activeOf(userId)) fail('⏳ Hãy hoàn tất hoặc huỷ nhiệm vụ Linh Hồn đang chạy trước.');
    const nat = Body.rowOf(profile.origin_body_id); if (!nat) fail('❌ Không tìm thấy thân thể gốc (dữ liệu hỏng) — hãy báo quản trị.');
    if (!Body.intact(nat)) fail('❌ Bản chụp thân thể gốc không khớp hash — dừng để bảo vệ dữ liệu, báo quản trị.');
    const from = profile.current_body_id; Body.release(from);
    D.run("UPDATE soul_bodies SET body_state = 'occupied', updated_at = ? WHERE body_id = ?", nowSec(), nat.body_id);
    D.run('UPDATE soul_profiles SET current_body_id = ? WHERE soul_id = ?', nat.body_id, profile.soul_id);
    Soul.saveExt(userId, Inh.nativeExt()); Soul.touch(userId);
    const notes = Body.applySnapshot(userId, nat.snapshot, 'return');
    const back = Inh.restoreCongphap(userId);
    const old = Quest.activeOf(userId, 'adaptation'); if (old) Quest.finish(old, 'cancelled');
    Soul.logEvent(profile.soul_id, userId, 'return_native', from, nat.body_id, { restored: back, dormant: notes.dormantVariant || '' });
    return { msg: `🏠 Linh Hồn đã **trở về thân thể gốc**: ${Body.briefOf(nat.snapshot)}.${back.length ? `\n• Trang bị lại ${back.length} công pháp từng bị tháo tạm.` : ''}\nLưu ý: tiến triển riêng của thân thể mượn (nếu có) không mang theo.` };
  });
  Soul.touch(userId); return res;
}

// ---------------------------------------------------------------- THÍCH NGHI
/** Hoàn tất nhiệm vụ Thích Nghi đủ thời gian ⇒ xoá suy giảm (một lần). */
function finishAdaptation(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const res = tx(() => {
    const q = Quest.activeOf(userId, 'adaptation'); if (!q) fail('Không có nhiệm vụ Thích Nghi.');
    const ev = Quest.evaluate(q); if (!ev.ready) fail(`⏳ Chưa thích nghi xong: ${ev.goals.map((g) => g.text).join('; ')}`);
    if (!Quest.finish(q, 'completed')) fail('⏳ Đã hoàn tất ở nơi khác.');
    Soul.saveExt(userId, { adapt_pen: 0, adapt_until: 0 }); Soul.logEvent(b.profile.soul_id, userId, 'adapt_done', '', q.progress.body_id || '', {});
    return { msg: '🌿 Thân thể đã **thích nghi hoàn toàn** — hết suy giảm.' };
  });
  Soul.touch(userId); return res;
}

// ---------------------------------------------------------------- HIẾN THÂN (lời mời hai bước xác nhận)
const offerRow = (id) => D.get('SELECT * FROM soul_offers WHERE offer_id = ?', sid(id));
function offersOf(userId) {
  const u = sid(userId); const t = nowSec();
  return D.all("SELECT * FROM soul_offers WHERE (source_user_id = ? OR target_user_id = ?) AND status IN ('pending_source','open') AND expires_at >= ? ORDER BY created_at DESC LIMIT 20", u, u, t);
}
function donorCheck(userId) {
  const row = Cu.getCultivator(userId); if (!row) return '❌ Người hiến thân chưa bắt đầu tu tiên.';
  if ((row.realm_index || 0) < Soul.unlockRealm()) return `🔒 Người hiến thân cần đạt **${realmName(Soul.unlockRealm())}**.`;
  const p = Soul.getSoulProfile(userId);
  if (p && !onNative(p)) return '🔒 Người hiến thân đang ở thân thể mượn — chỉ thân thể GỐC mới được lập bản chụp.';
  if (Quest.activeOf(userId)) return '⏳ Người hiến thân đang có nhiệm vụ Linh Hồn chưa kết thúc.';
  const last = D.get("SELECT created_at FROM soul_bodies WHERE source_user_id = ? AND body_type = 'player_imprint' ORDER BY created_at DESC LIMIT 1", sid(userId));
  if (last && nowSec() - last.created_at < CFG.IMPRINT_COOLDOWN_SEC) return `⏳ Người hiến thân vừa lập bản chụp — chờ ${Quest.fmtDur(CFG.IMPRINT_COOLDOWN_SEC - (nowSec() - last.created_at))}.`;
  return null;
}
/** Bước 1 — A tạo lời mời cho B (chưa có hiệu lực, chờ A xác nhận). */
function createOffer(sourceId, targetId) {
  const b = base(sourceId); if (b.err) return { ok: false, msg: b.err };
  if (sid(sourceId) === sid(targetId)) return { ok: false, msg: '❌ Không thể hiến thân cho chính mình.' };
  const tgt = Cu.getCultivator(targetId); if (!tgt) return { ok: false, msg: '❌ Người nhận chưa bắt đầu tu tiên.' };
  const d = donorCheck(sourceId); if (d) return { ok: false, msg: d };
  if ((tgt.realm_index || 0) < Soul.unlockRealm()) return { ok: false, msg: `🔒 Người nhận cần đạt **${realmName(Soul.unlockRealm())}** mới đoạt xá được.` };
  return tx(() => {
    const open = D.get("SELECT offer_id FROM soul_offers WHERE source_user_id = ? AND status IN ('pending_source','open') AND expires_at >= ?", sid(sourceId), nowSec());
    if (open) fail('⏳ Bạn đã có một lời mời hiến thân đang mở — huỷ hoặc chờ nó hết hạn.');
    const id = Soul.newId('of'); const t = nowSec();
    D.run("INSERT INTO soul_offers (offer_id, source_user_id, target_user_id, body_id, status, source_confirmed_at, target_confirmed_at, expires_at, created_at, updated_at) VALUES (?,?,?,'','pending_source',0,0,?,?,?)", id, sid(sourceId), sid(targetId), t + CFG.OFFER_TTL_SEC, t, t);
    Soul.logEvent(b.profile.soul_id, sourceId, 'offer_create', '', '', { offer: id, target: sid(targetId) });
    return { offer_id: id, msg: `📜 Đã soạn lời mời hiến thân cho <@${targetId}> (mã \`${id}\`). **Chưa có hiệu lực** — hãy xác nhận để gửi đi. Bản chụp chỉ gồm chủng tộc/huyết mạch/thể chất/cảnh giới; **bạn không mất gì** và tài sản không chuyển.` };
  });
}
/** Bước 2 — A xác nhận gửi. */
function confirmOffer(sourceId, offerId) {
  const o = offerRow(offerId); if (!o || o.source_user_id !== sid(sourceId)) return { ok: false, msg: '❌ Không tìm thấy lời mời của bạn.' };
  const t = nowSec(); const d = donorCheck(sourceId); if (d) return { ok: false, msg: d };
  const r = D.run("UPDATE soul_offers SET status = 'open', source_confirmed_at = ?, updated_at = ? WHERE offer_id = ? AND status = 'pending_source' AND expires_at >= ?", t, t, o.offer_id, t);
  if ((r.changes || 0) !== 1) return { ok: false, msg: '⏳ Lời mời đã hết hạn hoặc không còn ở bước chờ xác nhận.' };
  return { ok: true, offer: offerRow(offerId), msg: `📨 Đã gửi lời mời tới <@${o.target_user_id}>. Họ cần xem và xác nhận trong ${CFG.OFFER_TTL_SEC / 3600} giờ.` };
}
function viewOffer(userId, offerId) {
  const o = offerRow(offerId); if (!o || (o.target_user_id !== sid(userId) && o.source_user_id !== sid(userId))) return { ok: false, msg: '❌ Không tìm thấy lời mời.' };
  const live = Body.captureLive(o.source_user_id); const snap = live ? Body.clampImprint(live) : null;
  const tgt = Cu.getCultivator(o.target_user_id); const prof = Soul.ensureProfile(o.target_user_id);
  const comp = snap && tgt && prof ? compatFor(tgt, prof, snap) : null;
  return { ok: true, offer: o, snap, brief: snap ? Body.briefOf(snap) : '—', compat: comp, expired: o.expires_at < nowSec() };
}
/** Bước 3 — B xác nhận. Kiểm tra điều kiện HAI PHÍA → khoá → chụp bản sao → tạo nhiệm vụ cho B, tất cả một transaction. */
function acceptOffer(targetId, offerId) {
  const b = base(targetId); if (b.err) return { ok: false, msg: b.err };
  const res = tx(() => {
    const o = offerRow(offerId); if (!o || o.target_user_id !== sid(targetId)) fail('❌ Không tìm thấy lời mời dành cho bạn.');
    const t = nowSec(); if (o.status !== 'open') fail(o.status === 'accepted' ? 'Lời mời này đã được chấp nhận.' : '⏳ Lời mời không còn hiệu lực (đã huỷ / hết hạn / chưa được người hiến xác nhận).');
    if (o.expires_at < t) fail('⏳ Lời mời đã hết hạn.');
    const bad = preCheckPossession(b); if (bad) fail(bad);
    const dn = donorCheck(o.source_user_id); if (dn) fail(dn);
    const lock = D.run("UPDATE soul_offers SET status = 'accepted', target_confirmed_at = ?, updated_at = ? WHERE offer_id = ? AND status = 'open'", t, t, o.offer_id);
    if ((lock.changes || 0) !== 1) fail('⚔️ Lời mời vừa bị người hiến huỷ hoặc đã xử lý.');
    const body = Body.createImprint(o.source_user_id, b.profile.soul_id); if (!body) fail('❌ Không lập được bản chụp thân thể.');
    const comp = compatFor(b.row, b.profile, body.snapshot);
    if (!comp.ok) fail(`💔 Độ tương thích **${comp.score}/100** (ngưỡng **${comp.minScore}**, quá tải ${comp.overload}) — Linh Hồn bài xích thân thể này, không có gì thay đổi.`);
    D.run('UPDATE soul_offers SET body_id = ? WHERE offer_id = ?', body.body_id, o.offer_id);
    const qid = Quest.create(targetId, b.profile.soul_id, 'possession', { body_id: body.body_id, offer_id: o.offer_id, compat0: comp.score });
    Soul.logEvent(b.profile.soul_id, targetId, 'offer_accept', '', body.body_id, { offer: o.offer_id, donor: o.source_user_id, compat: comp.score, quest: qid });
    const dp = Soul.getSoulProfile(o.source_user_id); if (dp) Soul.logEvent(dp.soul_id, o.source_user_id, 'offer_used', dp.current_body_id, body.body_id, { offer: o.offer_id, to: sid(targetId) });
    return { quest_id: qid, compat: comp, donor: o.source_user_id, msg: `🤝 Hai bên đã xác nhận — bản chụp thân thể của <@${o.source_user_id}> đã được lập (người hiến **không mất gì**).\nTương thích **${comp.score}/100**. Tiếp tục với \`?doatxa tieptuc\`.` };
  });
  Soul.touch(targetId); return res;
}
function declineOffer(targetId, offerId) {
  const t = nowSec(); const r = D.run("UPDATE soul_offers SET status = 'declined', updated_at = ? WHERE offer_id = ? AND target_user_id = ? AND status IN ('open','pending_source')", t, sid(offerId), sid(targetId));
  return (r.changes || 0) === 1 ? { ok: true, msg: '🚪 Đã từ chối lời mời hiến thân.' } : { ok: false, msg: '❌ Không có lời mời nào để từ chối.' };
}
function cancelOffer(sourceId, offerId) {
  const o = offerRow(offerId);
  if (o && o.source_user_id === sid(sourceId) && o.status === 'accepted') return { ok: false, msg: '🔒 Lời mời đã được chấp nhận — bản chụp đã chốt và độc lập với bạn. Bạn không mất gì nên không cần (và không thể) rút lại.' };
  const r = D.run("UPDATE soul_offers SET status = 'cancelled', updated_at = ? WHERE offer_id = ? AND source_user_id = ? AND status IN ('open','pending_source')", nowSec(), sid(offerId), sid(sourceId));
  return (r.changes || 0) === 1 ? { ok: true, msg: '🛑 Đã rút lại lời mời hiến thân.' } : { ok: false, msg: '❌ Không có lời mời nào để huỷ.' };
}

// ---------------------------------------------------------------- TRÙNG SINH
const TC_NAMES = K.THE_CHAT.map((t) => t.name);
function pickWeighted(weights, n, exclude = []) {
  const crypto = require('node:crypto'); const pool = weights.map((w, i) => ({ w, i })).filter((x) => !exclude.includes(x.i) && x.w > 0); const out = [];
  while (out.length < n && pool.length) {
    const sum = pool.reduce((s, x) => s + x.w, 0); let r = (crypto.randomInt(0, 1e6) / 1e6) * sum; let k = 0;
    for (; k < pool.length - 1; k++) { r -= pool[k].w; if (r < 0) break; }
    out.push(pool[k].i); pool.splice(k, 1);
  }
  return out;
}
const floorOf = (rebirths) => Math.min(CFG.REBIRTH_FLOOR_MAX, Math.floor(rebirths / CFG.REBIRTH_FLOOR_PER_CYCLES));
function rebirthRecord(row, profile) {
  let bt = null; try { bt = D.get('SELECT * FROM bt227_stats WHERE user_id = ?', sid(row.user_id)); } catch (_) { /* chưa có bảng */ }
  const rs = D.get('SELECT * FROM race_state WHERE user_id = ?', sid(row.user_id));
  return {
    cycle: profile.rebirth_count + 1, realm: realmName(row.realm_index || 0), realm_index: row.realm_index || 0, best_realm: bt ? bt.best_realm : (row.realm_index || 0),
    breakthroughs: bt ? bt.minor_ok + bt.major_ok + bt.chungdao_ok : null, the_chat: row.the_chat || 'Phàm Thể', variant: row.the_chat_bien_di || '',
    race: rs ? rs.race_id : '', bloodline: rs ? rs.bloodline_id : '', cong_phap: row.cong_phap || '', possessions: profile.possession_count, rebirths: profile.rebirth_count, at: nowSec(),
  };
}
function rebirthStatus(userId) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const { row, profile } = b; const ext = Soul.extOf(profile); const lines = [];
  const unlocked = (row.realm_index || 0) >= Soul.rebirthRealm();
  if (!unlocked) lines.push(`Cần cảnh giới **${realmName(Soul.rebirthRealm())}** (hiện ${realmName(row.realm_index || 0)})`);
  if (!onNative(profile)) lines.push('Đang ở thân thể mượn — hãy `?doatxa trove` về thân thể gốc');
  const cd = (ext.last_rebirth_at || 0) + CFG.REBIRTH_COOLDOWN_SEC - nowSec(); if (cd > 0) lines.push(`Còn hồi chiêu ${Quest.fmtDur(cd)}`);
  const q = Quest.activeOf(userId); if (q) lines.push(q.quest_type === 'rebirth' ? 'Đang có nhiệm vụ Trùng Sinh' : 'Đang có nhiệm vụ Đoạt Xá chưa kết thúc');
  return { ok: true, eligible: lines.length === 0, lines, row, profile, ext, floor: floorOf(profile.rebirth_count), perksLeft: Object.keys(CFG.PERKS).filter((k) => !D.get("SELECT 1 FROM soul_legacy WHERE soul_id = ? AND legacy_type = 'perk' AND legacy_data LIKE ?", profile.soul_id, `%"${k}"%`)) };
}
function startRebirth(userId) {
  const st = rebirthStatus(userId); if (!st.ok) return st;
  if (!st.eligible) return { ok: false, msg: `🔒 Chưa thể Trùng Sinh:\n${st.lines.map((l) => `• ${l}`).join('\n')}` };
  return tx(() => {
    const rec = rebirthRecord(st.row, st.profile);
    const qid = Quest.create(userId, st.profile.soul_id, 'rebirth', { record: rec });
    Soul.logEvent(st.profile.soul_id, userId, 'rebirth_start', st.profile.current_body_id, '', { quest: qid });
    return { quest_id: qid, record: rec, msg: '🌀 **Hồi Cố Nhân Sinh** — Lục Đạo mở ra, cả đời tu hành hiện về như một bản ghi. **Chưa có gì bị thay đổi.** Xem lại rồi dùng `?trungsinh batdau` (hoặc nút Tiếp tục) để sang **Vấn Tâm**.' };
  });
}
function rebirthContinue(userId, q, ev) {
  const prof = Soul.getSoulProfile(userId);
  if (ev.last) return { ok: true, needConfirm: true, quest: q, eval: ev, candidates: q.progress.candidates || [], msg: '🔥 Đã tới **Lục Đạo Chuyển Sinh** — chọn một thân thể mới bằng nút/`?trungsinh xacnhan <số>`. Đây là bước không thể quay lại.' };
  if (!ev.ready) return { ok: false, quest: q, eval: ev, msg: `⏳ **${ev.def.name}** chưa xong:\n${ev.goals.filter((g) => !g.done).map((g) => `• ${g.text}`).join('\n')}` };
  if (q.quest_stage === 'van_tam') {
    const left = rebirthStatus(userId).perksLeft;
    if (left.length && !q.progress.perk) return { ok: false, msg: `🪷 Hãy **Vấn Tâm** — chọn một Di Sản muốn khắc vào Linh Hồn: \`?trungsinh vanTam <mã>\`.\nMã: ${left.map((k) => `\`${k}\``).join(' · ')}` };
  }
  if (q.quest_stage === 'nghiep_qua') {
    const block = nghiepBlockers(userId); if (block.length) return { ok: false, msg: `⚖️ **Nghiệp Quả** — còn điều kiện chưa xong (không có gì bị tịch thu):\n${block.map((l) => `• ${l}`).join('\n')}` };
    const cand = rollCandidates(userId, prof);
    const r = Quest.advance(q, { candidates: cand }); if (!r.ok) return { ok: false, msg: '⏳ Nhiệm vụ vừa được xử lý ở nơi khác.' };
    Soul.logEvent(prof.soul_id, userId, 'quest_stage', '', '', { quest: q.quest_id, from: q.quest_stage, to: r.stage });
    return { ok: true, advanced: true, stage: r.stage, candidates: cand, msg: '⚖️ Nghiệp Quả đã định. Sáu nẻo luân hồi mở ra — hãy chọn một thân thể mới.' };
  }
  const r = Quest.advance(q); if (!r.ok) return { ok: false, msg: '⏳ Nhiệm vụ vừa được xử lý ở nơi khác.' };
  Soul.logEvent(prof.soul_id, userId, 'quest_stage', '', '', { quest: q.quest_id, from: q.quest_stage, to: r.stage });
  return { ok: true, advanced: true, stage: r.stage, msg: `✨ Hoàn tất **${ev.def.name}**. Giai đoạn kế: **${Quest.stageDef('rebirth', r.stage).name}**.` };
}
function nghiepBlockers(userId) {
  const out = []; const p = Soul.getSoulProfile(userId);
  if (!onNative(p)) out.push('Linh Hồn đang ở thân thể mượn — hãy trở về thân thể gốc (`?doatxa trove`)');
  if (offersOf(userId).length) out.push('Còn lời mời hiến thân đang mở — hãy huỷ/xử lý (`?hienthan xemloi`)');
  if (Quest.activeOf(userId, 'possession')) out.push('Còn nhiệm vụ Đoạt Xá dở dang');
  return out;
}
function rollCandidates(userId, profile) {
  const fl = floorOf(profile.rebirth_count); const idxs = pickWeighted(CFG.REBIRTH_TC_WEIGHTS.map((w, i) => (i < fl ? 0 : w)), CFG.REBIRTH_CANDIDATES);
  const cur = Cu.getCultivator(userId); const list = idxs.sort((a, b) => a - b).map((i) => ({ kind: 'roll', tc: TC_NAMES[i] }));
  list.push({ kind: 'keep', tc: cur.the_chat || 'Phàm Thể' });   // luôn có lựa chọn giữ phẩm cấp hiện tại (nhưng reset tiến độ & biến dị)
  return list;
}
function chooseVanTam(userId, perkKey) {
  const q = Quest.activeOf(userId, 'rebirth'); if (!q) return { ok: false, msg: '❌ Bạn không có nhiệm vụ Trùng Sinh đang chạy.' };
  if (q.quest_stage !== 'van_tam') return { ok: false, msg: `❌ Chỉ Vấn Tâm được ở giai đoạn **Vấn Tâm** (đang ở ${Quest.stageDef('rebirth', q.quest_stage).name}).` };
  const st = rebirthStatus(userId); const key = String(perkKey || '').trim();
  if (!CFG.PERKS[key]) return { ok: false, msg: `❌ Mã Di Sản không hợp lệ. Mã: ${st.perksLeft.map((k) => `\`${k}\``).join(' · ') || '(đã đủ)'}` };
  if (!st.perksLeft.includes(key)) return { ok: false, msg: '❌ Di Sản này đã khắc vào Linh Hồn rồi.' };
  if (!Quest.patch(q, { perk: key })) return { ok: false, msg: '⏳ Nhiệm vụ vừa đổi giai đoạn, thử lại.' };
  return { ok: true, msg: `🪷 Vấn Tâm: bạn chọn **${CFG.PERKS[key].name}** — ${CFG.PERKS[key].desc} (có thể đổi ý tới khi sang giai đoạn kế).` };
}
/** Chuyển sinh — một transaction: ghi Legacy, tạo thân thể mới (thể chất), cập nhật bản chụp gốc, đếm chu kỳ. */
function confirmRebirth(userId, pick) {
  const b = base(userId); if (b.err) return { ok: false, msg: b.err };
  const res = tx(() => {
    const { profile } = b; const q = Quest.activeOf(userId, 'rebirth'); if (!q) fail('❌ Không có nhiệm vụ Trùng Sinh đang chạy.');
    const ev = Quest.evaluate(q); if (!ev.last || !ev.ready) fail(`⏳ Chưa tới **Lục Đạo Chuyển Sinh** (đang ở ${ev.def ? ev.def.name : q.quest_stage}).`);
    const cands = q.progress.candidates || []; const i = Number(pick) - 1; const c = cands[i]; if (!c) fail(`❌ Hãy chọn số từ 1 đến ${cands.length}.`);
    const block = nghiepBlockers(userId); if (block.length) fail(`⚖️ Còn điều kiện chưa xong: ${block.join('; ')}`);
    if (!onNative(profile)) fail('❌ Linh Hồn không ở thân thể gốc.');
    const row = Cu.getCultivator(userId); const cycle = profile.rebirth_count + 1; const t = nowSec();
    if (D.get("SELECT 1 FROM soul_legacy WHERE soul_id = ? AND legacy_type = 'record' AND cycle = ?", profile.soul_id, cycle)) fail('🔒 Chu kỳ này đã có Legacy Record — chống nhận thưởng hai lần.');
    D.run("INSERT INTO soul_legacy (legacy_id, soul_id, user_id, cycle, legacy_type, legacy_data, created_at) VALUES (?,?,?,?,?,?,?)", Soul.newId('lg'), profile.soul_id, sid(userId), cycle, 'record', JSON.stringify({ ...(q.progress.record || rebirthRecord(row, profile)), chosen: c }), t);
    const perk = q.progress.perk;
    if (perk && CFG.PERKS[perk]) D.run("INSERT INTO soul_legacy (legacy_id, soul_id, user_id, cycle, legacy_type, legacy_data, created_at) VALUES (?,?,?,?,?,?,?)", Soul.newId('lg'), profile.soul_id, sid(userId), cycle, 'perk', JSON.stringify({ perk }), t);
    const before = Body.captureLive(userId);
    Cu.updateCultivator(userId, { the_chat: c.tc, ...T.tcFields(c.tc), the_chat_stage: 0, the_chat_prog: 0, the_chat_bien_di: '', the_chat_pity: 0 });
    D.run('INSERT INTO race_history (user_id, event_type, from_state, to_state, cost, ledger_ref, created_at) VALUES (?,?,?,?,?,?,?)', sid(userId), 'change', JSON.stringify(before.race), JSON.stringify(before.race), 0, `soul:rebirth:${cycle}`, t);
    const after = Body.captureLive(userId);
    D.run("UPDATE soul_bodies SET snapshot_json = ?, snapshot_hash = ?, updated_at = ? WHERE body_id = ?", JSON.stringify(after), Body.hashOf(after), t, profile.origin_body_id);
    D.run('UPDATE soul_profiles SET rebirth_count = rebirth_count + 1, soul_stability = ?, updated_at = ? WHERE soul_id = ?', CFG.STABILITY_MAX, t, profile.soul_id);
    Soul.saveExt(userId, { last_rebirth_at: t });
    const mh = Cu.effectiveMaxHp(Cu.getCultivator(userId)); const cur = Cu.getCultivator(userId); if ((cur.cur_hp || 0) > mh) Cu.updateCultivator(userId, { cur_hp: mh });
    if (!Quest.finish(q, 'completed')) fail('⏳ Nhiệm vụ vừa được hoàn tất ở nơi khác (chống nhận hai lần).');
    Soul.logEvent(profile.soul_id, userId, 'rebirth_done', profile.current_body_id, profile.current_body_id, { cycle, from: before.tc.name, to: c.tc, perk: perk || '' });
    return { cycle, chosen: c, perk, msg: [
      `🪷 **Lục Đạo Chuyển Sinh hoàn tất** — chu kỳ nhân sinh thứ **${cycle}** khép lại, chu kỳ mới mở ra.`,
      `• Thể Chất: **${before.tc.name}** → **${c.tc}** (tiến độ & biến dị thiết lập lại)`,
      perk && CFG.PERKS[perk] ? `• Di Sản khắc vào Linh Hồn: **${CFG.PERKS[perk].name}**` : '• (Không còn Di Sản để khắc)',
      '• Giữ nguyên: cảnh giới, tu vi, chủng tộc, huyết mạch, Linh Thạch, vật phẩm, Pháp Bảo, Linh Thú, Tông Môn, công pháp, lịch sử.',
    ].join('\n') };
  });
  Soul.touch(userId); return res;
}
const legacyOf = (userId) => { const p = Soul.getSoulProfile(userId); return p ? D.all('SELECT * FROM soul_legacy WHERE soul_id = ? ORDER BY cycle, legacy_type', p.soul_id).map((r) => ({ ...r, data: Soul.parse(r.legacy_data) })) : []; };

// ---------------------------------------------------------------- DỌN DẸP ĐỊNH KỲ (an toàn, không tự hoàn tất giao dịch dở)
function sweep() {
  const rep = { offers: 0, quests: 0, bodies: 0, repaired: 0, errors: 0 }; const t = nowSec();
  const step = (fn) => { try { fn(); } catch (e) { rep.errors++; console.error('[soul sweep]', e.message); } };
  step(() => { rep.offers = D.run("UPDATE soul_offers SET status = 'expired', updated_at = ? WHERE status IN ('pending_source','open') AND expires_at < ?", t, t).changes || 0; });
  step(() => {
    for (const q of Quest.dueExpired(t)) {
      try { D.transaction(() => { if (Quest.finish(q, 'expired')) { rep.quests++; if (q.progress.body_id) Body.release(q.progress.body_id); const p = Soul.getSoulProfile(q.user_id); if (p) Soul.logEvent(p.soul_id, q.user_id, `${q.quest_type}_expired`, '', q.progress.body_id || '', { quest: q.quest_id, stage: q.quest_stage }); } }); } catch (e) { rep.errors++; }
    }
  });
  step(() => {   // thân thể giữ chỗ mà không còn nhiệm vụ nào trỏ tới (giao dịch treo / sau sự cố) → trả về
    const stale = D.all("SELECT body_id, owner_soul_id FROM soul_bodies WHERE body_state = 'reserved' AND updated_at < ?", t - CFG.RESERVE_TTL_SEC);
    for (const s of stale) { const used = D.get("SELECT 1 FROM soul_quests WHERE quest_state = 'active' AND quest_type = 'possession' AND progress_json LIKE ?", `%${s.body_id}%`); if (!used && Body.release(s.body_id)) rep.bodies++; }
    // bản chụp người chơi hết hạn dùng một lần → đã 'expired'; NPC bị kẹt 'occupied' mà không còn hồ sơ nào đang ở trong → trả về
    for (const s of D.all("SELECT body_id FROM soul_bodies WHERE body_type = 'npc' AND body_state = 'occupied'")) { if (!D.get('SELECT 1 FROM soul_profiles WHERE current_body_id = ?', s.body_id) && Body.release(s.body_id)) rep.bodies++; }
  });
  step(() => {   // hồ sơ trỏ vào thân thể không tồn tại → đưa về thân thể gốc (không đổi chỉ số)
    for (const p of D.all('SELECT * FROM soul_profiles WHERE current_body_id != origin_body_id')) { if (!D.get('SELECT 1 FROM soul_bodies WHERE body_id = ?', p.current_body_id)) { D.run('UPDATE soul_profiles SET current_body_id = origin_body_id WHERE soul_id = ?', p.soul_id); Soul.saveExt(p.user_id, Inh.nativeExt()); rep.repaired++; } }
  });
  return rep;
}

module.exports = { _x: { tx, fail, base, preCheckPossession }, setRng, dropTheChat, Fail, overview, catalog, previewBody, startPossession, continueQuest, confirmFusion, cancelQuest, returnNative, finishAdaptation,
  createOffer, confirmOffer, viewOffer, acceptOffer, declineOffer, cancelOffer, offersOf, rebirthStatus, startRebirth, chooseVanTam, confirmRebirth, legacyOf, sweep, nghiepBlockers, onNative };
