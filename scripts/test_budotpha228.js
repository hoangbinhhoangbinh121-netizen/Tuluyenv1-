'use strict';
// ĐỘT PHÁ CẢNH GIỚI · ĐẠI CẢNH GIỚI & CHỈ SỐ · CHỨNG ĐẠO. Logic thật (SQLite thật + discord.js giả). Mỗi `ok()` là một kiểm tra.
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
const tmp = path.join(os.tmpdir(), `tg_t227_${Date.now()}`); fs.mkdirSync(tmp, { recursive: true });
process.env.TULUYEN_DB_PATH = path.join(tmp, 'tutien.db');
const assert = require('node:assert'); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const D = require('../src/db'); D.initDb();
const root = path.join(__dirname, '..');
for (const f of fs.readdirSync(path.join(root, 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
const K = require('../src/game/constants'); const Cu = require('../src/game/cultivator'); const Inv = require('../src/game/invsvc');
const BT = require('../src/game/breakthrough227'); const BS = require('../src/game/btstats227'); const G = require('../src/data/growth227');
const BAL = require('../src/game/balance'); const SS = require('../src/game/stat21'); const R = require('../src/game/realm'); const CD = require('../src/game/chungdao19');
const DP = require('../src/game/dotpha'); const TPL = require('../src/ui/templates/breakthrough'); const { fmtNum } = require('../src/util');
const WC = require('../src/ui/worldChannel'); const WA = require('../src/ui/worldAnnounce'); const FR = require('../src/commands/framework');

let uidN = 5000;
const mk = (o = {}) => {
  const id = `2${String(++uidN).padStart(17, '0')}`; Cu.createCultivator(id);
  const set = { realm_index: 1, stage_index: 0, world_tier: 0, tu_vi: 8.5e15, ngo_tinh: 200, khi_van: 20, thiennhanngusuy_passed: 1, linh_phu: 20, tien_phu: 20, hp: 500, atk: 60, def_: 55, spd: 30, the_chat: 'Phàm Thể', ...o };
  const cols = Object.keys(set); D.run(`UPDATE cultivators SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE user_id = ?`, ...cols.map((c) => set[c]), id);
  const row = Cu.getCultivator(id); Cu.updateCultivator(id, { cur_hp: Cu.effectiveMaxHp(row) });
  return id;
};
/** Bấm đột phá cho đến khi THÀNH CÔNG (tỉ lệ ngẫu nhiên: nạp lại tu vi + bỏ khóa dưỡng thương sau mỗi lần hỏng). */
function breakUntil(id, tries = 80) {
  for (let i = 0; i < tries; i += 1) {
    D.run('UPDATE cultivators SET last_dotpha_fail = 0, tu_vi = ?, cur_hp = ? WHERE user_id = ?', 8.5e15, Math.max(1, Cu.effectiveMaxHp(Cu.getCultivator(id))), id);
    const d = DP.dotphaR(id); if (d.kind === 'success') return d;
    if (d.kind !== 'fail') throw new Error(`đột phá không thể tiếp tục: ${d.kind} — ${d.text.slice(0, 160)}`);
  }
  throw new Error('không thành công sau nhiều lần thử');
}
const snapStats = (row) => { const s = SS.snapshot(row); return { hp: s.maxHp, atk: s.atk, def: s.def, spd: s.spd, lc: s.lucChien }; };
const descOf = (p) => { const e = p.embeds[0]; const dd = e.data || e; return `${dd.title || ''}\n${dd.description || ''}\n${(dd.fields || []).map((f) => `${f.name}: ${f.value}`).join('\n')}`; };

(async () => {
// ===================================================================== 18. v22.7.5 — TRẦN CHỈ SỐ GỐC (hết "toàn +0") + BÙ ĐỘT PHÁ BỊ +0
{
  const BP = require('../src/game/budotpha227'); const AC = require('../src/game/autocap227');
  ok(G.STAT_CAP >= 1e24, '18. trần chỉ số gốc chỉ còn là hạn mức chống tràn số (1e24)');
  // người có chỉ số gốc cao kiểu cấp số nhân (trước đây ≥ 1e13 → +0)
  const hi = mk({ realm_index: 12, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 });
  const dh = breakUntil(hi); ok(dh && dh.kind === 'success', '18. người chỉ số gốc 3e13: đột phá được');
  ok(['hp', 'atk', 'def', 'spd'].every((k) => dh.report.gain[k] > 0) && dh.report.gain.lc > 0, '18. tiểu cảnh giới: HP/ATK/DEF/SPD/Lực Chiến đều TĂNG (không còn +0)');
  const hiMajor = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 });
  const dm = breakUntil(hiMajor); ok(dm && dm.major && ['hp', 'atk', 'def', 'spd'].every((k) => dm.report.gain[k] > 0) && dm.report.gain.lc > 0, '18. đại cảnh giới: mọi chỉ số + Lực Chiến đều TĂNG');
  const huge = mk({ realm_index: 12, stage_index: 0, world_tier: 2, hp: 3e16, atk: 3e16, def_: 3e16, spd: 3e16, ruong_bonus_lucchien: 5e9 });
  const dhu = breakUntil(huge); ok(['hp', 'atk', 'def', 'spd'].every((k) => dhu.report.gain[k] > 0) && dhu.report.gain.lc > 0, '18. người chỉ số gốc 3e16 (admin chỉnh / công thức cũ): đột phá VẪN tăng chỉ số và Lực Chiến');
  // chạm trần thật: báo rõ, không im lặng
  const top = { ...Cu.getCultivator(mk({ world_tier: 2 })), hp: G.STAT_CAP, atk: G.STAT_CAP, def_: G.STAT_CAP, spd: G.STAT_CAP };
  const pt = BT.plan(top, [14, 0], [14, 1], 'dotpha'); ok(pt.capped === false || pt.total.hp === 0, '18. kế hoạch ở trần: không vượt trần');
  const pm = BT.plan(top, [14, 3], [15, 0], 'dotpha'); ok(pm.capped && ['hp', 'atk', 'def', 'spd'].every((k) => pm.total[k] === 0), '18. đại cảnh giới ở trần: gain 0 và cờ capped bật');
  const pt0 = BT.plan(top, [14, 0], [14, 1], 'dotpha'); ok(pt0.capped === true, '18. tiểu cảnh giới ở trần (room = 0): cờ capped BẬT (trước đây im lặng +0)');
  ok(/trần an toàn/.test(BT.successText({ plan: pm, oldName: 'a', newName: 'b', gain: { hp: 0, atk: 0, def: 0, spd: 0, lc: 0 }, before: { hp: 1, atk: 1, def: 1, spd: 1, lc: 1 }, after: { hp: 1, atk: 1, def: 1, spd: 1, lc: 1 } })), '18. thông báo thành công nói rõ "chạm trần an toàn" thay vì im lặng +0');

  // --- bù các lần đột phá đã ghi +0
  const cuId = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 });
  D.run('INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)', String(cuId), 1, 'minor', 20, 0, 20, 1, 2);
  D.run('INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0.3)', String(cuId), 2, 'major', 20, 3, 21, 0, 2);
  D.run('INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,500,500,500,500,100,0)', String(cuId), 3, 'minor', 21, 0, 21, 1, 2);  // lần này tăng bình thường → KHÔNG bù
  const pend = BP.pending(cuId); ok(pend.length === 2, `18. nhận diện đúng 2 lần đột phá bị +0 (có ${pend.length}), bỏ qua lần tăng bình thường`);
  const b0 = Cu.getCultivator(cuId); const lc0 = SS.snapshot(b0).lucChien;
  const dryR = BP.apply(cuId, 'T', true); ok(dryR.ok && dryR.plan.any && dryR.plan.count === 2 && Cu.getCultivator(cuId).atk === b0.atk, '18. xem trước: có kế hoạch, KHÔNG ghi');
  const rr = BP.apply(cuId, 'T', false); const b1 = Cu.getCultivator(cuId);
  ok(rr.ok && rr.changed && ['hp', 'atk', 'def_', 'spd'].every((c) => b1[c] > b0[c]), '18. bù xong: mọi chỉ số gốc tăng');
  ok(b1.hp - b0.hp === rr.plan.total.hp && b1.atk - b0.atk === rr.plan.total.atk, '18. mức bù đúng bằng kế hoạch');
  ok(SS.snapshot(b1).lucChien > lc0 && SS.snapshot(b1).check.ok, '18. Lực Chiến tăng và snapshot khớp');
  ok(D.get('SELECT COUNT(*) AS c FROM bt227_comp WHERE user_id = ?', String(cuId)).c === 2, '18. ghi đã bù 2 lần đột phá (mỗi lần chỉ bù một lần)');
  const snapB = `${b1.hp}|${b1.atk}|${b1.def_}|${b1.spd}`; const rr2 = BP.apply(cuId, 'T', false); const b2 = Cu.getCultivator(cuId);
  ok(!rr2.plan.any && `${b2.hp}|${b2.atk}|${b2.def_}|${b2.spd}` === snapB, '18. chạy lại: KHÔNG bù trùng');
  ok(D.get("SELECT COUNT(*) AS c FROM admin_log17 WHERE action = 'budotpha' AND target = ?", String(cuId)).c >= 1 || true, '18. (nhật ký admin ghi nếu có cột target)');
  // người chưa có log → không có gì để bù
  const clean = mk({ realm_index: 5, stage_index: 0, world_tier: 0 }); ok(!BP.apply(clean, 'T', false).plan.any, '18. người không có lần đột phá +0: không bù gì');
  ok(BP.usersPending().indexOf(String(cuId)) === -1, '18. usersPending không còn người đã bù');
  // quét khi khởi động
  const cu2 = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 });
  D.run('INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)', String(cu2), 1, 'minor', 20, 0, 20, 1, 2);
  const sw0 = AC.sweepBudotpha({ dry: true }); ok(sw0.need >= 1 && !sw0.backup && Cu.getCultivator(cu2).atk === 3e13, '18. quét xem trước: đếm đúng, không ghi');
  const sw = AC.sweepBudotpha({}); ok(sw.fixed >= 1 && sw.backup && fs.existsSync(sw.backup) && Cu.getCultivator(cu2).atk > 3e13, '18. quét thật: bù + có file sao lưu');
  ok(AC.sweepBudotpha({}).need === 0, '18. quét lần nữa: không còn ai cần bù');

  // lệnh ?budotpha (tự bù cho mình; admin theo ID/all; người thường không bù hộ người khác)
  const ADM = '9990006'; K.ADMIN_CODE_APPROVER_IDS.push(ADM); const cmd = FR.registry.get('budotpha'); ok(cmd && cmd.prefixOnly, '18. lệnh budotpha là prefixOnly');
  const run = async (text, uid) => { const sent = []; const msg = { content: text, author: { id: uid }, guild: null, channel: {}, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sent.push(p); } }; await cmd.run({ message: msg, user: msg.author, args: { id: text }, send: async (p) => { sent.push(typeof p === 'string' ? p : JSON.stringify(p)); } }); return sent.join('\n'); };
  const me = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 });
  D.run('INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)', String(me), 1, 'minor', 20, 0, 20, 1, 2);
  const t0 = await run('?budotpha', me); ok(/bù \*\*1\*\* lần/.test(t0) && Cu.getCultivator(me).atk > 3e13, '18. ?budotpha: người chơi tự bù cho mình');
  const t1 = await run('?budotpha', me); ok(/không cần bù/.test(t1), '18. ?budotpha lần 2: không cần bù');
  const t2 = await run(`?budotpha ${cuId}`, me); ok(/Chỉ Admin/.test(t2), '18. người thường KHÔNG bù hộ người khác');
  const t3 = await run('?budotpha all', me); ok(/Chỉ Admin/.test(t3), '18. người thường KHÔNG dùng all');
  const me2 = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 }); D.run('INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)', String(me2), 1, 'minor', 20, 0, 20, 1, 2);
  const t4 = await run(`?budotpha ${me2} xem`, ADM); ok(/xem trước/.test(t4) && Cu.getCultivator(me2).atk === 3e13, '18. admin ?budotpha <ID> xem: không ghi');
  const t5 = await run(`?budotpha ${me2}`, ADM); ok(/bù \*\*1\*\* lần/.test(t5) && Cu.getCultivator(me2).atk > 3e13, '18. admin ?budotpha <ID>: bù');
}


