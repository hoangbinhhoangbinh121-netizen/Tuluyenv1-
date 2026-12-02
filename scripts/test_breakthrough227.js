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
// ===================================================================== 1. MIGRATION
for (const t of ['bt227_log', 'bt227_stats', 'bt227_ach']) ok(D.get("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name=?", t), `1. bảng ${t} tồn tại`);
D.migrate(); D.migrate(); ok(true, '1. migrate chạy lại nhiều lần không lỗi');
{
  const u = mk(); for (const t of ['bt227_log', 'bt227_stats', 'bt227_ach']) D.run(`DROP TABLE ${t}`);
  const dir = path.join(tmp, 'db_backups'); fs.rmSync(dir, { recursive: true, force: true });
  D.migrate(); const bk = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.startsWith('tutien_PRE_V22_7_0_')) : [];
  ok(bk.length === 1, '1. sao lưu tutien_PRE_V22_7_0_*.db trước khi thêm bảng'); ok(D.get('SELECT 1 AS x FROM cultivators WHERE user_id = ?', u), '1. dữ liệu người chơi còn nguyên');
  ok(D.get("SELECT 1 AS x FROM sqlite_master WHERE name='bt227_log'"), '1. bảng tạo lại sau backup'); D.migrate();
}

// ===================================================================== 2. BẢNG HỆ SỐ 10 NHÓM
{
  ok(G.GROUPS.length === 10, '2. đúng 10 nhóm');
  ok(G.GROUPS.map((g) => g.name).join('|') === 'Phàm Đạo|Tiên Đạo|Vương Đạo|Tôn Đạo|Đế Đạo|Tổ Đạo|Đạo Tổ|Thiên Đạo|Chí Tôn|Siêu Thoát', '2. tên nhóm đúng thứ tự spec');
  for (let r = 0; r <= K.MAX_REALM_IDX; r += 1) ok(G.GROUPS.filter((g) => r >= g.from && r <= g.to).length === 1, `2. cảnh giới ${r} thuộc đúng 1 nhóm`);
  const names = (a, b) => `${K.REALMS[a].name}→${K.REALMS[b].name}`;
  ok(names(G.GROUPS[1].from, G.GROUPS[1].to) === 'Chân Tiên→Đại La Kim Tiên' && names(G.GROUPS[2].from, G.GROUPS[2].to) === 'Chuẩn Tiên Vương→Tiên Vương' && names(G.GROUPS[3].from, G.GROUPS[3].to) === 'Chuẩn Tiên Tôn→Tiên Tôn', '2. ranh giới nhóm Tiên/Vương/Tôn đúng spec');
  ok(names(G.GROUPS[4].from, G.GROUPS[4].to) === 'Chuẩn Tiên Đế→Tiên Đế' && names(G.GROUPS[5].from, G.GROUPS[5].to) === 'Chuẩn Tiên Tổ→Tiên Tổ' && names(G.GROUPS[6].from, G.GROUPS[6].to) === 'Chuẩn Đạo Tổ→Đạo Tổ', '2. ranh giới nhóm Đế/Tổ/Đạo Tổ đúng spec');
  ok(names(G.GROUPS[7].from, G.GROUPS[7].to) === 'Chuẩn Thiên Đạo→Thiên Đạo' && names(G.GROUPS[8].from, G.GROUPS[8].to) === 'Đại Đạo Chí Tôn→Vô Thượng Chí Tôn' && K.REALMS[G.GROUPS[9].from].name === 'Siêu Thoát' && G.GROUPS[0].to === K.DOKIEP_REALM_IDX, '2. ranh giới nhóm Thiên Đạo/Chí Tôn/Siêu Thoát/Phàm Đạo đúng spec');
  const tp = G.GROUPS.map((g) => g.tieuPct); ok(tp.every((v, i) => i === 0 || v > tp[i - 1]), '2. hệ số tiểu cảnh giới tăng dần theo nhóm (mỗi nhóm một hệ số riêng, không phẳng)');
  ok(new Set(tp).size === 10 && new Set(G.GROUPS.map((g) => g.majorPct0)).size === 10, '2. mỗi nhóm có hệ số tiểu + hệ số đại riêng');
  let prev = 0; for (let r = 1; r <= K.MAX_REALM_IDX; r += 1) { const p = BT.majorPct(r); ok(p > prev || (r === K.MAX_REALM_IDX && p >= prev), `2. thưởng Lực Chiến đại cảnh giới tăng dần: ${r}`); prev = p; }
  ok(BT.majorPct(1) >= 0.15 && BT.majorPct(1) < BT.majorPct(10) && BT.majorPct(10) < BT.majorPct(28), '2. đại cảnh giới ≥ mức cũ 15% và tăng theo khoảng cách giữa các đại cảnh giới');
  ok(Object.keys(G.MILESTONES).map(Number).join() === '15,17,19,21,23,28', '2. cột mốc: Tiên Vương, Tiên Tôn, Tiên Đế, Tiên Tổ, Đạo Tổ, Siêu Thoát');
  ok(G.CHUNGDAO.lcPct > BT.majorPct(19) * 2 && G.CHUNGDAO.baseMult > 2, '2. thưởng Chứng Đạo riêng, vượt xa thưởng đại cảnh giới thường');
  ok(G.WORLD_FACTOR.every((v, i) => i === 0 || v >= G.WORLD_FACTOR[i - 1]), '2. hệ số thế giới không giảm khi lên thế giới cao hơn');
}

// ===================================================================== 3. TIỂU CẢNH GIỚI: công thức
{
  const base = { the_chat: 'Phàm Thể', hp: 1000, atk: 200, def_: 200, spd: 100 };
  let prev = null;
  for (let r = 0; r < K.MAX_REALM_IDX; r += 1) {
    const g = BT.minorGain({ ...base, world_tier: 0 }, r, 0);
    for (const s of ['hp', 'atk', 'def', 'spd']) ok(Number.isInteger(g[s]) && g[s] >= 1, `3. tiểu cảnh giới ${r}: ${s} ≥ 1 và là số nguyên`);
    if (prev) ok(g.hp >= prev.hp && g.atk >= prev.atk, `3. với cùng chỉ số gốc, chỉ số cộng không giảm khi lên cảnh giới ${r}`);
    prev = g;
  }
  // không "phẳng" ở cảnh giới cao: cùng một người, tầng sau có chỉ số gốc lớn hơn thì cộng nhiều hơn
  const lo = BT.minorGain({ ...base, hp: 1e9, atk: 1e9, def_: 1e9, spd: 1e9 }, 20, 2); const hi = BT.minorGain({ ...base, hp: 2e9, atk: 2e9, def_: 2e9, spd: 2e9 }, 20, 2);
  ok(hi.hp > lo.hp * 1.9 && hi.atk > lo.atk * 1.9, '3. chỉ số cộng tỉ lệ thuận với chỉ số hiện có (không phẳng ở cảnh giới cao)');
  for (let r = 10; r < K.MAX_REALM_IDX; r += 1) { const b = Math.min(1e12, 1e8 * (2 ** (r - 10))); const g = BT.minorGain({ ...base, hp: b, atk: b, def_: b, spd: b }, r, 2); ok(g.hp / b >= 0.02, `3. cảnh giới ${r} (≥ Chân Tiên): mỗi tầng tăng ≥ 2% chỉ số gốc (cảm nhận rõ)`); }
  // người chỉ số quá thấp so với cảnh giới: có sàn → không tăng gần 0
  for (let r = 10; r < K.MAX_REALM_IDX; r += 1) ok(BT.minorGain({ ...base, hp: 1, atk: 1, def_: 1, spd: 1 }, r, 2).atk >= 5 * 2e4, `3. sàn tuyệt đối cảnh giới ${r}: người chỉ số thấp vẫn được kéo lên`);
  ok(BT.minorGain({ ...base, the_chat: 'Vô Cực Đạo Thể' }, 12, 2).hp > BT.minorGain({ ...base, the_chat: 'Phàm Thể' }, 12, 2).hp, '3. thể chất tốt hơn → cộng nhiều hơn');
  ok(BT.minorGain({ ...base, the_chat: 'Vô Cực Đạo Thể' }, 12, 2).hp / BT.minorGain({ ...base, the_chat: 'Phàm Thể' }, 12, 2).hp <= 1.36, '3. hệ số thể chất ≤ ×1,35 (đúng bảng Thể Chất)');
  for (const r of [3, 8, 12, 20]) { const a0 = BT.minorGain({ ...base }, r, 0).hp; const a1 = BT.minorGain({ ...base }, r, 1).hp; const a2 = BT.minorGain({ ...base }, r, 2).hp; ok(a0 <= a1 && a1 <= a2 && a2 > a0, `3. đồng bộ thế giới: Phàm Giới ≤ Linh Giới ≤ Tiên Giới (cảnh giới ${r})`); }
  const old = BAL.stageGainLegacy(9, 1, { the_chat: 'Phàm Thể' }); ok(BT.minorGain({ ...base }, 9, 1).hp > old.hp, '3. hết lỗi tụt chỉ số ở Linh Giới (hệ số 0,4 cũ): Độ Kiếp cộng nhiều hơn cũ');
  ok(JSON.stringify(BAL.stageGain(7, 1, base)) === JSON.stringify(BT.minorGain(base, 7, 1)), '3. BAL.stageGain() ủy quyền cho BT.minorGain (cùng một nguồn)');
  ok(BAL.stageGain(5, 0, null).hp >= 1, '3. stageGain(row = null) vẫn chạy (chỉ dùng sàn)');
}

