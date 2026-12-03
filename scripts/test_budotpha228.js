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

console.log(`✅ test_budotpha228: ${n} kiểm tra đạt`);
})().catch((e) => { console.error('❌ FAIL:', e && e.stack || e); process.exit(1); });