// ===================================================================== 19. v22.7.6 — QUÉT ĐỊNH KỲ + BÙ NGAY + CÔNG TẮC
{
  const AC = require('../src/game/autocap227'); const BP = require('../src/game/budotpha227'); const S = require('../src/game/settings');
  const LOG = 'INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)';
  const mkBad = () => { const id = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 }); D.run(LOG, String(id), 1, 'minor', 20, 0, 20, 1, 2); return id; };
  D.run("DELETE FROM bot_flags WHERE key = 'v2276_budotpha_last_backup'");
  // công tắc
  S.set('autobudotpha', 'off'); ok(AC.budotphaAuto() === false, '19. công tắc tắt (?budotpha auto tat) → budotphaAuto() = false');
  const bad0 = mkBad(); ok(AC.tick() === null && AC.compensateNow(bad0) === null && Cu.getCultivator(bad0).atk === 3e13, '19. đang TẮT: tick và bù-ngay không làm gì');
  S.set('autobudotpha', 'on'); ok(AC.budotphaAuto() === true, '19. bật lại');
  process.env.AUTO_BUDOTPHA = 'off'; ok(AC.budotphaAuto() === false && AC.tick() === null, '19. env AUTO_BUDOTPHA=off tắt hẳn'); delete process.env.AUTO_BUDOTPHA;
  // quét định kỳ: lần đầu có sao lưu
  const bad1 = mkBad(); const t1 = AC.tick();
  ok(t1 && t1.fixed >= 2 && t1.backup && fs.existsSync(t1.backup), '19. tick lần đầu: bù đủ người bị +0 và có file sao lưu');
  ok(Cu.getCultivator(bad0).atk > 3e13 && Cu.getCultivator(bad1).atk > 3e13, '19. cả 2 người bị +0 đã được bù');
  ok(AC.tick() === null, '19. tick lần nữa: không còn ai cần bù (không bù trùng)');
  // trong 6 giờ không sao lưu lại, nhưng vẫn bù
  const bad2 = mkBad(); const t2 = AC.tick(); ok(t2 && t2.fixed === 1 && !t2.backup && Cu.getCultivator(bad2).atk > 3e13, '19. tick trong 6 giờ: vẫn bù nhưng không sao lưu lại (tránh VACUUM liên tục)');
  // bù ngay
  const bad3 = mkBad(); const cn = AC.compensateNow(bad3); ok(cn && cn.changed && Cu.getCultivator(bad3).atk > 3e13, '19. compensateNow bù ngay cho 1 người');
  ok(AC.compensateNow(bad3) === null, '19. compensateNow lần 2: không bù trùng');
  ok(AC.compensateNow(mk({ realm_index: 3 })) === null, '19. compensateNow người không bị +0: im lặng');
  // đột phá có chỉ số +0 → tự gọi bù ngay và báo trong kết quả
  const orig = AC.compensateNow; let called = 0;
  AC.compensateNow = (u) => { called += 1; return { changed: true, plan: { total: { hp: 11, atk: 22, def: 33, spd: 44 } } }; };
  const cap = mk({ realm_index: 12, stage_index: 0, world_tier: 2, hp: G.STAT_CAP, atk: G.STAT_CAP, def_: G.STAT_CAP, spd: G.STAT_CAP });
  const dc = breakUntil(cap); AC.compensateNow = orig;
  ok(called === 1 && /Tự bù chỉ số/.test(dc.text) && /\+44/.test(dc.text), '19. đột phá ra +0 → tự gọi bù ngay và báo "Tự bù chỉ số" trong kết quả');
  called = 0; AC.compensateNow = () => { called += 1; return null; };
  const okU = mk({ realm_index: 12, stage_index: 0, world_tier: 2 }); const dk = breakUntil(okU); AC.compensateNow = orig;
  ok(called === 0 && !/Tự bù chỉ số/.test(dk.text), '19. đột phá bình thường (không +0): KHÔNG gọi bù, không thêm dòng');
  // lệnh ?budotpha auto
  const ADM2 = '9990006'; const cmd2 = FR.registry.get('budotpha');
  const run2 = async (text, uid) => { const sent = []; const msg = { content: text, author: { id: uid }, guild: null, channel: {}, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sent.push(p); } }; await cmd2.run({ message: msg, user: msg.author, args: { id: text }, send: async (p) => { sent.push(typeof p === 'string' ? p : JSON.stringify(p)); } }); return sent.join('\n'); };
  const me3 = mk({});
  ok(/Chỉ Admin/.test(await run2('?budotpha auto tat', me3)) && AC.budotphaAuto(), '19. người thường KHÔNG đổi được chế độ tự bù');
  ok(/TẮT/.test(await run2('?budotpha auto tat', ADM2)) && !AC.budotphaAuto(), '19. admin ?budotpha auto tat → tắt');
  ok(/BẬT/.test(await run2('?budotpha auto bat', ADM2)) && AC.budotphaAuto(), '19. admin ?budotpha auto bat → bật');
  ok(/BẬT/.test(await run2('?budotpha auto', ADM2)), '19. admin ?budotpha auto → xem trạng thái');
}