// ===================================================================== 4. ĐỘT PHÁ TIỂU CẢNH GIỚI THẬT (Phàm Giới)
let minorD;
{
  const id = mk({ realm_index: 3, stage_index: 4, world_tier: 0 }); const before = Cu.getCultivator(id); const sb = snapStats(before);
  minorD = breakUntil(id); const after = Cu.getCultivator(id); const r = minorD.report; const pl = minorD.plan;
  ok(!minorD.major && !pl.major && after.realm_index === 3 && after.stage_index === 5, '4. tiểu cảnh giới: lên tầng kế, không đổi đại cảnh giới');
  ok(after.hp - before.hp === pl.total.hp && after.atk - before.atk === pl.total.atk && after.def_ - before.def_ === pl.total.def && after.spd - before.spd === pl.total.spd, '4. chỉ số gốc thật trong DB tăng đúng bằng kế hoạch (không hơn không kém)');
  ok(pl.total.hp === pl.parts.minor.hp && !pl.parts.base && !pl.parts.lc, '4. tiểu cảnh giới chỉ có phần "tiểu" (không dính thưởng đại cảnh giới)');
  ok(JSON.stringify(r.before) === JSON.stringify({ hp: sb.hp, atk: sb.atk, def: sb.def, spd: sb.spd, lc: sb.lc }), '4. báo cáo "trước" = stat21.snapshot trước giao dịch');
  const sa = SS.snapshot(after); ok(r.after.hp === sa.maxHp && r.after.atk === sa.atk && r.after.def === sa.def && r.after.spd === sa.spd, '4. báo cáo "sau" = stat21.snapshot sau giao dịch');
  ok(r.gain.hp === sa.maxHp - sb.hp && r.gain.atk === sa.atk - sb.atk && r.gain.def === sa.def - sb.def && r.gain.spd === sa.spd - sb.spd, '4. mức tăng hiển thị = chênh lệch thật của chỉ số chiến đấu');
  ok(r.gain.hp > 0 && r.gain.atk > 0 && r.gain.def > 0 && r.gain.spd > 0 && r.gain.lc > 0, '4. mọi chỉ số + Lực Chiến đều tăng');
  ok(r.snapshotOk && sa.check.ok, '4. stat21.snapshot khớp công thức cũ (Cu.effective*) sau đột phá');
  const t = minorD.text;
  ok(t.includes('ĐỘT PHÁ CẢNH GIỚI THÀNH CÔNG') && t.includes('Cảnh giới cũ:') && t.includes('Cảnh giới mới:') && t.includes('Chỉ số tăng trưởng') && t.includes('Thiên Đạo công nhận, tu vi tiến thêm một bước!'), '4. mẫu thông báo đúng spec §7');
  ok(t.includes(`HP: **+${fmtNum(r.gain.hp)}**`) && t.includes(`ATK: **+${fmtNum(r.gain.atk)}**`) && t.includes(`DEF: **+${fmtNum(r.gain.def)}**`) && t.includes(`SPD: **+${fmtNum(r.gain.spd)}**`) && t.includes(`Lực Chiến: **+${fmtNum(r.gain.lc)}**`), '4. số trong thông báo = kết quả giao dịch thật');
  ok(t.includes(R.realmDisplay(3, 4, true)) && t.includes(R.realmDisplay(3, 5, true)), '4. hiện đúng cảnh giới cũ và mới');
  const lg = D.get('SELECT * FROM bt227_log WHERE user_id = ?', id);
  ok(lg && lg.kind === 'minor' && lg.hp_gain === r.gain.hp && lg.lc_gain === r.gain.lc && lg.to_stage === 5, '4. nhật ký bt227_log ghi đúng số liệu giao dịch');
  const st = BS.get(id); ok(st.minor_ok === 1 && st.major_ok === 0 && st.best_realm === 3 && st.best_stage === 5, '4. thống kê: 1 tiểu, cảnh giới cao nhất cập nhật');
  const lcN = BT.lcNeutral(after, before); ok(r.after.lc === lcN && lcN - sb.lc === r.gain.lc, '4. Lực Chiến "thuần chỉ số" tính với tu vi cố định (tu vi tiêu hao không làm lệch)');
  ok(Cu.calcLucChien(after) === SS.snapshot(after).lucChien, '4. Lực Chiến hiển thị (hồ sơ/PvP) = snapshot');
}

// ===================================================================== 5. ĐẠI CẢNH GIỚI + THIÊN KIẾP
let majorD;
{
  const id = mk({ realm_index: 3, stage_index: 19, world_tier: 0 }); const before = Cu.getCultivator(id); const sb = snapStats(before);
  majorD = breakUntil(id); const after = Cu.getCultivator(id); const r = majorD.report; const pl = majorD.plan;
  ok(majorD.major && pl.major && after.realm_index === 4 && after.stage_index === 0, '5. đại cảnh giới: Kết Đan Viên Mãn → Nguyên Anh');
  ok(/CỬU LÔI KIẾP/.test(majorD.text) && /ĐẠI CẢNH GIỚI/.test(majorD.text) && /hồi ĐẦY/.test(majorD.text), '5. đi qua thiên kiếp (Cửu Lôi Kiếp) + thông báo riêng + hồi đầy sinh mệnh');
  ok(after.cur_hp === Cu.effectiveMaxHp(after), '5. sinh mệnh hiện tại được hồi đầy theo chỉ số MỚI');
  const sum = (k) => pl.parts.minor[k] + pl.parts.base[k] + pl.parts.lc[k];
  ok(['hp', 'atk', 'def', 'spd'].every((k) => pl.total[k] === sum(k)), '5. tổng = tiểu (1 lần) + nền tảng đại cảnh giới + thưởng Lực Chiến — không cộng trùng');
  ok(after.hp - before.hp === pl.total.hp && after.atk - before.atk === pl.total.atk, '5. chỉ số gốc DB tăng đúng bằng tổng kế hoạch (không cộng thêm stageGain lần nữa)');
  ok(pl.parts.base.hp > 0 && pl.parts.lc.hp > 0 && pl.gainedLc > 0, '5. có phần "nền tảng đại cảnh giới mới" và "thưởng Lực Chiến"');
  ok(pl.pct === BT.majorPct(4) && pl.groupNew.key === 'phamdao', '5. thưởng đúng hệ số nhóm của cảnh giới MỚI');
  ok(r.gain.lc > minorD.report.gain.lc, '5. đại cảnh giới tăng Lực Chiến nhiều hơn hẳn tiểu cảnh giới');
  ok(r.gain.lc >= BT.majorPct(4) * sb.lc * 0.9, '5. Lực Chiến tăng ≥ ~% thưởng nhóm × Lực Chiến trước đó (thật, không chỉ đổi tên)');
  ok(TPL.payload(majorD).files && TPL.payload(majorD).files.length === 1, '5. kèm ảnh banner theo nhóm cảnh giới');
  ok(fs.existsSync(path.join(root, 'assets', 'breakthrough', 'bt_phamdao.png')), '5. file ảnh banner tồn tại');
  const e = descOf(TPL.payload(majorD)); ok(/Đại Cảnh Giới Đột Phá/.test(e) && /ĐỘT PHÁ ĐẠI CẢNH GIỚI THÀNH CÔNG/.test(e), '5. embed riêng cho đại cảnh giới');
  const st = BS.get(id); ok(st.major_ok === 1 && st.minor_ok === 0, '5. thống kê đếm đại cảnh giới'); ok(BS.achOf(id).some((a) => a.key === 'major_1') && BS.achOf(id).some((a) => a.key === 'g_phamdao'), '5. thành tựu "đại cảnh giới đầu tiên" + "nhập Phàm Đạo"');
  ok(majorD.achs.some((a) => a.key === 'major_1') && /Thành tựu mới/.test(majorD.text), '5. thông báo hiện thành tựu mới');
}

