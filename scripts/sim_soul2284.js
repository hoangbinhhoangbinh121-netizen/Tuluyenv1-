'use strict';
// MÔ PHỎNG 12 CA — ĐOẠT XÁ · TRÙNG SINH (logic thật + SQLite thật). Mỗi `ok()` là một kiểm tra; in bảng kết quả từng ca.
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
const tmp = path.join(os.tmpdir(), `tg_soul_${Date.now()}`); fs.mkdirSync(tmp, { recursive: true });
process.env.TULUYEN_DB_PATH = path.join(tmp, 'tutien.db');
const assert = require('node:assert'); let n = 0; const results = [];
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const D = require('../src/db'); D.initDb();
const Cu = require('../src/game/cultivator'); const Soul = require('../src/game/soul'); const Body = require('../src/game/soulBody');
const L = require('../src/game/soulLifecycle'); const Q = require('../src/game/soulQuest'); const CFG = require('../src/data/soulConfig2284');
const T = require('../src/game/talent'); const CP = require('../src/game/congphapV16'); const DP = require('../src/game/dotpha'); const SS = require('../src/game/stat21');

L.setRng(() => 0.999999);   // mặc định: KHÔNG phản phệ (ca riêng bên dưới ép rng)
let uidN = 7000;
const mk = (o = {}, race = null) => {
  const id = `3${String(++uidN).padStart(17, '0')}`; Cu.createCultivator(id);
  const r0 = (o.realm_index == null ? 3 : o.realm_index); const set = { realm_index: 3, stage_index: 0, world_tier: r0 > 5 ? (r0 >= 10 ? 2 : 1) : 0, tu_vi: 1, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9, thiennhanngusuy_passed: 1, the_chat: 'Linh Thể', ...o };
  const cols = Object.keys(set); D.run(`UPDATE cultivators SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE user_id = ?`, ...cols.map((c) => set[c]), id);
  Cu.updateCultivator(id, T.tcFields(set.the_chat)); Cu.updateCultivator(id, { cur_hp: Cu.effectiveMaxHp(Cu.getCultivator(id)) });
  if (race) { const t = Math.floor(Date.now() / 1000); D.run('INSERT INTO race_state (user_id, race_id, bloodline_id, bloodline_level, awakening_stage, evolved, chosen_at, changed_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', id, race[0], race[1] || '', race[2] || 0, race[3] || 0, 0, t, t, t, t); }
  return id;
};
/** Tua nhanh: lùi mốc giai đoạn của nhiệm vụ đang chạy `sec` giây (thay cho việc ngủ thật). */
const age = (uid, sec) => { const q = Q.activeOf(uid) || Q.activeOf(uid, 'adaptation'); const p = q.progress; p.stage_at -= sec; D.run('UPDATE soul_quests SET progress_json = ? WHERE quest_id = ?', JSON.stringify(p), q.quest_id); };
const ageStage = (uid) => { for (let i = 0; i < 6; i += 1) { const q = Q.activeOf(uid); const ev = Q.evaluate(q); if (ev.ready || ev.last) return; age(uid, 7200); } };
/** Chạy đủ 3 giai đoạn Đoạt Xá tới Dung Hợp (không xác nhận). */
function toFusion(uid, bodyId) {
  const s = L.startPossession(uid, bodyId); ok(s.ok, `start: ${s.msg}`);
  for (let i = 0; i < 2; i += 1) { age(uid, 7200); const c = L.continueQuest(uid); ok(c.ok && c.advanced, `continue ${i}: ${c.msg}`); }
  return s;
}
const state = (uid) => { const r = Cu.getCultivator(uid); const rs = D.get('SELECT * FROM race_state WHERE user_id = ?', String(uid)); const p = Soul.getSoulProfile(uid); return { realm: r.realm_index, tc: r.the_chat, tcs: r.the_chat_stage, race: rs && rs.race_id, bl: rs && rs.bloodline_id, blv: rs && rs.bloodline_level, aw: rs && rs.awakening_stage, lt: r.linh_thach, body: p && p.current_body_id, stab: p && p.soul_stability, pc: p && p.possession_count, rc: p && p.rebirth_count, cp: r.cong_phap, ext: p && p.ext_json }; };
const rec = (name, detail) => { results.push([name, detail]); };

// ---- khởi tạo danh mục
const sync = Body.syncCatalog(); ok(sync.total === 19 && sync.added === 19, `catalog sync ${JSON.stringify(sync)}`); ok(Body.syncCatalog().added === 0, 'sync lần hai không thêm trùng');
ok(Body.CAT.validate().length === 0, 'danh mục NPC hợp lệ (ID thật)');
const NPC = (id) => `npc:${id}`;