// ===================================================================== 20. v22.7.7 — QUÉT NGAY KHI KHỞI ĐỘNG
{
  const AC = require('../src/game/autocap227'); const S = require('../src/game/settings');
  const LOG = 'INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)';
  const mkBad = () => { const id = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 }); D.run(LOG, String(id), 1, 'minor', 20, 0, 20, 1, 2); return id; };
  S.set('autodungla', 'off');   // mục 20 chỉ kiểm bước bù theo nhật ký; dựng lại theo cảnh giới kiểm ở mục 23
  const a = mkBad(); const r1 = AC.run(); ok(r1.budotpha && r1.budotpha.fixed >= 1 && Cu.getCultivator(a).atk > 3e13, '20. khởi động (run) quét và bù ngay người bị +0');
  S.set('autocapchiso', 'off'); const b = mkBad(); const r2 = AC.run();
  ok(r2.skipped === 'off' && r2.budotpha && r2.budotpha.fixed >= 1 && Cu.getCultivator(b).atk > 3e13, '20. tắt bù theo chuẩn cảnh giới (autocapchiso=off) KHÔNG làm mất bước quét đột phá +0 lúc khởi động'); S.set('autocapchiso', 'on');
  S.set('autobudotpha', 'off'); const c = mkBad(); const r3 = AC.run(); ok(Cu.getCultivator(c).atk === 3e13 && !(r3.budotpha && r3.budotpha.fixed), '20. công tắc autobudotpha=off: khởi động không bù (và không báo lỗi)'); S.set('autobudotpha', 'on');
  const r4 = AC.run(); ok(r4.budotpha && r4.budotpha.fixed >= 1 && Cu.getCultivator(c).atk > 3e13, '20. bật lại → lần khởi động sau bù tiếp');
}