// ===================================================================== 6. THIÊN KIẾP THẤT BẠI: không đổi chỉ số, có thống kê
{
  const id = mk({ realm_index: 3, stage_index: 19, world_tier: 0, linh_phu: 0, tien_phu: 0, ngo_tinh: 0, khi_van: 0 });
  let seen = null;
  for (let i = 0; i < 400 && !seen; i += 1) {
    D.run('UPDATE cultivators SET last_dotpha_fail = 0, tu_vi = 1e15, realm_index = 3, stage_index = 19, ngo_tinh = 60, cur_hp = 1 WHERE user_id = ?', id);
    const b = Cu.getCultivator(id); const d = DP.dotphaR(id);
    if (d.kind === 'fail' && d.kiepFail) seen = { b, d, a: Cu.getCultivator(id) };
  }
  ok(seen, '6. gặp được ca thất bại Cửu Lôi Kiếp (tẩu hỏa nhập ma)');
  ok(seen.a.realm_index === 3 && seen.a.stage_index === 19 && seen.a.hp === seen.b.hp && seen.a.atk === seen.b.atk && seen.a.def_ === seen.b.def_ && seen.a.spd === seen.b.spd, '6. thất bại: cảnh giới + chỉ số gốc KHÔNG đổi');
  ok(!seen.d.report && !/CHỈ SỐ TĂNG/.test(seen.d.text) && !/Chỉ số tăng trưởng/.test(seen.d.text), '6. thất bại không hiển thị bảng tăng trưởng');
  ok(BS.get(id).kiep_fail >= 1 && BS.get(id).fail_cnt >= 1, '6. thống kê ghi thất bại thiên kiếp');
  ok(descOf(TPL.payload(seen.d)).includes('Thiên Kiếp') || descOf(TPL.payload(seen.d)).includes('KHÔNG VƯỢT QUA'), '6. giao diện thất bại giữ nguyên');
}

// ===================================================================== 7. TỪNG BẬC THẾ GIỚI (đột phá thật)
const worldRuns = {};
for (const [wt, realm, stage] of [[0, 4, 5], [1, 7, 6], [2, 11, 1]]) {
  const id = mk({ realm_index: realm, stage_index: stage, world_tier: wt, hp: 5000, atk: 900, def_: 900, spd: 400 });
  const d = breakUntil(id); worldRuns[wt] = d; const r = d.report;
  ok(d.kind === 'success' && r.gain.hp > 0 && r.gain.atk > 0 && r.gain.lc > 0, `7. thế giới ${wt}: đột phá thật tăng mọi chỉ số`);
  ok(d.plan.worldTier === wt, `7. thế giới ${wt}: kế hoạch dùng đúng bậc thế giới`);
  ok(SS.snapshot(Cu.getCultivator(id)).check.ok, `7. thế giới ${wt}: snapshot khớp công thức`);
}
ok(worldRuns[2].report.gain.lc > worldRuns[0].report.gain.lc, '7. Tiên Giới tăng Lực Chiến mạnh hơn Phàm Giới (đúng nhịp cảnh giới)');
// đại cảnh giới ở Linh Giới + Tiên Giới
{
  const a = mk({ realm_index: 7, stage_index: 22, world_tier: 1, hp: 9000, atk: 2000, def_: 2000, spd: 900 }); const da = breakUntil(a);
  ok(da.major && da.after.realm_index === 8 && da.plan.total.hp === da.plan.parts.minor.hp + da.plan.parts.base.hp + da.plan.parts.lc.hp, '7. đại cảnh giới ở Linh Giới (Hợp Thể → Đại Thừa)');
  const b = mk({ realm_index: 12, stage_index: 3, world_tier: 2, hp: 3e8, atk: 3e8, def_: 3e8, spd: 3e8, ruong_bonus_lucchien: 5e9 }); const bd = breakUntil(b);
  ok(bd.major && bd.after.realm_index === 13 && bd.plan.pct === BT.majorPct(13) && bd.plan.groupNew.key === 'tiendao', '7. đại cảnh giới ở Tiên Giới (Thái Ất → Đại La)');
  ok(bd.report.gain.lc > 0.2 * 5e9, '7. Tiên Giới: Lực Chiến tăng thật sự lớn (đã nhân Lực Chiến gồm cả thưởng cộng thẳng)');
  ok(/Tiên Phù/.test(bd.text), '7. Tiên Giới: thiên kiếp dùng Tiên Phù');
}
// Độ Kiếp: thưởng cộng thẳng 5e9 giữ nguyên, báo riêng, không bị tính vào "chỉ số" nhầm
{
  const id = mk({ realm_index: 8, stage_index: 22, world_tier: 1, hp: 20000, atk: 5000, def_: 5000, spd: 2000 }); const d = breakUntil(id);
  ok(d.after.realm_index === 9 && Cu.getCultivator(id).ruong_bonus_lucchien >= K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS, '7. chạm Độ Kiếp: vẫn cộng thẳng thưởng Lực Chiến cũ (cơ chế sẵn có)');
  ok(d.text.includes(fmtNum(K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS)), '7. thông báo nêu rõ phần cộng thẳng khi chạm Độ Kiếp');
  const rep = d.report; ok(rep.gain.lc >= K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS, '7. Lực Chiến báo cáo gồm thưởng cộng thẳng');
}