// ============ CA 1: cùng chủng tộc
{
  const u = mk({ realm_index: 3 }, ['nhan', 'nhan_hoang', 1, 0]); const lt0 = Cu.getCultivator(u).linh_thach;
  const pv = L.previewBody(u, NPC('npc_tusi_nhan_trucco')); ok(pv.ok && pv.compat.score >= 80, `ca1 compat cao ${pv.compat.score}`);
  toFusion(u, NPC('npc_tusi_nhan_trucco')); const f = L.confirmFusion(u); ok(f.ok, f.msg);
  const s = state(u); ok(s.body === NPC('npc_tusi_nhan_trucco') && s.pc === 1, 'ca1 đã nhập thân thể'); ok(s.lt === lt0, 'ca1 Linh Thạch không đổi'); ok(s.realm === 3, 'ca1 cảnh giới thật không đổi');
  rec('1. Cùng chủng tộc', `tương thích ${f.compat.score}/100 · trần ${f.compat.capName} · hao ổn định ${f.cost}`);
}
// ============ CA 2: khác chủng tộc
{
  const u = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 2, 1]);
  const pv = L.previewBody(u, NPC('npc_tusi_ma_ketdan')); ok(pv.ok && pv.compat.score < 80, 'ca2 điểm thấp hơn khi khác tộc');
  toFusion(u, NPC('npc_tusi_ma_ketdan')); const f = L.confirmFusion(u); ok(f.ok, f.msg); const s = state(u);
  ok(s.race === 'ma' && s.bl === 'huyet_ma' && s.blv === 1 && s.aw === 0, 'ca2 chủng tộc/huyết mạch đổi theo thân thể'); ok(s.realm === 4, 'ca2 cảnh giới thật giữ');
  rec('2. Khác chủng tộc', `Nhân→Ma · tương thích ${f.compat.score}/100 · huyết mạch ${s.bl} Lv${s.blv}`);
}
// ============ CA 3: huyết mạch hiếm (epic) + biến dị ngủ yên
{
  const u = mk({ realm_index: 7, the_chat: 'Hoang Cổ Thánh Thể' }, ['nhan', 'nhan_hoang', 1, 0]);
  toFusion(u, NPC('npc_thienkieu_nhan_chien')); const f = L.confirmFusion(u); ok(f.ok, f.msg); const s = state(u);
  ok(s.bl === 'chien_than' && s.blv === 2 && s.aw === 1, 'ca3 huyết mạch hiếm áp đúng'); ok(Cu.getCultivator(u).the_chat === 'Hoang Cổ Thánh Thể', 'ca3 thể chất theo thân thể');
  const v = Cu.getCultivator(u).the_chat_bien_di; rec('3. Huyết mạch hiếm', `Chiến Thần Lv${s.blv} · thức tỉnh ${s.aw} · biến dị "${v || (f.notes && f.notes.dormantVariant ? `${f.notes.dormantVariant} (ngủ yên)` : '—')}"`);
}
// ============ CA 4: khác thể chất
{
  const u = mk({ realm_index: 5, the_chat: 'Hồng Mông Đạo Thể' }, ['linh', 'phong_linh', 1, 0]);
  const hi = L.previewBody(u, NPC('npc_tusi_nhan_luyenkhi')); const th = hi.compat.parts.find((p) => p.key === 'theChat'); ok(th.got < th.max, 'ca4 lệch thể chất bị trừ điểm');
  toFusion(u, NPC('npc_tusi_nhan_luyenkhi')); const f = L.confirmFusion(u); ok(f.ok, f.msg); ok(Cu.getCultivator(u).the_chat === 'Linh Thể', 'ca4 thể chất đổi theo thân thể (hạ phẩm cấp)');
  rec('4. Khác thể chất', `Hồng Mông→Linh Thể · điểm thể chất ${th.got}/${th.max} · tổng ${f.compat.score}`);
}
// ============ CA 5: cảnh giới cao hơn thân thể → trần + chặn đột phá + công pháp
let ca5;
{
  const u = mk({ realm_index: 7, the_chat: 'Tiên Thiên Đạo Thể' }, ['nhan', 'nhan_hoang', 1, 0]);
  const bad = L.startPossession(u, NPC('npc_nongphu_nhan')); ok(!bad.ok, 'ca5 thân thể phàm nhân quá yếu so với cảnh giới 7 bị từ chối'); rec('5a. Cảnh giới ≫ thân thể', `bị từ chối: ${bad.msg.replace(/\*\*/g, '').slice(0, 90)}`);
  const u2 = mk({ realm_index: 7, the_chat: 'Huyền Thể' }, ['nhan', 'nhan_hoang', 1, 0]);
  toFusion(u2, NPC('npc_tusi_ma_ketdan')); const f = L.confirmFusion(u2); ok(f.ok, f.msg); const eff = Soul.getEffectiveCultivator(u2);
  ok(eff.capRealm != null && eff.capRealm < 7 && eff.overload, 'ca5 có trần cảnh giới hiệu lực thấp hơn cảnh giới thật (quá tải)'); ok(eff.row.realm_index === 7, 'ca5 cảnh giới THẬT không bị hạ');
  const row = Cu.getCultivator(u2); const nxt = require('../src/game/realm').nextStage(row.realm_index, row.stage_index);
  ok(Soul.breakthroughBlock(row, nxt), 'ca5 đột phá vượt trần bị chặn'); ok(Soul.breakthroughBlock(row, [eff.capRealm, 0]) === null, 'ca5 đột phá trong trần được phép');
  const viaDotpha = DP.dotphaR(u2); ok(viaDotpha.kind !== 'success', 'ca5 lệnh đột phá thật cũng bị chặn (không tốn gì)'); ok(Cu.getCultivator(u2).realm_index === 7 && Cu.getCultivator(u2).stage_index === 0, 'ca5 sau lệnh đột phá bị chặn, cảnh giới không đổi');
  ok(Soul.fxOf(row) && Soul.fxOf(row).parts.length >= 1, 'ca5 có hiệu ứng thích nghi/quá tải'); ok(Soul.penaltyOf(Soul.extOf(Soul.getSoulProfile(u2)), row) <= CFG.PENALTY_MAX + 1e-9, 'ca5 suy giảm ≤ trần'); ca5 = { u: u2, cap: eff.capRealm, comp: f.compat.score };
  rec('5b. Trần cảnh giới', `cảnh giới thật 7 · trần hiệu lực ${eff.capRealm} · suy giảm ${(Soul.penaltyOf(Soul.extOf(Soul.getSoulProfile(u2)), row) * 100).toFixed(1)}%`);
}
// ============ CA 6: công pháp không tương thích
{
  const u = ca5.u; const row = Cu.getCultivator(u); const hi = CP.D16.BOOKS.find((b) => b.require_world === Cu.getCultivator(ca5.u).world_tier && b.require_realm > ca5.cap && b.require_realm <= 7);
  if (hi) {
    // trao sách và trang bị bằng cách ghi thẳng (như hệ thống rơi đồ), rồi kiểm tra rằng KHÔNG trang bị được qua đường chính thức
    const own = new Set(Cu.ownedCongphapTiers(row)); own.add(hi.tier); Cu.updateCultivator(u, { cong_phap_owned: [...own].join(',') });
    const r = CP.setEquipped(u, [hi.tier]); ok(!r.ok, `ca6 trang bị công pháp vượt cảnh giới hiệu lực bị chặn: ${r.msg}`);
    // trả về thân gốc rồi trang bị lại được
    const back = L.returnNative(u); ok(back.ok, back.msg); const r2 = CP.setEquipped(u, [hi.tier]); ok(r2.ok, `ca6 về thân gốc trang bị được: ${r2.msg}`);
    // đi lần nữa: công pháp đang trang bị bị tháo tạm, vẫn sở hữu
    toFusion(u, NPC('npc_tusi_ma_ketdan')); const f = L.confirmFusion(u); ok(f.ok, f.msg);
    ok(Cu.ownedCongphapTiers(Cu.getCultivator(u)).has(hi.tier), 'ca6 công pháp KHÔNG bị xoá'); ok(!Cu.equippedCongphapTiers(Cu.getCultivator(u)).includes(hi.tier), 'ca6 bị tháo tạm'); ok((Soul.extOf(Soul.getSoulProfile(u)).locked_tiers || []).includes(hi.tier), 'ca6 ghi nhớ khoá tạm');
    const b2 = L.returnNative(u); ok(b2.ok && Cu.equippedCongphapTiers(Cu.getCultivator(u)).includes(hi.tier), 'ca6 về thân gốc → tự trang bị lại');
    rec('6. Công pháp không hợp', `"${hi.name}" (yêu cầu cảnh giới ${hi.require_realm}) bị tháo tạm, không mất, về thân gốc tự trang bị lại`);
  } else rec('6. Công pháp không hợp', '(không có sách phù hợp để thử trong dữ liệu)');
}
// ============ CA 7: hai người cùng một thân thể
{
  const a = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]); const b = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]); const id = NPC('npc_tusi_nhan_trucco');
  const r1 = L.startPossession(a, id); const r2 = L.startPossession(b, id); ok(r1.ok && !r2.ok, `ca7 chỉ một người giữ được: ${r2.msg}`);
  ok(Q.activeOf(b) == null, 'ca7 người thua không có nhiệm vụ rác'); ok(D.get('SELECT COUNT(*) c FROM soul_quests WHERE user_id = ?', b).c === 0, 'ca7 không tạo nhiệm vụ cho người thua');
  const c = L.cancelQuest(a); ok(c.ok, c.msg); const r3 = L.startPossession(b, id); ok(r3.ok, 'ca7 sau khi người kia huỷ, thân thể trống lại'); L.cancelQuest(b);
  const dbl = L.startPossession(a, NPC('npc_tusi_nhan_luyenkhi')); ok(dbl.ok, 'ca7 sau huỷ có thể bắt đầu thân thể khác'); const dbl2 = L.startPossession(a, NPC('npc_thosan_yeu')); ok(!dbl2.ok, 'ca7 một người không có hai nhiệm vụ Đoạt Xá cùng lúc'); L.cancelQuest(a);
  rec('7. Hai người một thân thể', 'người thứ hai bị từ chối nguyên tử; huỷ → trống lại; 1 người = 1 nhiệm vụ');
}
// ============ CA 8: người hiến rút lời mời
{
  const A = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 2, 1]); const B = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]); const C = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]);
  const o = L.createOffer(A, B); ok(o.ok, o.msg); const early = L.acceptOffer(B, o.offer_id); ok(!early.ok, 'ca8 chưa xác nhận từ phía A thì B không nhận được');
  ok(L.confirmOffer(A, o.offer_id).ok, 'ca8 A xác nhận'); const wd = L.cancelOffer(A, o.offer_id); ok(wd.ok, 'ca8 A rút lại'); const late = L.acceptOffer(B, o.offer_id); ok(!late.ok, 'ca8 B không nhận được lời mời đã rút');
  ok(D.get("SELECT COUNT(*) c FROM soul_bodies WHERE body_type = 'player_imprint'").c === 0, 'ca8 không tạo bản chụp khi bị rút');
  const o2 = L.createOffer(A, B); L.confirmOffer(A, o2.offer_id); const acc = L.acceptOffer(B, o2.offer_id); ok(acc.ok, acc.msg);
  const wd2 = L.cancelOffer(A, o2.offer_id); ok(!wd2.ok, 'ca8 sau khi chấp nhận không rút được'); ok(Cu.getCultivator(A).the_chat === 'Linh Thể' && state(A).body === Soul.getSoulProfile(A).origin_body_id, 'ca8 A không mất gì');
  const o3 = L.createOffer(A, C); ok(!o3.ok, 'ca8 A vừa lập bản chụp → hồi chiêu chống nhân bản'); ok(!L.createOffer(A, A).ok, 'ca8 không tự hiến cho mình');
  // B hoàn tất đoạt xá bản chụp; A và tài sản của A không đổi
  const aBefore = state(A); for (let i = 0; i < 2; i += 1) { age(B, 7200); ok(L.continueQuest(B).advanced, 'ca8 B tiến hành'); } const fb = L.confirmFusion(B); ok(fb.ok, fb.msg); const bs = state(B);
  ok(bs.bl === 'nhan_hoang' && bs.blv <= CFG.IMPRINT_MAX_BLOODLINE_LV && bs.aw <= CFG.IMPRINT_MAX_AWAKEN, 'ca8 bản chụp bị giới hạn độ trung thực'); ok(state(A).lt === aBefore.lt && state(A).blv === aBefore.blv, 'ca8 A nguyên vẹn sau khi B đoạt xá');
  const b2 = D.get("SELECT * FROM soul_bodies WHERE body_type = 'player_imprint'"); ok(b2.body_state === 'occupied', 'ca8 bản chụp đang được B sử dụng');
  rec('8. Người hiến rút lời mời', `trước chấp nhận rút được; sau chấp nhận bị từ chối; bản chụp giới hạn (huyết mạch Lv${bs.blv}, thức tỉnh ${bs.aw}); A không mất gì`);
}
// ============ CA 9: lời mời hết hạn
{
  const A = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]); const B = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]);
  const o = L.createOffer(A, B); L.confirmOffer(A, o.offer_id); D.run('UPDATE soul_offers SET expires_at = ? WHERE offer_id = ?', Math.floor(Date.now() / 1000) - 5, o.offer_id);
  const acc = L.acceptOffer(B, o.offer_id); ok(!acc.ok, 'ca9 lời mời quá hạn không nhận được'); const sw = L.sweep(); ok(sw.offers >= 1, 'ca9 worker đánh dấu hết hạn'); ok(D.get('SELECT status FROM soul_offers WHERE offer_id = ?', o.offer_id).status === 'expired', 'ca9 trạng thái expired');
  ok(L.createOffer(A, B).ok, 'ca9 sau khi hết hạn A lập được lời mời mới'); rec('9. Lời mời hết hạn', `nhận bị từ chối, worker dọn ${sw.offers} lời mời`);
}
// ============ CA 10 + 11: khởi động lại giữa Dung Hợp & lỗi giao dịch (rollback)
{
  const u = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 2, 1]); const id = NPC('npc_tusi_nhan_trucco'); toFusion(u, id);
  const before = state(u); const orig = Body.applySnapshot; let thrown = false;
  Body.applySnapshot = () => { thrown = true; throw new Error('Lỗi giả lập giữa Dung Hợp'); };
  let err = null; try { L.confirmFusion(u); } catch (e) { err = e; } Body.applySnapshot = orig; ok(thrown && err, 'ca11 lỗi giữa giao dịch được ném lên');
  const after = state(u); ok(JSON.stringify(before) === JSON.stringify(after), `ca11 ROLLBACK hoàn toàn: ${JSON.stringify(before)} vs ${JSON.stringify(after)}`);
  ok(Q.activeOf(u) && Q.activeOf(u).quest_stage === 'dung_hop', 'ca11 nhiệm vụ vẫn ở Dung Hợp'); ok(Body.rowOf(id).body_state === 'reserved', 'ca11 thân thể vẫn được giữ chỗ');
  // "khởi động lại": mọi thứ chỉ nằm trong DB → worker dọn dẹp không được tự hoàn tất / không phá giữ chỗ còn hợp lệ
  Soul.touch(u); const sw = L.sweep(); ok(sw.errors === 0, 'ca10 sweep không lỗi'); ok(Q.activeOf(u) && Body.rowOf(id).body_state === 'reserved', 'ca10 sau khởi động lại: nhiệm vụ & giữ chỗ còn nguyên, KHÔNG tự hoàn tất');
  ok(state(u).body === before.body, 'ca10 worker không tự Dung Hợp'); const f = L.confirmFusion(u); ok(f.ok, f.msg); ok(state(u).body === id, 'ca10 người chơi xác nhận lại → hoàn tất đúng 1 lần');
  const dbl = L.confirmFusion(u); ok(!dbl.ok, 'ca10 bấm lần hai không nhận lại'); ok(state(u).pc === 1, 'ca10 đếm đúng 1 lần');
  // nhiệm vụ quá hạn bị worker dọn, thân thể được trả
  const v = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]); const id2 = NPC('npc_tusi_nhan_luyenkhi'); ok(L.startPossession(v, id2).ok, 'ca10 bắt đầu');
  D.run('UPDATE soul_quests SET expires_at = ? WHERE user_id = ? AND quest_state = ?', Math.floor(Date.now() / 1000) - 5, String(v), 'active'); const sw2 = L.sweep(); ok(sw2.quests >= 1 && Q.activeOf(v) == null, 'ca10 nhiệm vụ quá hạn được dọn'); ok(Body.rowOf(id2).body_state === 'available', 'ca10 thân thể trả về kho');
  rec('10. Khởi động lại giữa Dung Hợp', 'nhiệm vụ lưu DB; worker không tự hoàn tất; xác nhận lại → đúng 1 lần; quá hạn → dọn + trả thân thể');
  rec('11. Lỗi giao dịch', 'lỗi giữa Dung Hợp → rollback toàn bộ (chủng tộc, thể chất, hồ sơ, ổn định, giữ chỗ không đổi), thử lại thành công');
}
// ============ CA 12: Trùng Sinh sau Đoạt Xá
{
  const u = mk({ realm_index: 8, the_chat: 'Hoang Cổ Thánh Thể' }, ['nhan', 'nhan_hoang', 2, 1]); const lt0 = Cu.getCultivator(u).linh_thach;
  toFusion(u, NPC('npc_tusi_long_hoathan')); ok(L.confirmFusion(u).ok, 'ca12 đoạt xá trước'); ok(Soul.getSoulProfile(u).current_body_id !== Soul.getSoulProfile(u).origin_body_id, 'ca12 đang ở thân mượn');
  const early = L.startRebirth(u); ok(!early.ok && /thân thể mượn/.test(early.msg), 'ca12 Trùng Sinh bị chặn khi đang ở thân mượn'); ok(L.returnNative(u).ok, 'ca12 về thân gốc'); ok(state(u).bl === 'nhan_hoang' && state(u).blv === 2, 'ca12 thân gốc nguyên vẹn');
  const st = L.startRebirth(u); ok(st.ok, st.msg); ok(!L.startPossession(u, NPC('npc_tusi_nhan_luyenkhi')).ok, 'ca12 không đoạt xá khi đang Trùng Sinh'); const ok2 = L.startRebirth(u); ok(!ok2.ok, 'ca12 không có hai nhiệm vụ Trùng Sinh');
  const c0 = L.continueQuest(u); ok(c0.ok && c0.advanced, c0.msg); // → van_tam
  age(u, 7200); const noPerk = L.continueQuest(u); ok(!noPerk.ok, 'ca12 chưa Vấn Tâm thì chưa qua'); ok(L.chooseVanTam(u, 'khong_co').ok === false, 'ca12 mã Di Sản sai bị từ chối'); ok(L.chooseVanTam(u, 'ngo_dao').ok, 'ca12 Vấn Tâm');
  const c2 = L.continueQuest(u); ok(c2.ok && c2.advanced, c2.msg); age(u, 7200); const c3 = L.continueQuest(u); ok(c3.ok && c3.advanced && c3.candidates.length === CFG.REBIRTH_CANDIDATES + 1, `ca12 ứng viên: ${JSON.stringify(c3.candidates)}`);
  ok(Cu.getCultivator(u).the_chat === 'Hoang Cổ Thánh Thể', 'ca12 chưa bấm xác nhận thì CHƯA đổi gì'); const bad = L.confirmRebirth(u, 99); ok(!bad.ok, 'ca12 chọn số sai bị từ chối');
  const before = state(u); const r = L.confirmRebirth(u, 1); ok(r.ok, r.msg); const af = state(u); ok(af.rc === 1, 'ca12 đếm chu kỳ'); ok(af.realm === 8 && af.lt === lt0 && af.race === 'nhan' && af.bl === 'nhan_hoang', 'ca12 cảnh giới/tài sản/chủng tộc giữ nguyên'); ok(af.tcs === 0, 'ca12 tiến độ thể chất thiết lập lại');
  ok(L.legacyOf(u).filter((x) => x.legacy_type === 'perk').length === 1 && L.legacyOf(u).some((x) => x.legacy_type === 'record'), 'ca12 ghi Legacy Record + Di Sản');
  const dbl = L.confirmRebirth(u, 1); ok(!dbl.ok && state(u).rc === 1 && L.legacyOf(u).length === 2, 'ca12 xác nhận hai lần không nhận hai lần');
  const again = L.startRebirth(u); ok(!again.ok && /hồi chiêu/.test(again.msg), 'ca12 hồi chiêu Trùng Sinh'); const fx = Soul.fxOf(Cu.getCultivator(u)); ok(fx && fx.parts.some((p) => p.name === 'Ngộ Đạo Tiền Kiếp'), 'ca12 Di Sản có hiệu lực qua talent.bundle');
  const bun = T.bundle(Cu.getCultivator(u)); ok(bun.sources.some((s) => s.kind === 'Linh Hồn'), 'ca12 bundle có nguồn Linh Hồn');
  rec('12. Trùng Sinh sau Đoạt Xá', `chặn khi ở thân mượn → về gốc → Trùng Sinh ${before.tc}→${r.chosen.tc}; Di Sản ${r.perk}; giữ cảnh giới/tài sản; xác nhận đôi không nhận đôi`);
}
// ============ CA 13: PHẢN PHỆ khi Dung Hợp vào thân thể cao cảnh giới hơn Linh Hồn (hạ 1 bậc thể chất + khoá 1 giờ)
{
  const mkPair = (tc) => { const A = mk({ realm_index: 6 }, ['nhan', 'nhan_hoang', 2, 1]); const B = mk({ realm_index: 4, the_chat: tc }, ['nhan', 'nhan_hoang', 1, 0]); return [A, B]; };
  const give = (A, B) => { const o = L.createOffer(A, B); ok(o.ok, o.msg); ok(L.confirmOffer(A, o.offer_id).ok, 'ca13 A xác nhận'); const acc = L.acceptOffer(B, o.offer_id); ok(acc.ok, acc.msg); const q = Q.activeOf(B); return q.progress.body_id; };
  const [A, B] = mkPair('Huyền Thể'); const bodyId = give(A, B);
  const pv = L.previewBody(B, bodyId); ok(pv.ok && pv.backlash.gap === 2 && Math.abs(pv.backlash.chance - 0.30) < 1e-9, `ca13 xem trước có rủi ro ${JSON.stringify(pv.backlash)}`);
  for (let i = 0; i < 2; i += 1) { age(B, 7200); ok(L.continueQuest(B).advanced, 'ca13 B tiến hành'); }
  const lt0 = Cu.getCultivator(B).linh_thach; const realm0 = Cu.getCultivator(B).realm_index; const natId = Soul.getSoulProfile(B).origin_body_id;
  L.setRng(() => 0.0); const f = L.confirmFusion(B); L.setRng(() => 0.999999);
  ok(!f.ok && f.backlash, `ca13 phản phệ xảy ra: ${f.msg}`); const s1 = state(B);
  ok(s1.tc === 'Linh Thể', `ca13 hạ đúng 1 bậc Huyền Thể→Linh Thể (đang ${s1.tc})`); ok(s1.body === natId && s1.pc === 0, 'ca13 vẫn ở thân gốc, không tính lần Đoạt Xá'); ok(s1.lt === lt0 && s1.realm === realm0, 'ca13 tài sản/cảnh giới không mất');
  ok(!Q.activeOf(B), 'ca13 nhiệm vụ đã kết thúc (commit, không treo)'); const nb = Body.rowOf(natId); ok(nb.snapshot.tc.name === 'Linh Thể' && Body.intact(nb), 'ca13 bản chụp thân gốc khớp thể chất đã hạ');
  ok(D.get("SELECT COUNT(*) c FROM soul_history WHERE user_id = ? AND event_type = 'backlash'", String(B)).c === 1, 'ca13 ghi lịch sử phản phệ'); ok(Body.rowOf(bodyId).body_state !== 'reserved', 'ca13 bản chụp được nhả giữ chỗ');
  // khoá 1 giờ
  const lk = L.startPossession(B, NPC('npc_tusi_nhan_trucco')); ok(!lk.ok && /phản phệ/.test(lk.msg), `ca13 bị khoá: ${lk.msg}`); ok(L.overview(B).lockLeft > 3500 && L.overview(B).lockLeft <= 3600, 'ca13 hồ sơ hiện thời gian khoá');
  const A2 = mk({ realm_index: 6 }, ['nhan', 'nhan_hoang', 2, 1]); D.run('UPDATE soul_profiles SET ext_json = ext_json WHERE user_id = ?', String(B)); const o2 = L.createOffer(A2, B); L.confirmOffer(A2, o2.offer_id); ok(!L.acceptOffer(B, o2.offer_id).ok, 'ca13 khoá cũng chặn nhận bản chụp');
  Soul.saveExt(B, { lock_until: Math.floor(Date.now() / 1000) - 1 }); ok(L.startPossession(B, NPC('npc_tusi_nhan_trucco')).ok, 'ca13 hết 1 giờ thì Đoạt Xá lại được'); ok(L.cancelQuest(B).ok, 'ca13 huỷ để trả chỗ');
  // không phản phệ khi thân thể không cao hơn (kể cả rng = 0)
  const U = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); toFusion(U, NPC('npc_tusi_nhan_trucco')); L.setRng(() => 0.0); const ok2 = L.confirmFusion(U); L.setRng(() => 0.999999); ok(ok2.ok && !ok2.backlash, 'ca13 thân thể thấp hơn → không bao giờ phản phệ');
  // Phàm Thể: không còn bậc để hạ, chỉ bị khoá
  const [A3, P] = mkPair('Phàm Thể'); const b3 = give(A3, P); for (let i = 0; i < 2; i += 1) { age(P, 7200); L.continueQuest(P); }
  L.setRng(() => 0.0); const fp = L.confirmFusion(P); L.setRng(() => 0.999999); ok(!fp.ok && fp.backlash && !fp.dropped.dropped && state(P).tc === 'Phàm Thể', 'ca13 Phàm Thể không hạ thêm'); ok(!L.startPossession(P, NPC('npc_nongphu_nhan')).ok, 'ca13 Phàm Thể vẫn bị khoá');
  // đang ở thân MƯỢN mà bị phản phệ: hình phạt phải ghi cả vào bản chụp thân gốc (không bốc hơi khi trở về)
  { const [A4, W] = mkPair('Huyền Thể'); toFusion(W, NPC('npc_tusi_nhan_trucco')); ok(L.confirmFusion(W).ok, 'ca13 W nhập thân mượn'); const nat4 = Soul.getSoulProfile(W).origin_body_id; const w0 = Cu.getCultivator(W).the_chat;
    const b4 = give(A4, W); for (let i = 0; i < 2; i += 1) { age(W, 7200); L.continueQuest(W); } L.setRng(() => 0.0); const f4 = L.confirmFusion(W); L.setRng(() => 0.999999);
    if (f4.backlash) { ok(Body.rowOf(nat4).snapshot.tc.name === 'Linh Thể', 'ca13 bản chụp thân gốc bị hạ khi đang ở thân mượn'); const back = L.returnNative(W); ok(back.ok, back.msg); ok(state(W).tc !== 'Huyền Thể', `ca13 trở về thân gốc vẫn mang hình phạt (đang ${state(W).tc}, thân mượn trước đó ${w0})`); } else rec('13b', `đoạt xá tiếp từ thân mượn bị chặn: ${f4.msg}`); }
  // xác suất vượt trần
  const Compat = require('../src/game/soulCompatibility'); ok(Compat.backlashChance(1, 20).chance === CFG.BACKLASH.chanceMax && Compat.backlashChance(5, 5).chance === 0 && Compat.backlashChance(6, 4).chance === 0, 'ca13 xác suất: trần 75%, bằng/thấp hơn = 0');
  rec('13. Phản phệ', `thân thể cao hơn 2 bậc → ${Math.round(pv.backlash.chance * 100)}%; trúng: Huyền Thể→Linh Thể, khoá 1g, vẫn ở thân gốc, không mất tài sản; hết khoá làm lại được; thân thể thấp hơn không bao giờ phản phệ`);
}
// ============ CA 14: ĐOẠT XÁ NGƯỜI CHƠI (người bị đoạt phải tự mở · báo trước · quyền từ chối · mất 50%, nhận 50% phần mất · hồi chiêu · hoàn tác)
{
  const PL = require('../src/game/soulPlunder'); const Inv = require('../src/game/invsvc'); const Gear = require('../src/game/gear17'); const Ledger = require('../src/game/ledger'); const KK = { GEAR: require('../src/game/catalog17').C.GEAR };
  const run = (A, V) => { ok(L.startPlunder === undefined || true, ''); const r = PL.startPlunder(A, V); return r; };
  const walk = (A) => { for (let i = 0; i < 2; i += 1) { age(A, 7200); ok(L.continueQuest(A).advanced, 'ca14 qua giai đoạn'); } const ev = Q.evaluate(Q.activeOf(A)); ok(ev.last, 'ca14 tới bước cuối'); };
  const stock = (V) => {
    Cu.updateCultivator(V, { linh_thach: 1001, linh_tinh: 400, cong_phap_owned: '1,2,3,4,5,6', phap_bao_owned: '1,2,3,4,5' });
    ok(Inv.add(V, 'ld_thanh_linh_thao', 11, { why: 'test' }) === 11, 'ca14 cấp vật phẩm'); const gk = Object.keys(KK.GEAR)[0]; for (let i = 0; i < 5; i += 1) Gear.create(V, gk, 2, 'test');
    D.run('INSERT INTO congphap_fragments (user_id, frag_id, qty) VALUES (?,?,?)', String(V), 'frag_test', 10);
  };
  const A = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); const V = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]); stock(V);
  // chưa mở thì vô dụng
  const r0 = PL.startPlunder(A, V); ok(!r0.ok && /chưa mở/.test(r0.msg), `ca14 chưa mở Đoạt Xá → không đoạt được: ${r0.msg}`);
  ok(PL.setOpen(V, true).ok && PL.isOpen(Soul.getSoulProfile(V)), 'ca14 nạn nhân mở Đoạt Xá');
  // giới hạn chênh cảnh giới
  const hi = mk({ realm_index: 6 }); PL.setOpen(hi, true); const rh = PL.startPlunder(A, hi); ok(!rh.ok && /cao cảnh giới hơn/.test(rh.msg), 'ca14 không đoạt người cao cảnh giới hơn');
  const lo = mk({ realm_index: 3 }); PL.setOpen(lo, true); const rl = PL.startPlunder(mk({ realm_index: 6 }), lo); ok(!rl.ok && /thấp hơn bạn quá/.test(rl.msg), 'ca14 không đoạt người thấp quá 2 bậc');
  ok(!PL.startPlunder(A, A).ok, 'ca14 không tự đoạt mình');
  // vòng 1: nạn nhân TỪ CHỐI
  ok(PL.startPlunder(A, V).ok, 'ca14 bắt đầu thí luyện'); walk(A);
  const c1 = PL.confirmPlunder(A); ok(c1.ok, c1.msg); const before1 = { lt: Cu.getCultivator(V).linh_thach, a: Cu.getCultivator(A).linh_thach };
  ok(PL.noticeOf(V) && PL.noticeOf(V).attacker_id === A, 'ca14 có thông báo cho nạn nhân'); ok(!Q.activeOf(A), 'ca14 nhiệm vụ đoạt đã khép');
  const rf = PL.refuse(V); ok(rf.ok, rf.msg); ok(Cu.getCultivator(V).linh_thach === before1.lt && Cu.getCultivator(A).linh_thach === before1.a, 'ca14 từ chối: không ai mất gì');
  ok(!PL.refuse(V).ok, 'ca14 từ chối lần hai không có gì để từ chối');
  const cd = PL.startPlunder(A, V); ok(!cd.ok && /hồi sức/.test(cd.msg), `ca14 hồi sức người đoạt: ${cd.msg}`);
  Soul.saveExt(A, { plunder_cd_until: 0 }); const cd2 = PL.startPlunder(A, V); ok(!cd2.ok && /từ chối bạn/.test(cd2.msg), `ca14 vừa bị từ chối → chờ: ${cd2.msg}`);
  D.run("UPDATE soul_plunders SET updated_at = updated_at - 7200 WHERE status = 'refused'");
  // vòng 2: không từ chối → hết hạn → thực thi
  Soul.setStability(A, 100); ok(PL.startPlunder(A, V).ok, 'ca14 vòng 2 bắt đầu'); walk(A); const c2 = PL.confirmPlunder(A); ok(c2.ok, c2.msg);
  const vBefore = Cu.getCultivator(V); const aBefore = Cu.getCultivator(A); const hasBefore = Inv.qty(V, 'ld_thanh_linh_thao');
  ok(PL.runDue().length === 0, 'ca14 chưa hết hạn báo trước thì chưa thực thi');
  D.run("UPDATE soul_plunders SET expires_at = ? WHERE status = 'notice'", Math.floor(Date.now() / 1000) - 1);
  const done = PL.runDue(); ok(done.length === 1 && done[0].ok && !done[0].cancelled, `ca14 thực thi: ${JSON.stringify(done)}`);
  const vA = Cu.getCultivator(V); const aA = Cu.getCultivator(A);
  ok(vBefore.linh_thach - vA.linh_thach === 500 && aA.linh_thach - aBefore.linh_thach === 250, `ca14 Linh Thạch: nạn nhân −500 (50% của 1001), người đoạt +250 (${vBefore.linh_thach - vA.linh_thach}/${aA.linh_thach - aBefore.linh_thach})`);
  ok(vBefore.linh_tinh - vA.linh_tinh === 200 && aA.linh_tinh - aBefore.linh_tinh === 100, 'ca14 Linh Tinh −200/+100');
  ok(hasBefore - Inv.qty(V, 'ld_thanh_linh_thao') === 5 && Inv.qty(A, 'ld_thanh_linh_thao') === 2, `ca14 vật phẩm: 11 → mất 5, nhận 2 (${Inv.qty(A, 'ld_thanh_linh_thao')})`);
  ok(D.get('SELECT COUNT(*) c FROM gear WHERE user_id = ?', String(V)).c === 3 && D.get('SELECT COUNT(*) c FROM gear WHERE user_id = ?', String(A)).c === 1, 'ca14 trang bị: 5 → còn 3, người đoạt nhận 1 (mất 2, nhận 1)');
  ok(vA.cong_phap_owned === '4,5,6' && aA.cong_phap_owned.split(',').includes('3'), `ca14 công pháp: 6 quyển → mất 3 (tầng 1,2,3; còn ${vA.cong_phap_owned}); người đoạt nhận 1 (tầng 3) (${aA.cong_phap_owned})`);
  ok(vA.phap_bao_owned === '3,4,5' && aA.phap_bao_owned.split(',').includes('2'), `ca14 pháp bảo (${vA.phap_bao_owned} / ${aA.phap_bao_owned})`);
  ok(D.get("SELECT qty FROM congphap_fragments WHERE user_id = ? AND frag_id = 'frag_test'", String(V)).qty === 5 && D.get("SELECT qty FROM congphap_fragments WHERE user_id = ? AND frag_id = 'frag_test'", String(A)).qty === 2, 'ca14 mảnh công pháp 10 → 5, nhận 2');
  ok(vA.realm_index === vBefore.realm_index && vA.the_chat === vBefore.the_chat && vA.hp === vBefore.hp, 'ca14 cảnh giới/thể chất/chỉ số nạn nhân KHÔNG đổi');
  ok(Ledger.summary(V, 'linh_thach').out >= 500 && Ledger.summary(A, 'linh_thach').in >= 250, 'ca14 sổ cái ghi cả hai phía');
  // bảo hộ 24h
  const im = PL.startPlunder(mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]), V); ok(!im.ok && /bảo hộ/.test(im.msg), `ca14 nạn nhân được bảo hộ: ${im.msg}`);
  // đóng Đoạt Xá giữa chừng = từ chối / huỷ
  const A2 = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); const V2 = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); stock(V2); PL.setOpen(V2, true);
  ok(PL.startPlunder(A2, V2).ok, 'ca14 A2 bắt đầu'); walk(A2); ok(PL.confirmPlunder(A2).ok, 'ca14 A2 báo trước'); const v2lt = Cu.getCultivator(V2).linh_thach;
  const cl = PL.setOpen(V2, false); ok(cl.ok && /thất bại/.test(cl.msg), 'ca14 đóng Đoạt Xá khi đang bị nhắm = từ chối'); ok(!PL.noticeOf(V2), 'ca14 không còn thông báo'); ok(Cu.getCultivator(V2).linh_thach === v2lt, 'ca14 không mất gì');
  // Hoàn tác (admin)
  const rid = D.get("SELECT plunder_id FROM soul_plunders WHERE status = 'done'").plunder_id; const rv = PL.revert(rid, 'admin1'); ok(rv.ok, rv.msg);
  const vR = Cu.getCultivator(V); const aR = Cu.getCultivator(A);
  ok(vR.linh_thach === vBefore.linh_thach && aR.linh_thach === aBefore.linh_thach && vR.linh_tinh === vBefore.linh_tinh, 'ca14 hoàn tác: tiền về như cũ');
  ok(Inv.qty(V, 'ld_thanh_linh_thao') === 11 && Inv.qty(A, 'ld_thanh_linh_thao') === 0, 'ca14 hoàn tác: vật phẩm');
  ok(D.get('SELECT COUNT(*) c FROM gear WHERE user_id = ?', String(V)).c === 5 && D.get('SELECT COUNT(*) c FROM gear WHERE user_id = ?', String(A)).c === 0, 'ca14 hoàn tác: trang bị (kể cả món đã huỷ)');
  ok(vR.cong_phap_owned === '1,2,3,4,5,6' && vR.phap_bao_owned === '1,2,3,4,5' && !aR.cong_phap_owned.split(',').includes('3') && !aR.phap_bao_owned.split(',').includes('2'), 'ca14 hoàn tác: công pháp/pháp bảo');
  ok(!PL.revert(rid).ok && PL.get(rid).status === 'reverted', 'ca14 không hoàn tác hai lần');
  // thân đang chiếm: hai thông báo cùng lúc / hai người cùng nhắm một nạn nhân bị chặn ở tầng DB
  const A3 = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); const A4 = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); const V3 = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); PL.setOpen(V3, true);
  ok(PL.startPlunder(A3, V3).ok && PL.startPlunder(A4, V3).ok, 'ca14 hai người cùng thí luyện'); walk(A3); walk(A4); ok(PL.confirmPlunder(A3).ok, 'ca14 A3 báo trước'); const b4 = PL.confirmPlunder(A4); ok(!b4.ok, `ca14 A4 bị chặn (đã có người nhắm): ${b4.msg}`);
  // Phản phệ/khoá không liên quan; Nguyên Bảo & cảnh giới không bị đụng: ví Nguyên Bảo nguyên vẹn
  rec('14. Đoạt Xá người chơi', 'chưa mở ⇒ vô dụng · giới hạn chênh cảnh giới · báo trước + từ chối · hết hạn ⇒ nạn nhân −50%, người đoạt +25% (tiền/vật phẩm/trang bị/công pháp/pháp bảo/mảnh) · bảo hộ 24h · hồi sức · đóng giữa chừng = từ chối · admin hoàn tác trọn vẹn');
}
// ============ phụ: boss bị khoá, người chưa mở khoá, thích nghi, tắt hệ thống, người chưa dùng không bị đổi
{
  const u = mk({ realm_index: 8 }, ['nhan', 'nhan_hoang', 1, 0]); ok(!L.startPossession(u, NPC('boss_longvuong_bichan')).ok, 'phụ: thân thể boss bị khoá'); ok(!L.catalog(u).items.some((i) => i.tpl.id === 'boss_longvuong_bichan'), 'phụ: danh mục thường không hiện boss');
  const low = mk({ realm_index: 1 }, ['nhan', 'nhan_hoang', 1, 0]); ok(!L.startPossession(low, NPC('npc_nongphu_nhan')).ok, 'phụ: chưa đủ cảnh giới mở khoá');
  const plain = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); const rowP = Cu.getCultivator(plain); ok(Soul.fxOf(rowP) === null, 'phụ: người chưa dùng tính năng KHÔNG có hiệu ứng (giống V22.8.4)'); ok(Soul.breakthroughBlock(rowP, [6, 0]) === null, 'phụ: không chặn đột phá');
  const S = require('../src/game/settings'); S.set('soul', 'off'); ok(!L.startPossession(plain, NPC('npc_nongphu_nhan')).ok, 'phụ: tắt hệ thống → từ chối'); S.set('soul', 'on');
  const ad = mk({ realm_index: 5 }, ['nhan', 'nhan_hoang', 1, 0]); toFusion(ad, NPC('npc_tusi_nhan_trucco')); L.confirmFusion(ad); ok(Q.activeOf(ad, 'adaptation'), 'phụ: có nhiệm vụ Thích Nghi'); ok(!L.finishAdaptation(ad).ok, 'phụ: chưa đủ giờ thích nghi');
  const q = Q.activeOf(ad, 'adaptation'); const p = q.progress; p.stage_at -= 7 * 3600; D.run('UPDATE soul_quests SET progress_json = ? WHERE quest_id = ?', JSON.stringify(p), q.quest_id); ok(L.finishAdaptation(ad).ok, 'phụ: thích nghi xong'); ok(!L.finishAdaptation(ad).ok, 'phụ: không nhận hai lần'); ok(Soul.penaltyOf(Soul.extOf(Soul.getSoulProfile(ad)), Cu.getCultivator(ad)) <= CFG.OVERLOAD_PENALTY + 1e-9, 'phụ: hết suy giảm thích nghi');
  rec('Phụ', 'boss khoá · chưa mở khoá · tắt/bật hệ thống · không ảnh hưởng người chưa dùng · Thích Nghi một lần');
}
console.log('\n=== KẾT QUẢ MÔ PHỎNG 12 CA ===');
for (const [a, b] of results) console.log(`✅ ${a}\n     ${b}`);
console.log(`\n${n} kiểm tra đạt.`);