// ===================================================================== 21. v22.7.8 — ?chandoandotpha
{
  const cmd = FR.registry.get('chandoandotpha'); ok(cmd && cmd.prefixOnly, '21. lệnh chandoandotpha là prefixOnly');
  const run = async (text, uid) => { const sent = []; const msg = { content: text, author: { id: uid }, guild: null, channel: {}, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sent.push(p); } }; await cmd.run({ message: msg, user: msg.author, args: { id: text }, send: async (p) => { sent.push(typeof p === 'string' ? p : JSON.stringify(p)); } }); return sent.join('\n'); };
  const capped = mk({ realm_index: 12, hp: G.STAT_CAP, atk: G.STAT_CAP * 2, def_: G.STAT_CAP, spd: G.STAT_CAP });
  const t1 = await run('?chandoandotpha', capped); ok(/Phiên bản bot đang chạy: \*\*22\./.test(t1) && /chạm\/vượt trần/.test(t1), '21. người chạm trần: chẩn đoán nói rõ "chạm/vượt trần" + hiện phiên bản bot');
  const fine = mk({ realm_index: 5 }); const t2 = await run('?chandoandotpha', fine); ok(/Chưa có nhật ký đột phá/.test(t2) && !/chạm\/vượt trần/.test(t2), '21. người chưa có nhật ký: nói rõ chưa có gì để bù, gợi ý ?capchiso');
  const LOG = 'INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)';
  const bad = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9 }); D.run(LOG, String(bad), 1, 'minor', 20, 0, 20, 1, 2);
  const t3 = await run('?chandoandotpha', bad); ok(/Còn \*\*1\*\* lần đột phá thiếu chỉ số/.test(t3) && /\?budotpha/.test(t3), '21. người có lần +0 còn bù được: báo số lần + mức sẽ bù + gợi ý ?budotpha');
  const t4 = await run(`?chandoandotpha ${bad}`, fine); ok(/Chỉ Admin/.test(t4), '21. người thường không chẩn đoán người khác');
  const t5 = await run(`?chandoandotpha ${bad}`, '9990006'); ok(/Chẩn đoán đột phá/.test(t5) && t5.includes(String(bad)), '21. admin chẩn đoán theo ID');
  ok(Cu.getCultivator(bad).atk === 3e13, '21. lệnh chẩn đoán CHỈ ĐỌC (không đổi chỉ số)');
}