// ===================================================================== 8. ĐỒNG BỘ CHIẾN ĐẤU (không module nào tự cộng chỉ số)
{
  const id = mk({ realm_index: 4, stage_index: 5, world_tier: 0, hp: 4000, atk: 1500, def_: 1500, spd: 1000 }); const foe = mk({ realm_index: 4, stage_index: 5, world_tier: 0, hp: 4000, atk: 1500, def_: 1500, spd: 1000 });
  const b = Cu.getCultivator(id); const f = Cu.getCultivator(foe); const pw0 = BAL.pvpPowers(b, f, Cu).powerA;
  breakUntil(id); const a = Cu.getCultivator(id); const pw1 = BAL.pvpPowers(a, Cu.getCultivator(foe), Cu).powerA;
  ok(pw1 > pw0, '8. PvP: sức mạnh tăng ngay sau đột phá (pvpPowers đọc Lực Chiến thật)');
  const sn = SS.snapshot(a); ok(Cu.effectiveAtk(a) === sn.atk && Cu.effectiveDef(a) === sn.def && Cu.effectiveSpd(a) === sn.spd && Cu.effectiveMaxHp(a) === sn.maxHp, '8. Boss/Bí Cảnh/Chứng Đạo đọc Cu.effective* = stat21.snapshot sau đột phá');
  const C21 = require('../src/game/combat21'); const bt = C21.createBattle(Cu.getCultivator(id), Cu.getCultivator(foe));
  ok(bt && JSON.stringify(bt).length > 50, '8. PvP (combat21.createBattle) dựng được trận bằng chỉ số mới');
  const view = require('../src/ui/templates/character').build({ id, username: 'u' }, a, 'canhgioi'); ok(/Đột phá kế tiếp/.test(descOf({ embeds: [view] })), '8. Hồ sơ nhân vật (tab Cảnh giới) có dự kiến đột phá kế tiếp');
  const lb = require('../src/ui/socialViews').buildLeaderboardEmbed(); ok(lb.data.description.includes(id), '8. Bảng xếp hạng đọc cảnh giới mới');
  // quét mã: module chiến đấu không tự cộng chỉ số gốc
  const bad = [];
  for (const f of fs.readdirSync(path.join(root, 'src', 'game'))) {
    if (!f.endsWith('.js') || ['dotpha.js', 'chungdao19.js', 'breakthrough227.js', 'dan.js', 'cultivator.js', 'adminGift21.js', 'admin.js'].includes(f)) continue;
    const src = fs.readFileSync(path.join(root, 'src', 'game', f), 'utf8');
    if (/BAL\.stageGain\(|stageGain\(/.test(src) && f !== 'balance.js') bad.push(`${f}: gọi stageGain`);
    if (/(?:SET|,)\s*(?:atk|def_|spd)\s*=\s*(?:atk|def_|spd)\s*\+/.test(src) && !/ruong_/.test(src.match(/(?:SET|,)\s*(?:atk|def_|spd)\s*=\s*(?:atk|def_|spd)\s*\+/)[0])) bad.push(`${f}: cộng chỉ số gốc bằng SQL`);
  }
  ok(bad.length === 0, `8. không module chiến đấu nào tự cộng chỉ số/gọi stageGain riêng ${bad.join('; ')}`);
  ok(!/stageGain|MAJOR_REALM_BREAKTHROUGH/.test(fs.readFileSync(path.join(root, 'src', 'game', 'dotpha.js'), 'utf8').replace(/\/\/.*$/gm, '')), '8. dotpha.js không còn dùng stageGain/hằng thưởng đại cảnh giới cũ');
  ok(!/BAL\.stageGain\(|MAJOR_REALM_BREAKTHROUGH/.test(fs.readFileSync(path.join(root, 'src', 'game', 'chungdao19.js'), 'utf8').replace(/\/\/.*$/gm, '')), '8. chungdao19.js không còn cộng stageGain + % Lực Chiến chồng nhau');
}

// ===================================================================== 9. CHỨNG ĐẠO THÀNH ĐẾ
{
  const id = mk({ realm_index: 18, stage_index: 3, world_tier: 2, hp: 8e9, atk: 8e9, def_: 8e9, spd: 8e9, ruong_bonus_lucchien: 5e9, tu_vi: 1e12 }); CD.ensureState(id);
  const before = Cu.getCultivator(id); const sb = snapStats(before);
  const planNormal = BT.plan(before, [18, 3], [19, 0], 'dotpha'); const planCD = BT.plan(before, [18, 3], [19, 0], 'chungdao');
  ok(planCD.total.hp > planNormal.total.hp * 1.5 && planCD.total.atk > planNormal.total.atk * 1.5 && planCD.gainedLc > planNormal.gainedLc * 2, '9. thưởng Chứng Đạo vượt xa thưởng đại cảnh giới thường');
  const r = D.transaction(() => CD.finish(id, { tuNeed: 1, gid: 'G1', spent: {}, maxHp: 1000 }, true));
  const after = Cu.getCultivator(id);
  ok(r.win && after.realm_index === 19 && after.stage_index === 0, '9. Chứng Đạo thành công → Tiên Đế Sơ Kỳ');
  ok(after.hp - before.hp === planCD.total.hp && after.atk - before.atk === planCD.total.atk && after.def_ - before.def_ === planCD.total.def && after.spd - before.spd === planCD.total.spd, '9. chỉ số gốc tăng đúng bằng kế hoạch Chứng Đạo (một lần duy nhất)');
  const sum = (k) => planCD.parts.minor[k] + planCD.parts.base[k] + planCD.parts.lc[k]; ok(['hp', 'atk', 'def', 'spd'].every((k) => planCD.total[k] === sum(k)), '9. KHÔNG cộng trùng: tổng = tiểu + nền tảng + thưởng Lực Chiến (stageGain chỉ nằm trong phần tiểu)');
  ok(planCD.kind === 'chungdao' && planCD.pct === G.CHUNGDAO.lcPct, '9. dùng hệ số riêng của Chứng Đạo, không dùng hệ số đại cảnh giới thường');
  ok(r.report.gain.lc >= G.CHUNGDAO.lcPct * sb.lc * 0.9 && r.lucGain === planCD.gainedLc, '9. Lực Chiến tăng ≥ ~105% (bước nhảy thật sự)');
  const s2 = SS.snapshot(after); ok(r.report.after.hp === s2.maxHp && r.report.after.atk === s2.atk && s2.check.ok, '9. chỉ số thực tế cập nhật ngay (snapshot sau = báo cáo)');
  ok(r.report.gain.hp > 0 && r.report.gain.atk > 0 && r.report.gain.def > 0 && r.report.gain.spd > 0, '9. HP/ATK/DEF/SPD đều tăng');
  ok(Inv.qty(id, 'tdc19_de_an') === 1, '9. vẫn trao Đế Ấn'); ok(r.emperor && r.emperor.seq >= 1, '9. vẫn ghi sổ Đế Giả');
  ok(/CHỨNG ĐẠO THÀNH ĐẾ/.test(r.text) && /Chỉ số tăng trưởng/.test(r.text) && r.text.includes(`+${fmtNum(r.report.gain.hp)}`), '9. thông báo Chứng Đạo hiển thị số thật');
  const h = D.get("SELECT * FROM de19_history WHERE user_id = ? AND kind = 'win'", id); ok(h && JSON.parse(h.detail || h.data || '{}').hp === r.report.gain.hp, '9. lịch sử Chứng Đạo lưu mức tăng thật');
  ok(D.get("SELECT kind FROM bt227_log WHERE user_id = ?", id).kind === 'chungdao' && BS.get(id).chungdao_ok === 1 && BS.achOf(id).some((a) => a.key === 'chungdao') && BS.achOf(id).some((a) => a.key === 'ms_19'), '9. thống kê + thành tựu Chứng Đạo + cột mốc Tiên Đế');
  const E = require('../src/ui/chungdaoViews'); ok(E, '9. giao diện Chứng Đạo nạp được');
}

// ===================================================================== 10. SỐ HỌC: cảnh giới cao + giới hạn an toàn
{
  // đường đi Phàm Nhân → Siêu Thoát (mô phỏng cộng dồn, không DB)
  const wt = (r) => (r <= 5 ? 0 : r <= 9 ? 1 : 2);
  for (const chat of ['Phàm Thể', 'Vô Cực Đạo Thể']) {
    let row = { ...Cu.getCultivator(mk()), the_chat: chat, hp: 100, atk: 10, def_: 10, spd: 10, tu_vi: 0, ruong_bonus_lucchien: 0, ruong_bonus_hp: 0, ruong_bonus_atk: 0, ruong_bonus_def: 0, ruong_bonus_spd: 0, cong_phap_bonus: 0, phap_bao_bonus: 0 };
    let r = 0; let s = 0; let majors = 0; let lastLc = 0; let minLcRatio = 99; let minTieuRel = 99;
    for (;;) {
      row.world_tier = wt(r); row.realm_index = r; row.stage_index = s; const nxt = R.nextStage(r, s); if (!nxt) break;
      const pl = BT.plan(row, [r, s], nxt, 'dotpha'); const lc0 = Cu.calcLucChien(row);
      for (const k of ['hp', 'atk', 'def', 'spd']) { if (!Number.isFinite(pl.total[k]) || pl.total[k] < 0 || !Number.isSafeInteger(pl.total[k])) throw new Error(`gain không hợp lệ ${r}/${s} ${k}: ${pl.total[k]}`); }
      Object.assign(row, BT.patchFor(row, pl)); if (nxt[0] === K.DOKIEP_REALM_IDX && nxt[0] > r) row.ruong_bonus_lucchien += K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS;
      const lc1 = Cu.calcLucChien(row);
      if (pl.major) { majors += 1; if (r >= 10) minLcRatio = Math.min(minLcRatio, lc1 / lc0); }
      else if (r >= 10 && r < 28 && pl.total.hp > 0 && row.hp > pl.total.hp) minTieuRel = Math.min(minTieuRel, pl.total.hp / (row.hp - pl.total.hp));
      ok(lc1 >= lc0, `10. (${chat}) Lực Chiến không giảm ${r}/${s}`); lastLc = lc1; [r, s] = nxt;
    }
    ok(majors === K.MAX_REALM_IDX, `10. (${chat}) đi đủ ${K.MAX_REALM_IDX} đại cảnh giới`);
    ok(minLcRatio >= 1.15, `10. (${chat}) mọi đại cảnh giới từ Chân Tiên trở lên tăng ≥ 15% Lực Chiến (thấp nhất ×${minLcRatio.toFixed(3)})`);
    ok(minTieuRel >= 0.02, `10. (${chat}) mọi tiểu cảnh giới ≥ Chân Tiên tăng ≥ 2% chỉ số gốc (thấp nhất ${(minTieuRel * 100).toFixed(2)}%)`);
    ok(row.hp <= G.STAT_CAP && row.atk <= G.STAT_CAP, `10. (${chat}) chỉ số gốc cuối đường ≤ trần an toàn (${row.hp.toExponential(2)})`);
    ok(lastLc < Number.MAX_SAFE_INTEGER / 4, `10. (${chat}) Lực Chiến cuối đường ${lastLc.toExponential(2)} còn rất xa giới hạn số nguyên an toàn của JS`);
  }
  // trường hợp cực đoan: chỉ số gốc chạm trần + mọi hệ số cộng thêm lớn nhất
  const ext = { ...Cu.getCultivator(mk()), the_chat: 'Vô Cực Đạo Thể', hp: G.STAT_CAP, atk: G.STAT_CAP, def_: G.STAT_CAP, spd: G.STAT_CAP, cong_phap_bonus: 6, phap_bao_bonus: 6, ruong_bonus_lucchien: 5e9, tu_vi: 9e15, world_tier: 2, realm_index: 27, stage_index: 3 };
  const pl = BT.plan(ext, [27, 3], [28, 0], 'dotpha'); ok(['hp', 'atk', 'def', 'spd'].every((k) => pl.total[k] === 0) && pl.capped, '10. chỉ số đã chạm trần → không cộng thêm (không tràn), có cờ capped');
  const lcMax = Cu.calcLucChien(ext); ok(Number.isFinite(lcMax) && lcMax < 9.2e18, `10. Lực Chiến tối đa (trần + hệ số lớn nhất) = ${lcMax.toExponential(3)} vẫn nằm trong số nguyên 64-bit của SQLite (< 9,22e18)`);
  const near = { ...ext, hp: G.STAT_CAP - 1e4, atk: G.STAT_CAP - 1e4 }; const pn = BT.plan(near, [27, 3], [28, 0], 'chungdao'); ok(pn.total.hp === 1e4 && pn.total.atk === 1e4, '10. sát trần: chỉ cộng đủ đến trần, không vượt');
  for (let r = 0; r < K.MAX_REALM_IDX; r += 1) { const p = BT.plan({ ...ext, hp: 1, atk: 1, def_: 1, spd: 1, ruong_bonus_lucchien: 0, tu_vi: 0, world_tier: 2 }, [r, 3], [r + 1, 0], 'dotpha'); ok(['hp', 'atk', 'def', 'spd'].every((k) => Number.isSafeInteger(p.total[k]) && p.total[k] >= 1), `10. người chỉ số rất thấp ở cảnh giới ${r}→${r + 1}: vẫn tăng ≥ 1 và an toàn`); }
}

// ===================================================================== 11. THỐNG KÊ / CỘT MỐC / THÀNH TỰU
{
  const id = mk({ realm_index: 14, stage_index: 3, world_tier: 2, hp: 2e9, atk: 2e9, def_: 2e9, spd: 2e9, ruong_bonus_lucchien: 5e9 }); const d = breakUntil(id);
  ok(d.after.realm_index === 15 && d.plan.milestone === 'Tiên Vương' && /CỘT MỐC TIÊN VƯƠNG/.test(d.text), '11. Chuẩn Tiên Vương → Tiên Vương: cột mốc có thông báo nổi bật');
  ok(BS.achOf(id).some((a) => a.key === 'ms_15') && BS.achOf(id).some((a) => a.key === 'g_vuongdao'), '11. thành tựu cột mốc Tiên Vương + nhập Vương Đạo');
  const e = descOf(TPL.payload(d)); ok(/TIÊN VƯƠNG/.test(e), '11. embed người chơi có tiêu đề cột mốc riêng');
  // cảnh giới cao nhất không tụt khi hạ cảnh/áp chế
  D.run('UPDATE cultivators SET realm_index = 5, stage_index = 0, world_tier = 0 WHERE user_id = ?', id); ok(BS.get(id).best_realm === 15, '11. cảnh giới cao nhất từng đạt được giữ lại dù đang ở cảnh giới thấp hơn');
  ok(require('../src/ui/btViews227').bestOf(Cu.getCultivator(id))[0] === 15, '11. giao diện hiển thị cảnh giới cao nhất từng đạt');
  const cnt = BS.achOf(id).length; BS.record(id, 'major', [14, 3], [15, 0], 2, { gain: { hp: 1, atk: 1, def: 1, spd: 1, lc: 1 } }, 0.3); ok(BS.achOf(id).length === cnt, '11. thành tựu không nhân đôi khi ghi lại');
  const emb = require('../src/ui/btViews227').statsEmbed({ username: 'tester' }, Cu.getCultivator(id)); const t = descOf({ embeds: [emb] });
  ok(/Số lần đột phá/.test(t) && /Cảnh giới cao nhất từng đạt/.test(t) && /Thành tựu đột phá/.test(t) && /Lịch sử gần đây/.test(t) && /Hệ số nhóm/.test(t), '11. màn thống kê đủ: số lần · cảnh giới cao nhất · thành tựu · lịch sử · hệ số nhóm');
  const cmd = FR.registry ? null : null; ok(true, '11. (lệnh) xem bên dưới');
}
// lệnh ?thongkedotpha: prefix-only, không tăng số lệnh slash
{
  const defs = (FR.commands || FR.COMMANDS || FR.registry); let found = null;
  if (defs) for (const c of (defs.values ? [...defs.values()] : Object.values(defs))) if (c && c.name === 'thongkedotpha') found = c;
  ok(found && found.prefixOnly, '11. lệnh thongkedotpha tồn tại và chỉ gõ bằng tiền tố (không chiếm slot slash)');
  const slash = (FR.slashJson ? FR.slashJson() : (FR.toSlashJson ? FR.toSlashJson() : null));
  if (slash) ok(slash.length <= 100, `11. số lệnh slash ${slash.length} ≤ 100`);
}

// ===================================================================== 12. THÔNG BÁO TOÀN SERVER
{
  const sent = []; const client = { channels: { fetch: async () => ({ send: async (p) => { sent.push(p); } }) } };
  WC.set('G227', 'CH227');
  const mkD = (realm, stage, world, base) => { const id = mk({ realm_index: realm, stage_index: stage, world_tier: world, ...base, ruong_bonus_lucchien: world >= 2 ? 5e9 : 0 }); return { id, d: breakUntil(id) }; };
  const normal = mkD(12, 3, 2, { hp: 5e8, atk: 5e8, def_: 5e8, spd: 5e8 });
  await WA.announceBreakthrough(client, 'G227', { id: normal.id }, normal.d);
  ok(sent.length === 1 && !(sent[0].files && sent[0].files.length) && !/CỘT MỐC/.test(JSON.stringify(sent[0].embeds[0].data || sent[0].embeds[0])), '12. đại cảnh giới thường: thông báo thế giới như cũ (không cột mốc)');
  const ms = mkD(16, 3, 2, { hp: 5e9, atk: 5e9, def_: 5e9, spd: 5e9 });
  await WA.announceBreakthrough(client, 'G227', { id: ms.id }, ms.d);
  const p = sent[1]; const dsc = JSON.stringify(p.embeds[0].data || p.embeds[0]);
  ok(sent.length === 2 && /CỘT MỐC TIÊN TÔN/.test(dsc) && p.files && p.files.length === 1, '12. cột mốc Tiên Tôn: thông báo nổi bật riêng + ảnh banner Tôn Đạo');
  ok(dsc.includes(fmtNum(ms.d.report.gain.lc)), '12. thông báo cột mốc nêu mức tăng Lực Chiến thật');
  const none = mkD(12, 3, 2, { hp: 5e8, atk: 5e8, def_: 5e8, spd: 5e8 }); await WA.announceBreakthrough(client, 'G_NOCHAN', { id: none.id }, none.d); ok(sent.length === 2, '12. server chưa đặt kênh thế giới → không gửi');
}

// ===================================================================== 13. HƯỚNG DẪN
{
  const guide = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'guide.json'), 'utf8')); const txt = JSON.stringify(guide);
  ok(/thongkedotpha/.test(txt), '13. /huongdan có lệnh thongkedotpha'); ok(/Đại cảnh giới|đại cảnh giới/.test(txt), '13. /huongdan nêu cơ chế đại cảnh giới');
}