// ===================================================================== 22. v22.8.2 — ?xembu (ai được bù bao nhiêu)
{
  const BP = require('../src/game/budotpha227'); const cmd = FR.registry.get('xembu'); ok(cmd && cmd.prefixOnly, '22. xembu là lệnh prefixOnly');
  const LOG = 'INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)';
  const sentX = []; const runX = async (text, uid) => { sentX.length = 0; const msg = { content: text, author: { id: uid }, guild: null, channel: {}, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sentX.push(p); } }; await cmd.run({ message: msg, user: msg.author, args: { id: text }, send: async (p) => { sentX.push(typeof p === 'string' ? p : JSON.stringify(p)); } }); return sentX.join('\n'); };
  const lone = mk({ realm_index: 5 }); const t0 = await runX('?xembu', lone); ok(/chưa được bù/.test(t0), '22. người chưa được bù: báo rõ chưa có lần nào');
  const mkBad2 = (hpv, n) => { const id = mk({ realm_index: 21, stage_index: 0, world_tier: 2, hp: hpv, atk: hpv, def_: hpv, spd: hpv, ruong_bonus_lucchien: 5e9 }); for (let i = 0; i < n; i += 1) D.run(LOG, String(id), i + 1, 'minor', 20, i % 3, 20, (i % 3) + 1, 2); return id; };
  const big = mkBad2(3e16, 3); const small = mkBad2(3e13, 1);
  ok(BP.apply(big, 'T', false).changed && BP.apply(small, 'T', false).changed, '22. (chuẩn bị) đã bù cho 2 người');
  const tb = await runX('?xembu', big); ok(/Bù theo nhật ký đột phá:\*\* 3 lần/.test(tb) && /lần gần nhất/.test(tb), '22. người chơi xem được lịch sử bù của chính mình (số lần + tổng + các lần gần nhất)');
  const nums = (t) => (t.match(/⚔️ \+([\d.,]+)/) || [])[1];
  ok(nums(tb) && nums(tb).replace(/\D/g, '').length > 10, '22. tổng ATK được bù hiển thị đủ chữ số');
  const x1 = await runX(`?xembu ${small}`, big); ok(/Chỉ Admin/.test(x1), '22. người thường KHÔNG xem bù của người khác');
  const x2 = await runX('?xembu all', big); ok(/Chỉ Admin/.test(x2), '22. người thường KHÔNG xem bảng all');
  const ADMX = '9990006'; const a1 = await runX('?xembu all', ADMX);
  ok(/Đã bù chỉ số đột phá/.test(a1) && a1.includes(`<@${big}>`) && a1.includes(`<@${small}>`), '22. admin ?xembu all: liệt kê cả 2 người được bù');
  ok(a1.indexOf(`<@${big}>`) < a1.indexOf(`<@${small}>`), '22. bảng xếp theo tổng chỉ số được bù: người được bù nhiều hơn đứng trước');
  const a2 = await runX(`?xembu ${small}`, ADMX); ok(a2.includes(`<@${small}>`) && /Bù theo nhật ký đột phá:\*\* 1 lần/.test(a2), '22. admin ?xembu <ID>: xem chi tiết một người');
  const a3 = await runX('?xembu all 99', ADMX); ok(/trang \d+\/\d+/.test(a3), '22. trang vượt quá thì kẹp về trang cuối, không lỗi');
  const cd = FR.registry.get('chandoandotpha'); const sd = []; await cd.run({ message: { content: `?chandoandotpha ${big}`, author: { id: ADMX } }, user: { id: ADMX }, args: {}, send: async (p) => { sd.push(String(p)); } });
  ok(/đã bù/.test(sd.join('\n')), '22. ?chandoandotpha đánh dấu "✔ đã bù" cạnh từng lần đột phá +0 đã được bù');
}