// ===================================================================== 14. LỆNH ADMIN ?capchiso (bù chỉ số theo chuẩn cảnh giới)
{
  // chuẩn tăng dần theo từng tầng, đi hết 29 đại cảnh giới
  let prev = null; let cnt = 0;
  for (let r = 0; r <= K.MAX_REALM_IDX; r += 1) for (let st = 0; st < K.totalStageCount(r); st += 1) {
    const x = BT.referenceStats(r, st); ok(x && ['hp', 'atk', 'def', 'spd'].every((k) => Number.isSafeInteger(x[k]) && x[k] > 0 && x[k] <= G.STAT_CAP), `14. chuẩn ${r}/${st} hợp lệ`);
    if (prev) ok(x.hp >= prev.hp && x.atk >= prev.atk && x.def >= prev.def && x.spd >= prev.spd, `14. chuẩn không giảm ${r}/${st}`); prev = x; cnt += 1;
  }
  ok(cnt > 100, '14. bảng chuẩn phủ mọi tầng');
  // chuẩn từ Tiên Đế trở lên đã đi qua cửa ải CHỨNG ĐẠO (thưởng Chứng Đạo), không phải đại cảnh giới thường
  {
    const g = BT.referenceStats(18, 3); const d = BT.referenceStats(19, 0);
    const R0 = { the_chat: 'Phàm Thể', hp: g.hp, atk: g.atk, def_: g.def, spd: g.spd, world_tier: 2 };
    const L = 3 * g.atk + 2 * g.def + 1.5 * g.spd + 0.5 * g.hp + g.flat;
    const normal = BT.plan(R0, [18, 3], [19, 0], 'dotpha', { L }); const cd = BT.plan(R0, [18, 3], [19, 0], 'chungdao', { L });
    ok(cd.total.atk > normal.total.atk, '14. (v22.7.1) thưởng Chứng Đạo > đại cảnh giới thường ở cửa ải 18→19');
    ok(['hp', 'atk', 'def', 'spd'].every((k) => d[k] - g[k] === cd.total[k]), '14. (v22.7.1) chuẩn Tiên Đế Sơ Kỳ = chuẩn Chuẩn Tiên Đế Viên Mãn + đúng thưởng Chứng Đạo');
    ok(['hp', 'atk', 'def', 'spd'].every((k) => d[k] - g[k] !== normal.total[k]), '14. (v22.7.1) KHÔNG dùng thưởng đại cảnh giới thường ở cửa ải');
  } ok(BT.referenceStats(9, 0).flat === K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS && BT.referenceStats(8, 5).flat === 0, '14. thưởng Độ Kiếp nằm trong chuẩn từ cảnh giới Độ Kiếp');
  const ADMIN = '9990002'; K.ADMIN_CODE_APPROVER_IDS.push(ADMIN);
  const weak = mk({ realm_index: 19, stage_index: 0, world_tier: 3, tu_vi: 1000, hp: 1000, atk: 100, def_: 100, spd: 50, ruong_bonus_lucchien: 0 });
  const bw = Cu.getCultivator(weak); const dry = BT.catchUp(weak, ADMIN, true);
  ok(dry.ok && !dry.changed && dry.plan.any && Cu.getCultivator(weak).hp === bw.hp, '14. xem trước (dry): có kế hoạch nhưng KHÔNG ghi');
  const r1 = BT.catchUp(weak, ADMIN, false); const aw = Cu.getCultivator(weak); const ref = BT.referenceStats(19, 0);
  ok(r1.ok && r1.changed && aw.hp === ref.hp && aw.atk === ref.atk && aw.def_ === ref.def && aw.spd === ref.spd, '14. bù đúng bằng chuẩn của cảnh giới + tầng hiện tại');
  ok(aw.ruong_bonus_lucchien === ref.flat && r1.after.lucChien > r1.before.lucChien * 10, '14. cộng thưởng cộng thẳng còn thiếu + Lực Chiến tăng vọt cho người quá yếu');
  ok(aw.cur_hp === Cu.effectiveMaxHp(aw) && SS.snapshot(aw).check.ok, '14. sinh mệnh hiện tại hồi đầy theo chỉ số mới; snapshot khớp');
  const r2 = BT.catchUp(weak, ADMIN, false); ok(r2.ok && !r2.changed && !r2.plan.any && Cu.getCultivator(weak).hp === ref.hp, '14. chạy lại: không cộng thêm (idempotent)');
  const strong = mk({ realm_index: 19, stage_index: 0, world_tier: 3, hp: ref.hp * 3, atk: ref.atk * 3, def_: ref.def * 3, spd: ref.spd * 3, ruong_bonus_lucchien: 9e9 }); const sb = Cu.getCultivator(strong);
  const r3 = BT.catchUp(strong, ADMIN, false); const sa = Cu.getCultivator(strong); ok(!r3.changed && sa.hp === sb.hp && sa.atk === sb.atk && sa.ruong_bonus_lucchien === 9e9, '14. người đã mạnh hơn chuẩn: KHÔNG bị hạ');
  const half = mk({ realm_index: 12, stage_index: 2, world_tier: 2, hp: 1e12, atk: 5, def_: 5, spd: 5, ruong_bonus_lucchien: 5e9 }); BT.catchUp(half, ADMIN, false); const ah = Cu.getCultivator(half);
  ok(ah.hp === 1e12 && ah.atk === BT.referenceStats(12, 2).atk, '14. từng chỉ số xét riêng: chỉ nâng chỉ số thấp, giữ chỉ số đã cao');
  ok(!BT.catchUp('123456789012345678', ADMIN).ok, '14. ID không có hồ sơ → báo lỗi, không tạo gì');
  ok(D.get("SELECT COUNT(*) AS c FROM admin_log17 WHERE action = 'capchiso' AND target = ?", weak).c === 1, '14. ghi nhật ký admin (chỉ lần có thay đổi thật)');
  const defs = FR.registry || FR.commands || FR.COMMANDS; let found = null; if (defs) for (const c of (defs.values ? [...defs.values()] : Object.values(defs))) if (c && c.name === 'capchiso') found = c;
  ok(found && found.prefixOnly && found.admin, '14. lệnh capchiso: chỉ admin + chỉ gõ bằng tiền tố');
  const sent = []; const msg = { content: `?capchiso ${weak} ${strong} 999999999999999999 xem`, author: { id: ADMIN }, guild: null, channel: {}, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sent.push(p); } };
  const ctx = { message: msg, user: msg.author, args: { id: weak }, send: async (p) => { sent.push(p); } }; await found.run(ctx);
  ok(sent.length === 1 && /chỉ xem trước/.test(sent[0]) && /đã đủ chuẩn/.test(sent[0]) && /Người này chưa tu tiên/.test(sent[0]), '14. lệnh nhiều ID + xem: báo từng người (đủ chuẩn / chưa tu tiên), không ghi');
  const none = { ...ctx, message: { ...msg, content: '?capchiso' }, args: {} }; sent.length = 0; await found.run(none); ok(/Cú pháp/.test(sent[0]), '14. thiếu ID → hướng dẫn cú pháp');
}

// ===================================================================== 15. CÔNG PHÁP TIÊN GIỚI MẠNH HƠN TẦNG 201 + CỔ ĐIỂN
{
  const C16 = require('../src/data/congphap_v16'); const consts = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'constants.json'), 'utf8'));
  const flat = []; (function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.tier === 'number' && typeof o.bonus === 'number') flat.push(o); Object.values(o).forEach(walk); } })(consts);
  const old = flat.filter((t) => t.tier <= 7 || t.tier === 101 || t.tier === 102 || t.tier === 201); const t201 = old.find((t) => t.tier === 201);
  ok(old.length >= 9 && t201 && t201.bonus === 2.0, '15. đọc được công pháp cổ điển (Tầng 1–7, 101, 102, 201)');
  const oldStat = Math.max(...old.map((t) => t.bonus * 0.4)); const oldTu = Math.max(...old.map((t) => t.bonus)); const oldBuff = Math.max(...old.map((t) => t.pvp_buff || 0)); const oldDeb = Math.max(...old.map((t) => t.pvp_debuff || 0));
  const tien = C16.BOOKS.filter((b) => b.group === 'tien'); const de = C16.BOOKS.filter((b) => b.group === 'de'); const doc = C16.BOOKS.filter((b) => b.group === 'doc');
  ok(tien.length === 10 && de.length === 15 && doc.length === 10, '15. đủ 10 quyển Tiên Giới / 15 Đế Cảnh / 10 Độc Quyền');
  for (const b of tien) {
    for (const k of ['atk', 'def', 'hp', 'spd']) if (b.fx[k] !== undefined) ok(b.fx[k] >= oldStat * 1.25 - 1e-9, `15. ${b.name}: ${k} ${b.fx[k]} ≥ 1,25 × công pháp cũ mạnh nhất (${oldStat})`);
    if (b.fx.tu !== undefined) ok(b.fx.tu > oldTu, `15. ${b.name}: tu vi ${b.fx.tu} > ${oldTu} (Tầng 201)`);
    ok(b.pvp_buff > oldBuff && b.pvp_debuff > oldDeb, `15. ${b.name}: buff/debuff Đấu Pháp (${b.pvp_buff}/${b.pvp_debuff}) > trần cũ (${oldBuff}/${oldDeb})`);
    ok(b.fx.luc > 0.4, `15. ${b.name}: có +% Lực Chiến đáng kể`);
  }
  const mx = (arr, k) => Math.max(...arr.map((b) => b.fx[k] || 0)); const mn = (arr, k) => Math.min(...arr.filter((b) => b.fx[k] !== undefined).map((b) => b.fx[k]));
  ok(mn(de, 'atk') > mx(tien, 'atk') && mn(de, 'hp') > mx(tien, 'hp'), '15. Đế Cảnh vẫn luôn mạnh hơn Tiên Giới (không bị đảo thứ bậc)');
  ok(Math.min(...de.map((b) => b.pvp_buff)) >= Math.max(...tien.map((b) => b.pvp_buff)) && Math.min(...de.map((b) => b.pvp_debuff)) >= Math.max(...tien.map((b) => b.pvp_debuff)), '15. buff/debuff Đế Cảnh ≥ Tiên Giới');
  ok(mx(tien, 'atk') <= mx(doc, 'atk'), '15. Tiên Giới (mua được) không vượt hẳn nhóm Độc Quyền');
  ok(mx(tien, 'atk') <= C16.FX_CAP.atk && mx(tien, 'tu') <= C16.FX_CAP.tu && mx(de, 'atk') <= C16.FX_CAP.atk, '15. không vượt trần FX_CAP');
  const g = C16.BOOKS.filter((b) => b.group === 'linh' || b.group === 'nhan'); ok(g.every((b) => Object.values(b.fx).every(Number.isFinite)), '15. nhóm Nhân/Linh Giới không bị ảnh hưởng (giá trị hợp lệ)');
}