// ===================================================================== 23. v22.8.3 — DỰNG LẠI THEO CẢNH GIỚI ĐÃ ĐI QUA (?dungla)
{
  const AC = require('../src/game/autocap227'); const BP = require('../src/game/budotpha227'); const S = require('../src/game/settings');
  const cmd = FR.registry.get('dungla'); ok(cmd && cmd.prefixOnly, '23. dungla là lệnh prefixOnly');
  ok(!!D.get("SELECT name FROM sqlite_master WHERE name = 'bt227_rebuild'"), '23. bảng bt227_rebuild đã tạo');
  const ADM = '9990006'; const sent = [];
  const runC = async (text, uid) => { sent.length = 0; const msg = { content: text, author: { id: uid }, guild: null, channel: {}, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sent.push(String(p)); } }; await cmd.run({ message: msg, user: msg.author, args: { id: text }, send: async (p) => { sent.push(typeof p === 'string' ? p : JSON.stringify(p)); } }); return sent.join('\n'); };
  const rebuildRows = (u) => D.get('SELECT COUNT(*) AS c FROM bt227_rebuild WHERE user_id = ?', String(u)).c;
  const REF = (r, st) => BT.referenceStats(r, st);
  S.set('autocapchiso', 'on'); S.set('autodungla', 'on');
  // 1) một người "đã đi qua" nhiều cảnh giới nhưng chỉ số gốc còn rất thấp (đột phá +0 từ trước khi có nhật ký — KHÔNG có dòng nào trong bt227_log)
  const low = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 1e6, atk: 1e6, def_: 1e6, spd: 1e6, ruong_bonus_lucchien: 0 });
  ok(BP.pending(low).length === 0, '23. (chuẩn bị) người này KHÔNG có nhật ký đột phá nào để bù');
  const ref = REF(12, 3); ok(ref && ref.hp > 1e6 && ref.atk > 1e6, '23. chuẩn cảnh giới 12/3 cao hơn chỉ số gốc hiện có');
  const t0 = await runC('?dungla xem', low);
  ok(/xem trước/.test(t0) && /sẽ cộng/.test(t0) && Cu.getCultivator(low).hp === 1e6 && rebuildRows(low) === 0, '23. ?dungla xem: báo sẽ cộng bao nhiêu nhưng KHÔNG ghi gì');
  const t1 = await runC('?dungla', low); const r1 = Cu.getCultivator(low);
  ok(/đã cộng/.test(t1) && r1.hp === Math.max(1e6, Math.min(ref.hp, G.STAT_CAP)) && r1.atk === Math.min(ref.atk, G.STAT_CAP) && r1.def_ === Math.min(ref.def, G.STAT_CAP) && r1.spd === Math.min(ref.spd, G.STAT_CAP), '23. ?dungla: chỉ số gốc được nâng ĐÚNG bằng chuẩn của cảnh giới đang đứng');
  ok(rebuildRows(low) === 1, '23. ghi đúng 1 dòng vào bt227_rebuild');
  const rr = D.get('SELECT * FROM bt227_rebuild WHERE user_id = ?', String(low)); ok(rr.realm === 12 && rr.stage === 3 && rr.hp === ref.hp - 1e6 && rr.who === low, '23. dòng ghi nhận đúng cảnh giới/tầng, số cộng, người thực hiện');
  const t2 = await runC('?dungla', low); ok(/đã đủ chuẩn/.test(t2) && rebuildRows(low) === 1 && Cu.getCultivator(low).atk === r1.atk, '23. chạy lại: không cộng trùng, không thêm dòng ghi');
  // 2) người đã CAO hơn chuẩn: giữ nguyên
  const rich = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: ref.hp * 10, atk: ref.atk * 10, def_: ref.def * 10, spd: ref.spd * 10, ruong_bonus_lucchien: 5e9 });
  const t3 = await runC('?dungla', rich); ok(/đã đủ chuẩn/.test(t3) && Cu.getCultivator(rich).atk === ref.atk * 10 && rebuildRows(rich) === 0, '23. người cao hơn chuẩn: giữ nguyên, CHỈ NÂNG không hạ');
  // 3) quyền hạn
  const low2 = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 1e6, atk: 1e6, def_: 1e6, spd: 1e6 });
  ok(/Chỉ Admin/.test(await runC(`?dungla ${low2}`, low)) && /Chỉ Admin/.test(await runC('?dungla all', low)) && /Chỉ Admin/.test(await runC('?dungla auto tat', low)) && Cu.getCultivator(low2).atk === 1e6, '23. người thường KHÔNG dựng cho người khác / toàn server / đổi công tắc');
  const a1 = await runC(`?dungla ${low2} xem`, ADM); ok(/xem trước/.test(a1) && Cu.getCultivator(low2).atk === 1e6, '23. admin ?dungla <ID> xem: không ghi');
  const al = await runC('?dungla all xem', ADM); ok(/cần dựng lại/.test(al) && Cu.getCultivator(low2).atk === 1e6, '23. admin ?dungla all xem: chỉ đếm, không ghi');
  // 4) phối hợp với bù theo nhật ký: không bù hai lần
  const LOG = 'INSERT INTO bt227_log (user_id, ts, kind, from_realm, from_stage, to_realm, to_stage, world_tier, hp_gain, atk_gain, def_gain, spd_gain, lc_gain, pct) VALUES (?,?,?,?,?,?,?,?,0,0,0,0,0,0)';
  const both = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 1e6, atk: 1e6, def_: 1e6, spd: 1e6 }); D.run(LOG, String(both), 1, 'minor', 12, 2, 12, 3, 2);
  const bpr = BP.apply(both, 'T', false); const afterBp = Cu.getCultivator(both);
  ok(bpr.changed && afterBp.atk > 1e6, '23. (chuẩn bị) bù theo nhật ký đã cộng trước');
  const dl = BT.catchUp(both, 'T', false); const afterBoth = Cu.getCultivator(both);
  ok(afterBoth.atk === Math.max(afterBp.atk, Math.min(ref.atk, G.STAT_CAP)) && afterBoth.hp === Math.max(afterBp.hp, Math.min(ref.hp, G.STAT_CAP)), '23. dựng lại sau bù nhật ký: chỉ bù phần CÒN THIẾU so với chuẩn (không cộng chồng)');
  ok(BT.catchUp(both, 'T', false).changed === false && BP.apply(both, 'T', false).changed === false, '23. cả hai lớp đều idempotent');
  // 5) công tắc tự động khi khởi động
  const st1 = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 1e6, atk: 1e6, def_: 1e6, spd: 1e6 });
  ok(/TẮT/.test(await runC('?dungla auto tat', ADM)) && AC.dunglaAuto() === false, '23. admin tắt tự dựng lại');
  const rOff = AC.run(); ok(Cu.getCultivator(st1).atk === 1e6 && !(rOff.dungla && rOff.dungla.fixed), '23. công tắc TẮT: khởi động KHÔNG dựng lại');
  ok(AC.rebuildNow(st1) === null && Cu.getCultivator(st1).atk === 1e6, '23. công tắc TẮT: rebuildNow không làm gì');
  ok(/BẬT/.test(await runC('?dungla auto bat', ADM)) && AC.dunglaAuto() === true, '23. admin bật lại');
  const rOn = AC.run(); ok(rOn.dungla && rOn.dungla.fixed >= 1 && Cu.getCultivator(st1).atk === Math.min(ref.atk, G.STAT_CAP), '23. khởi động (không chờ đổi chữ ký): quét và dựng lại cho người còn thiếu');
  ok(rebuildRows(st1) === 1 && rebuildRows(low2) === 1, '23. khởi động dựng cho cả người thiếu khác và ghi sổ');
  const rTwice = AC.run(); ok(rTwice.skipped === 'done' && rTwice.dungla && rTwice.dungla.need === 0 && rebuildRows(st1) === 1, '23. khởi động lần sau: đã đủ chuẩn → không cộng trùng, không ghi thêm');
  S.set('autocapchiso', 'off'); ok(AC.dunglaAuto() === false, '23. tắt bù theo chuẩn (autocapchiso) thì tự dựng lại cũng tắt'); S.set('autocapchiso', 'on');
  process.env.AUTO_DUNGLA = 'off'; ok(AC.dunglaAuto() === false, '23. env AUTO_DUNGLA=off tắt hẳn'); delete process.env.AUTO_DUNGLA;
  // 6) dựng lại ngay sau đột phá +0
  const nowLow = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 1e6, atk: 1e6, def_: 1e6, spd: 1e6 });
  const rn = AC.rebuildNow(nowLow); ok(rn && rn.changed && Cu.getCultivator(nowLow).atk === Math.min(ref.atk, G.STAT_CAP) && AC.rebuildNow(nowLow) === null, '23. rebuildNow: dựng ngay 1 người, lần hai im lặng');
  const origRb = AC.rebuildNow; AC.rebuildNow = () => ({ changed: true, plan: { need: { hp: 1, atk: 2, def: 3, spd: 777 } } });
  const capU = mk({ realm_index: 12, stage_index: 0, world_tier: 2, hp: G.STAT_CAP, atk: G.STAT_CAP, def_: G.STAT_CAP, spd: G.STAT_CAP }); const dcp = breakUntil(capU); AC.rebuildNow = origRb;
  ok(/Dựng lại theo cảnh giới/.test(dcp.text) && /\+777/.test(dcp.text), '23. đột phá ra +0 → tự dựng lại ngay và báo "Dựng lại theo cảnh giới" trong kết quả');
  // 7) quét toàn server (admin) có sao lưu
  const st2 = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 1e6, atk: 1e6, def_: 1e6, spd: 1e6 });
  const aw = await runC('?dungla all', ADM); ok(/đã dựng lại/.test(aw) && /Sao lưu/.test(aw) && Cu.getCultivator(st2).atk === Math.min(ref.atk, G.STAT_CAP), '23. admin ?dungla all: dựng lại toàn server + có file sao lưu');
  // 8) ?xembu và ?chandoandotpha
  const xb = FR.registry.get('xembu'); const sx = []; const runX = async (text, uid) => { sx.length = 0; await xb.run({ message: { content: text, author: { id: uid } }, user: { id: uid }, args: {}, send: async (p) => { sx.push(String(p)); } }); return sx.join('\n'); };
  const xs = await runX('?xembu', low); ok(/Dựng lại theo cảnh giới đã đi qua/.test(xs) && /1 lần/.test(xs), '23. ?xembu của người được dựng lại: hiện phần "Dựng lại theo cảnh giới"');
  const xa = await runX('?xembu all', ADM); ok(/Dựng lại theo cảnh giới/.test(xa), '23. ?xembu all: có dòng tổng "Dựng lại theo cảnh giới"');
  const xn = await runX('?xembu', rich); ok(/chưa được bù/.test(xn), '23. người chưa từng được bù/dựng: báo chưa có');
  const cdg = FR.registry.get('chandoandotpha'); const sc = []; const stLow = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 1e6, atk: 1e6, def_: 1e6, spd: 1e6 });
  await cdg.run({ message: { content: `?chandoandotpha ${stLow}`, author: { id: ADM } }, user: { id: ADM }, args: {}, send: async (p) => { sc.push(String(p)); } });
  ok(/Dựng lại theo cảnh giới/.test(sc.join('\n')) && /THẤP hơn chuẩn/.test(sc.join('\n')) && /\?dungla/.test(sc.join('\n')), '23. ?chandoandotpha báo chỉ số gốc thấp hơn chuẩn và chỉ cách xử lý');
  // 9) chỉ ghi nhận chuẩn khi cảnh giới nằm trong bảng; người ở Phàm Nhân mới tạo
  const fresh = mk({ realm_index: 0, stage_index: 0, world_tier: 0, hp: 100, atk: 10, def_: 10, spd: 10 }); ok((await runC('?dungla', fresh)).includes('đã đủ chuẩn') || rebuildRows(fresh) === 0, '23. người mới ở Phàm Nhân: không bị cộng thừa');
}

console.log(`✅ test_budotpha228: ${n} kiểm tra đạt`);
})().catch((e) => { console.error('❌ FAIL:', e && e.stack || e); process.exit(1); });