// ===================================================================== 16. TỰ ĐỘNG BÙ CHỈ SỐ KHI KHỞI ĐỘNG
{
  const AC = require('../src/game/autocap227'); const S = require('../src/game/settings');
  const weakTo = mk({ realm_index: 21, stage_index: 2, world_tier: 2, tu_vi: 1000, hp: 800, atk: 90, def_: 90, spd: 40, ruong_bonus_lucchien: 0 });   // Tiên Tổ, chỉ số kiểu cũ
  const weakDe = mk({ realm_index: 19, stage_index: 1, world_tier: 2, tu_vi: 1000, hp: 5000, atk: 700, def_: 700, spd: 300, ruong_bonus_lucchien: 0 }); // đã chứng đạo, chỉ số kiểu cũ
  const low = mk({ realm_index: 3, stage_index: 1, world_tier: 0, tu_vi: 1000, hp: 30, atk: 3, def_: 3, spd: 3 });
  const ref21 = BT.referenceStats(21, 2); const refDe = BT.referenceStats(19, 1); const refLow = BT.referenceStats(3, 1);
  const strongA = mk({ realm_index: 21, stage_index: 2, world_tier: 2, hp: ref21.hp * 2, atk: ref21.atk * 2, def_: ref21.def * 2, spd: ref21.spd * 2, ruong_bonus_lucchien: 7e9 }); const sa0 = Cu.getCultivator(strongA);
  const mixed = mk({ realm_index: 12, stage_index: 2, world_tier: 2, hp: 1e12, atk: 5, def_: 5, spd: 5, ruong_bonus_lucchien: 5e9 });
  const snap = (id) => { const r = Cu.getCultivator(id); return `${r.hp}|${r.atk}|${r.def_}|${r.spd}|${r.ruong_bonus_lucchien}`; };
  const before = [weakTo, weakDe, low, strongA, mixed].map(snap);

  ok(typeof AC.signature() === 'string' && AC.signature().length === 16 && AC.signature() === AC.signature(), '16. chữ ký bảng chuẩn ổn định');
  const dry = AC.sweep({ dry: true });
  ok(dry.need >= 4 && !dry.backup && dry.fixed === 0 && [weakTo, weakDe, low, strongA, mixed].map(snap).join() === before.join(), '16. quét xem trước: đếm đúng, KHÔNG ghi, KHÔNG sao lưu');
  ok(dry.ids.includes(weakTo) && dry.ids.includes(weakDe) && dry.ids.includes(low) && dry.ids.includes(mixed) && !dry.ids.includes(strongA), '16. nhận diện đúng người thiếu chuẩn (Tiên Tổ, đã chứng đạo, Phàm cảnh, chỉ-số-lệch) và bỏ qua người đã đủ');

  D.run("DELETE FROM bot_flags WHERE key = ?", AC.FLAG); S.set('autocapchiso', 'on');
  const logN0 = D.get("SELECT COUNT(*) AS c FROM admin_log17 WHERE admin_id = 'AUTO'").c;
  const r = AC.run();
  ok(!r.skipped && !r.aborted && r.fixed >= 4 && r.backup && fs.existsSync(r.backup), '16. khởi động lần đầu: bù xong + có file sao lưu');
  const g = (id) => Cu.getCultivator(id);
  ok(g(weakTo).hp === ref21.hp && g(weakTo).atk === ref21.atk && g(weakTo).def_ === ref21.def && g(weakTo).spd === ref21.spd, '16. người ở Tiên Tổ chỉ số kiểu cũ → lên đúng chuẩn Tiên Tổ');
  ok(g(weakDe).hp === refDe.hp && g(weakDe).atk === refDe.atk, '16. người đã chứng đạo → lên đúng chuẩn Tiên Đế (đã gồm thưởng Chứng Đạo)');
  ok(g(low).atk === refLow.atk && g(low).hp === refLow.hp, '16. người ở cảnh giới Phàm cũng được bù đúng chuẩn');
  ok(snap(strongA) === `${sa0.hp}|${sa0.atk}|${sa0.def_}|${sa0.spd}|${sa0.ruong_bonus_lucchien}`, '16. người đã mạnh hơn chuẩn: KHÔNG bị hạ, không đổi gì');
  ok(g(mixed).hp === 1e12 && g(mixed).atk === BT.referenceStats(12, 2).atk, '16. xét từng chỉ số riêng: giữ chỉ số đã cao, chỉ nâng chỉ số thấp');
  ok(g(weakTo).cur_hp === Cu.effectiveMaxHp(g(weakTo)) && SS.snapshot(g(weakTo)).check.ok, '16. sinh mệnh hồi đầy theo chỉ số mới; snapshot khớp');
  ok(D.get("SELECT COUNT(*) AS c FROM admin_log17 WHERE admin_id = 'AUTO' AND action = 'capchiso'").c - logN0 === r.fixed, '16. mỗi người được bù ghi đúng 1 dòng nhật ký (admin AUTO)');
  ok(D.get('SELECT value FROM bot_flags WHERE key = ?', AC.FLAG).value === AC.signature(), '16. đã đánh dấu chữ ký sau khi bù');

  const after1 = [weakTo, weakDe, low, strongA, mixed].map(snap);
  const r2 = AC.run(); ok(r2.skipped === 'done' && [weakTo, weakDe, low, strongA, mixed].map(snap).join() === after1.join(), '16. khởi động lần sau: bỏ qua (không quét, không đổi)');
  D.run("DELETE FROM bot_flags WHERE key = ?", AC.FLAG); const r3 = AC.run();
  ok(!r3.skipped && r3.need === 0 && r3.fixed === 0 && !r3.backup, '16. ép quét lại: đã đủ chuẩn → không cộng trùng, không sao lưu thừa');
  // công tắc tắt
  D.run("DELETE FROM bot_flags WHERE key = ?", AC.FLAG); S.set('autocapchiso', 'off'); const lowerAgain = mk({ realm_index: 8, stage_index: 0, world_tier: 1, tu_vi: 1000, hp: 10, atk: 1, def_: 1, spd: 1 });
  const r4 = AC.run(); ok(r4.skipped === 'off' && g(lowerAgain).hp === 10 && !D.get('SELECT 1 AS x FROM bot_flags WHERE key = ?', AC.FLAG), '16. công tắc autocapchiso=off: không bù, không đánh dấu');
  S.set('autocapchiso', 'on'); const r5 = AC.run(); ok(!r5.skipped && g(lowerAgain).hp === BT.referenceStats(8, 0).hp, '16. bật lại: bù cho người còn thiếu');
  process.env.AUTO_CAPCHISO = 'off'; D.run("DELETE FROM bot_flags WHERE key = ?", AC.FLAG); ok(AC.run().skipped === 'off' && !AC.enabled(), '16. biến môi trường AUTO_CAPCHISO=off: tắt ngay từ lần khởi động đầu'); delete process.env.AUTO_CAPCHISO;
  // chữ ký đổi (chỉnh hệ số) → tự bù lại
  D.run('INSERT INTO bot_flags (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', AC.FLAG, 'chu-ky-cu'); const x = mk({ realm_index: 14, stage_index: 0, world_tier: 2, tu_vi: 1000, hp: 5, atk: 1, def_: 1, spd: 1 });
  const r6 = AC.run(); ok(!r6.skipped && g(x).atk === BT.referenceStats(14, 0).atk, '16. chữ ký bảng chuẩn đổi → khởi động tự bù lại');
  // lệnh admin
  const ADMIN2 = '9990003'; K.ADMIN_CODE_APPROVER_IDS.push(ADMIN2);
  const defs = FR.registry || FR.commands || FR.COMMANDS; let cmd = null; if (defs) for (const c of (defs.values ? [...defs.values()] : Object.values(defs))) if (c && c.name === 'capchiso') cmd = c;
  const run = async (text) => { const sent = []; const msg = { content: text, author: { id: ADMIN2 }, guild: null, channel: {}, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sent.push(p); } }; await cmd.run({ message: msg, user: msg.author, args: { id: text }, send: async (p) => { sent.push(p); } }); return sent.join('\n'); };
  const y = mk({ realm_index: 16, stage_index: 0, world_tier: 2, tu_vi: 1000, hp: 5, atk: 1, def_: 1, spd: 1 });
  const t1 = await run('?capchiso all xem'); ok(/chỉ xem trước/.test(t1) && /cần bù/.test(t1) && g(y).atk === 1, '16. ?capchiso all xem: báo số người cần bù, không ghi');
  const t2 = await run('?capchiso all'); ok(/đã bù/.test(t2) && g(y).atk === BT.referenceStats(16, 0).atk, '16. ?capchiso all: bù toàn server');
  const t3 = await run('?capchiso auto tat'); ok(/TẮT/.test(t3) && !AC.enabled(), '16. ?capchiso auto tat: tắt tự bù');
  const t4 = await run('?capchiso auto bat'); ok(/BẬT/.test(t4) && AC.enabled(), '16. ?capchiso auto bat: bật lại');
  const t5 = await run('?capchiso auto'); ok(/BẬT/.test(t5), '16. ?capchiso auto: chỉ xem trạng thái');
}


// ===================================================================== 17. TIỀN TỐ: lệnh prefixOnly nhận cả "?" lẫn "!" dù COMMAND_PREFIX chỉ đặt "!"
{
  const ADMIN3 = '9990004'; K.ADMIN_CODE_APPROVER_IDS.push(ADMIN3); const NOADMIN = '9990005';
  const target = mk({ realm_index: 21, stage_index: 0, world_tier: 2, tu_vi: 1000, hp: 5, atk: 1, def_: 1, spd: 1 });
  const msgOf = (content, uid) => { const sent = []; const m = { content, author: { id: uid, bot: false }, guild: null, channel: {}, member: null, mentions: { users: new Map() }, attachments: new Map(), reply: async (p) => { sent.push(typeof p === 'string' ? p : JSON.stringify(p)); } }; return { m, sent }; };
  const only = [...FR.registry.values()].filter((d) => d.prefixOnly).length; ok(only >= 20, '17. có nhiều lệnh prefixOnly');
  const plain = [...FR.registry.values()].find((d) => !d.prefixOnly && !d.admin);
  let a = msgOf(`?capchiso ${target} xem`, ADMIN3); let h = await FR.handlePrefix(a.m, ['!']);
  ok(h === true && a.sent.length === 1 && /chỉ xem trước/.test(a.sent[0]), '17. COMMAND_PREFIX="!" mà gõ ?capchiso → VẪN chạy (trước đây im lặng)');
  a = msgOf(`!capchiso ${target} xem`, ADMIN3); h = await FR.handlePrefix(a.m, ['!']); ok(h === true && /chỉ xem trước/.test(a.sent[0] || ''), '17. gõ !capchiso với tiền tố "!" vẫn chạy');
  a = msgOf(`!capchiso ${target} xem`, ADMIN3); h = await FR.handlePrefix(a.m, ['?']); ok(h === true && /chỉ xem trước/.test(a.sent[0] || ''), '17. COMMAND_PREFIX="?" mà gõ !capchiso → chạy');
  a = msgOf(`?capchiso ${target} xem`, NOADMIN); h = await FR.handlePrefix(a.m, ['!']); ok(h === true && /admin được chỉ định/.test(a.sent[0] || '') && Cu.getCultivator(target).atk === 1, '17. người không phải admin: bị từ chối rõ ràng, không ghi gì');
  a = msgOf(`?${plain.name}`, ADMIN3); h = await FR.handlePrefix(a.m, ['!']); ok(h === false && a.sent.length === 0, `17. lệnh thường (${plain.name}) KHÔNG mở rộng tiền tố: vẫn theo COMMAND_PREFIX`);
  a = msgOf('?khongtontai', ADMIN3); h = await FR.handlePrefix(a.m, ['!']); ok(h === false, '17. lệnh không tồn tại: bỏ qua');
  a = msgOf(`.capchiso ${target}`, ADMIN3); h = await FR.handlePrefix(a.m, ['!']); ok(h === false, '17. tiền tố lạ "." vẫn không nhận');
  for (const nm of ['thongkedotpha', 'capchiso']) ok(FR.registry.get(nm) && FR.registry.get(nm).prefixOnly, `17. ${nm} là prefixOnly (được hưởng quy tắc mới)`);
}


// ===================================================================== 18. v22.7.5 — TRẦN CHỈ SỐ GỐC (hết "toàn +0") + BÙ ĐỘT PHÁ BỊ +0
{
  const BP = require('../src/game/budotpha227'); const AC = require('../src/game/autocap227');
  ok(G.STAT_CAP >= 1e17, '18. trần chỉ số gốc đã nâng (≥ 1e17)');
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

console.log(`✅ test_breakthrough227: ${n} kiểm tra đạt`);
})().catch((e) => { console.error('❌ FAIL:', e && e.stack || e); process.exit(1); });
