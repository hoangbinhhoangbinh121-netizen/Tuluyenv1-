'use strict';
// V22.5 — Nâng cấp Linh Căn / Thể Chất: 20 Thể Chất Biến Dị · 20 Đạo Căn · 10 Cộng Hưởng · nerf Vô Cực Đạo Thể. Logic thật (SQLite thật; chỉ Math.random được điều khiển khi cần).
process.env.TULUYEN_DB_PATH = require('node:path').join(require('node:os').tmpdir(), `tg_t225_${Date.now()}`, 'tutien.db');
require('node:fs').mkdirSync(require('node:path').dirname(process.env.TULUYEN_DB_PATH), { recursive: true });
const assert = require('node:assert'); const fs = require('node:fs'); const path = require('node:path');
const realRandom = Math.random; let Q = [];
Math.random = () => (Q.length ? Q.shift() : realRandom());
const D = require('../src/db'); D.initDb(); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-9, `${m} (${a} vs ${b})`);
const root = path.join(__dirname, '..');
for (const f of fs.readdirSync(path.join(root, 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
const K = require('../src/game/constants'); const Cu = require('../src/game/cultivator'); const T = require('../src/game/talent'); const TO = require('../src/game/talentOps');
const BAL = require('../src/game/balance'); const AT = require('../src/game/adminTalent'); const S21 = require('../src/game/stat21'); const Dan = require('../src/game/dan');
const V = require('../src/ui/templates/talent'); const reg = require('../src/commands/framework').registry; const GT = require('../src/commands/guideTalent');
const TCN = T.D225.THECHAT_NEW; const DAO = T.D225.DAO_CAN; const RESO = T.D225.RESO_NEW;
const tcIdxOf = (name) => K.THE_CHAT.findIndex((x) => x.name === name); const lcIdxOf = (name) => K.LINH_CAN.findIndex((x) => x.name === name);
let uidN = 100;
/** Dựng nhân vật ở trạng thái chỉ định (ghi thẳng DB, hồ sơ khớp phẩm cấp ⇒ profile() đọc đúng). */
function mk(o = {}) {
  const id = String(++uidN); Cu.createCultivator(id);
  const tc = o.tc ?? 0; const lc = o.lc ?? 0;
  D.run(`UPDATE cultivators SET the_chat=?, linh_can=?, the_chat_tier=?, the_chat_stage=?, the_chat_prog=0, the_chat_bien_di=?, the_chat_pity=?, linh_can_tier=?, linh_can_hanh=?, linh_can_purity=?, linh_can_awaken=?, linh_can_prog=500, linh_can_tienhoa=?, linh_can_pity=0, dao_can=?, dao_can_pity=?,
    realm_index=?, stage_index=0, world_tier=3, linh_thach=900000000000, bao_the_chat=500, bao_linh_can=500, truyen_thua=500 WHERE user_id=?`,
  K.THE_CHAT[tc].name, K.LINH_CAN[lc].name, K.THE_CHAT[tc].name, o.stage ?? 4, o.variant || '', o.tcPity || 0, K.LINH_CAN[lc].name, (o.roots || ['Kim']).join(','), o.purity ?? 100, o.awaken ?? 3, o.evo || '', (o.dao || []).join(','), o.daoPity || 0, o.realm ?? 12, id);
  return id;
}
const row = (id) => Cu.getCultivator(id);
const evoName = (el) => T.EVOLUTIONS[el].name;
/** Trạng thái thoả điều kiện của 1 cond (Biến Dị / Đạo Căn). */
function stateFor(cond, extra = {}) {
  return { tc: Math.max(cond.tcMin ?? 0, extra.tc ?? 0), lc: Math.max(cond.lcMin ?? 0, extra.lc ?? 0), roots: cond.all ? cond.all : (cond.el ? [cond.el[0]] : ['Kim']), purity: Math.max(cond.purity || 0, 100), awaken: Math.max(cond.awaken || 0, 3), realm: Math.max(cond.realm || 0, 12), ...extra };
}
const resoSum = (rw) => { const o = {}; for (const r of T.activeResonances(rw)) for (const [k, v] of Object.entries(r.fx)) o[k] = (o[k] || 0) + v; return o; };
const delta = (a, b) => { const o = {}; for (const k of Object.keys(T.CAPS)) o[k] = (a[k] || 0) - (b[k] || 0); return o; };

// =====================================================================  DỮ LIỆU
ok(TCN.length === 20 && DAO.length === 20 && RESO.length === 10, '0. đủ 20 Thể Chất + 20 Đạo Căn + 10 Cộng Hưởng');
ok(K.THE_CHAT.length === 8 && K.LINH_CAN.length === 9, 'giữ nguyên 8 phẩm Thể Chất + 9 phẩm Linh Căn');
ok(T.ALL_ELEMENTS.length === 15 && T.VARIANTS.length === 28 && T.RESONANCES.length === 16, '15 hành giữ nguyên; 28 biến dị (8+20); 16 cộng hưởng (6+10)');
const NAMES_TC = ['Tu La Chiến Thể', 'Đại Nhật Thần Thể', 'Tử Lôi Bá Thể', 'Chân Long Bá Thể', 'Bạch Hổ Sát Thể', 'Bất Hoại Kim Thân', 'Niết Bàn Tiên Thể', 'Huyền Vũ Thánh Thể', 'Sơn Hải Trấn Thể', 'Thiên Cương Hộ Thể', 'Thái Hư Thần Hồn Thể', 'Thiên Nhãn Đạo Thể', 'Vô Ảnh Linh Thể', 'Kiếm Tâm Tiên Thể', 'Mộng Huyễn Linh Thể', 'Hỗn Nguyên Đạo Thể', 'Vĩnh Hằng Tiên Thể', 'Nguyên Sơ Thánh Thể', 'Thái Hư Đạo Thể', 'Vạn Đạo Chí Tôn Thể'];
const NAMES_DAO = ['Phần Thiên Căn', 'Thanh Mộc Trường Sinh Căn', 'Cửu U Hàn Minh Căn', 'Tử Tiêu Lôi Đạo Căn', 'Hậu Thổ Nguyên Căn', 'Hư Không Linh Căn', 'Tuế Nguyệt Đạo Căn', 'Hư Giới Nguyên Căn', 'Chu Thiên Tinh Đấu Căn', 'Thái Cực Âm Dương Căn', 'Lục Đạo Luân Hồi Căn', 'Nhân Quả Thiên Căn', 'Tịch Diệt Đạo Căn', 'Vạn Sinh Nguyên Căn', 'Thiên Mệnh Đạo Căn', 'Nguyên Sơ Đạo Căn', 'Vạn Đạo Quy Nguyên Căn', 'Thiên Diễn Đạo Căn', 'Vô Tận Thâm Uyên Căn', 'Chí Cao Thiên Đạo Căn'];
const NAMES_RESO = ['Huyết Ngục Tu La Thể', 'Cửu Chuyển Niết Bàn Thể', 'Thái Hư Vô Tướng Thể', 'Vạn Kiếm Quy Tông Thể', 'Long Hoàng Bất Diệt Thể', 'Tử Tiêu Thiên Phạt Thể', 'Vạn Cổ Trường Sinh Thể', 'Luân Hồi Thiên Mệnh Thể', 'Hồng Mông Nguyên Thủy Thể', 'Vô Tướng Hỗn Nguyên Thể'];
ok(JSON.stringify(TCN.map((x) => x.name)) === JSON.stringify(NAMES_TC), 'tên 20 Thể Chất đúng như spec, đúng thứ tự');
ok(JSON.stringify(DAO.map((x) => x.name)) === JSON.stringify(NAMES_DAO), 'tên 20 Đạo Căn đúng như spec');
ok(JSON.stringify(RESO.map((x) => x.name)) === JSON.stringify(NAMES_RESO), 'tên 10 Cộng Hưởng đúng như spec');
ok(new Set([...TCN, ...DAO, ...RESO, ...T.VARIANTS].map((x) => x.id)).size === 20 + 20 + 10 + 8, 'id duy nhất toàn bộ');
for (const v of TCN) { ok(v.id && v.name && v.desc && v.role && v.rarity && v.weight > 0 && v.cond && Object.keys(v.fx).length >= 3, `Thể Chất ${v.name} đủ id/tên/mô tả/vai trò/độ hiếm/trọng số/điều kiện/hiệu ứng`); for (const k of Object.keys(v.fx)) ok(k in T.CAPS, `${v.name}: khoá ${k} nằm trong CAPS (có hệ thống tiêu thụ)`); }
for (const d of DAO) { ok(d.id && d.name && d.desc && d.cond && d.grade && Object.keys(d.fx).length >= 3, `Đạo Căn ${d.name} đủ dữ liệu`); for (const k of Object.keys(d.fx)) ok(k in T.CAPS, `${d.name}: khoá ${k} hợp lệ`); }
const sig = (fx) => JSON.stringify(Object.entries(fx).sort());
ok(new Set([...TCN, ...DAO, ...RESO].map((x) => sig(x.fx))).size === 50, 'không có 2 mục nào trùng hệ số hiệu ứng (không clone)');
ok(new Set(TCN.map((v) => v.role)).size >= 15, 'Thể Chất mới có nhiều vai trò khác nhau (không chỉ công/thủ/HP)');
ok(DAO.some((d) => Object.values(d.fx).some((v) => v < 0)) && TCN.some((v) => Object.values(v.fx).some((x) => x < 0)), 'có đánh đổi (hiệu ứng âm) ở nhánh mạnh');
ok(Object.keys(T.CAPS).length === 20, 'CAPS giữ nguyên 20 khoá (không thêm khoá hiệu ứng mới ngoài hệ thống)');

// =====================================================================  1. NHÂN VẬT MỚI
{
  const id = '90501'; Cu.createCultivator(id); const r = TO.ensure(id); const p = T.profile(r);
  ok(r.dao_can === '' && r.dao_can_pity === 0, '1. nhân vật mới: dao_can rỗng, pity 0');
  ok(p.lc.dao.length === 0 && !p.tc.variant && p.tc.stage === 0 && p.lc.awaken === 0, '1. hồ sơ mới: chưa có Đạo Căn/Biến Dị/thức tỉnh');
  ok(T.activeResonances(r).length === 0 || T.activeResonances(r).every((x) => !x.parts), '1. nhân vật mới không có cộng hưởng mới nào');
  const b = T.bundle(r); for (const k of Object.keys(T.CAPS)) ok(b[k] >= (k === 'regen' ? -0.5 : -0.1) && b[k] <= T.CAPS[k], `1. bundle ${k} trong giới hạn`);
}
// =====================================================================  16. NERF VÔ CỰC ĐẠO THỂ (gồm truy vết mọi nơi dùng)
{
  const vc = K.THE_CHAT.find((x) => x.name === 'Vô Cực Đạo Thể');
  ok(vc.mult === 1.35, '16. constants.json: hệ số Vô Cực Đạo Thể = ×1.35');
  ok(BAL.B.TALENT_CAP === 8.1, '16. balance.TALENT_CAP = 8.1 (=6.0×1.35)'); near(6.0 * 1.35, BAL.B.TALENT_CAP, '16. TALENT_CAP khớp Hỗn Độn × Vô Cực');
  const hd = K.LINH_CAN.find((x) => x.name === 'Hỗn Độn Linh Căn');
  near(BAL.talentBase({ linh_can: hd.name, the_chat: vc.name }), 8.1, '16. talentBase(Hỗn Độn × Vô Cực) = 8.1 (không còn 9.0)');
  near(BAL.physiqueStatMult({ the_chat: vc.name }), 1.35, '16. physiqueStatMult(Vô Cực) = 1.35 (hệ số cộng chỉ số mỗi tầng)');
  const fx = T.THECHAT_TALENTS[7].fx(1, { realm: 0 });
  near(fx.atk, 0.015, '16. thiên phú atk 2.5%→1.5%'); near(fx.def, 0.015, '16. def'); near(fx.hp, 0.015, '16. hp'); near(fx.tu, 0.02, '16. tu 3%→2%'); near(fx.crit, 0.005, '16. crit 1%→0.5%'); near(fx.failKeep, 0.01, '16. failKeep giữ 1%');
  const rs = T.RESONANCES.find((x) => x.id === 'vocuc'); near(rs.fx.atk, 0.01, '16. cộng hưởng Vô Cực Hỗn Nguyên atk 2%→1%'); near(rs.fx.def, 0.01, '16. def'); near(rs.fx.hp, 0.01, '16. hp'); near(rs.fx.tu, 0.02, '16. tu 4%→2%');
  // tính thật qua bundle: Vô Cực Viên Mãn + Hỗn Độn Linh Căn Lần III
  const id = mk({ tc: 7, lc: 8, roots: ['Hỗn Độn'] }); const r = row(id); const b = T.bundle(r);
  ok(T.activeResonances(r).some((x) => x.id === 'vocuc'), '16. cộng hưởng vocuc vẫn hoạt động đúng điều kiện');
  const S = T.STAGE_MULT[4]; near(b.sources.find((s) => s.name === 'Vô Cực Vô Tận').fx.atk, 0.015 * S, '16. bundle dùng thiên phú đã nerf');
  ok(T.fxLines(rs.fx).join('').includes('+1%') && T.fxLines(rs.fx).join('').includes('+2%'), '16. hiển thị cộng hưởng đúng số mới');
  ok(!/2\.5%|0\.025/.test(T.THECHAT_TALENTS[7].desc), '16. mô tả thiên phú không nêu số cũ');
  // không còn số cũ ở mọi nơi trong mã nguồn
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
  const bad = walk(path.join(root, 'src')).filter((f) => /\.(js|json)$/.test(f)).filter((f) => /Vô Cực 1\.5\b|Vô Cực Đạo Thể ×1\.5|TALENT_CAP:\s*9\.0/.test(fs.readFileSync(f, 'utf8')));
  ok(bad.length === 0, `16. không còn tham chiếu số cũ (×1.5 / 9.0): ${bad.join(',')}`);
  // hồ sơ hiển thị hệ số mới
  const emb = JSON.stringify(V.theChat(r).toJSON ? V.theChat(r).toJSON() : V.theChat(r)); ok(emb.includes('1,35'), '16. giao diện /thechat hiển thị hệ số ×1,35');
  // tu luyện thật: tốc độ tu luyện giảm so với công thức cũ (1.5)
  const eff = BAL.talentMult(r); const oldBase = Math.min(6.0 * 1.5, 9.0); ok(eff < Math.pow(oldBase, BAL.B.TALENT_EXP) + 1e-9, '16. tốc độ tu luyện hiệu dụng không vượt mức cũ');
}
// =====================================================================  2. DỮ LIỆU LINH CĂN CŨ  /  3. DỮ LIỆU THỂ CHẤT CŨ
{
  const oldEvo = evoName('Hỏa');
  const id = mk({ tc: 2, lc: 3, roots: ['Hỏa', 'Thủy'], purity: 77, awaken: 2, evo: oldEvo, variant: 'Cửu Âm Tuyệt Thể', stage: 3 });
  D.run('UPDATE cultivators SET dao_can = NULL, dao_can_pity = NULL WHERE user_id = ?', id);   // dữ liệu "cũ": cột mới NULL
  const r = row(id); const p = T.profile(r);
  ok(p.lc.evolution === oldEvo && p.lc.awaken === 2 && p.lc.purity === 77 && p.lc.roots.join() === 'Hỏa,Thủy' && p.lc.dao.length === 0, '2. Linh Căn cũ: tiến hóa/thức tỉnh/độ tinh khiết/hành giữ nguyên, thiếu cột mới ⇒ mặc định an toàn');
  ok(p.tc.variant === 'Cửu Âm Tuyệt Thể' && p.tc.stage === 3 && p.tc.variantId, '3. Thể Chất cũ: biến dị cổ + giai đoạn giữ nguyên');
  const b = T.bundle(r); const names = b.sources.map((s) => s.name);
  ok(names.includes('Cửu Âm Tuyệt Thể') && names.includes(oldEvo), '3. hiệu ứng biến dị cũ + tiến hóa cũ vẫn được tính');
  ok(!b.sources.some((s) => s.kind === 'Đạo Căn' || (s.kind === 'Cộng hưởng' && RESO.some((x) => x.name === s.name))), '2/3. không phát sinh hiệu ứng mới ngoài ý muốn');
  // migrateAll/ensure không phá dữ liệu cũ
  const m1 = TO.migrateAll(); const r2 = row(id); ok(r2.linh_can_tienhoa === oldEvo && r2.the_chat_bien_di === 'Cửu Âm Tuyệt Thể' && r2.linh_can_awaken === 2, '2/3. migrateAll giữ nguyên dữ liệu cũ'); const m2 = TO.migrateAll(); ok(m2.written === 0, '2/3. migrateAll chạy lại không ghi gì (idempotent)'); void m1;
  // 8 biến dị cũ vẫn hợp lệ
  for (const v of T.VARIANTS.filter((x) => x.legacy)) { const i = mk({ tc: Math.max(v.minIdx, 0), variant: v.name }); ok(T.profile(row(i)).tc.variant === v.name, `3. biến dị cổ ${v.name} còn hợp lệ`); }
}
// =====================================================================  4. TẨY TỦY LẶP LẠI
{
  const id = mk({ tc: 5, lc: 7, roots: ['Không Gian'], variant: 'Không Gian Đạo Thể', evo: evoName('Không Gian'), dao: ['hukhong', 'tuenguyet'] });
  D.run('UPDATE cultivators SET linh_tinh = 9e15, dan_taytuy_trongsinh = 0, dan_taytuy_nuaban = 0 WHERE user_id = ?', id);
  const seenBefore = []; let dupe = 0;
  for (let i = 0; i < 12; i++) {
    const msg = i % 3 === 0 ? Dan.doTaytuyReroll(id) : Dan.doTaytuyNuabanReroll(id, i % 2 ? 'the_chat' : 'linh_can'); ok(typeof msg === 'string', '4. Tẩy Tủy chạy');
    const r = row(id); const p = T.profile(r);
    if (i % 3 === 0) ok(r.the_chat_bien_di === '' && r.dao_can === '' && r.linh_can_tienhoa === '', '4. Tẩy Tủy Trọng Sinh xoá Biến Dị + Đạo Căn + Tiến hóa');
    ok(r.the_chat_tier === r.the_chat && r.linh_can_tier === r.linh_can, '4. hồ sơ luôn khớp phẩm cấp sau Tẩy Tủy');
    ok(p.lc.dao.length <= 4 && (p.tc.variant ? 1 : 0) <= 1, '4. không nhân đôi biến dị / không vượt số ô Đạo Căn'); if (r.the_chat_bien_di.includes(',')) dupe++;
    seenBefore.push(r.dao_can);
  }
  ok(dupe === 0, '4. không bao giờ có 2 biến dị cùng lúc');
  // nửa tác dụng chỉ đổi 1 bên: Linh Căn đổi ⇒ Đạo Căn mất, Thể Chất giữ biến dị
  const j = mk({ tc: 5, lc: 7, roots: ['Không Gian'], variant: TCN[0].name, dao: ['hukhong'] }); D.run('UPDATE cultivators SET linh_tinh = 9e15 WHERE user_id = ?', j);
  Dan.doTaytuyNuabanReroll(j, 'linh_can'); const rj = row(j); ok(rj.dao_can === '' && rj.the_chat_bien_di === TCN[0].name, '4. Tẩy Tủy Linh Căn xoá Đạo Căn nhưng giữ Biến Dị Thể Chất');
  Dan.doTaytuyNuabanReroll(j, 'the_chat'); ok(row(j).the_chat_bien_di === '', '4. Tẩy Tủy Thể Chất xoá Biến Dị');
}
// =====================================================================  5. THỨC TỈNH TỪNG HỆ THỐNG
{
  const a = mk({ tc: 4, lc: 4, stage: 0, awaken: 0, realm: 12, roots: ['Kim'] });
  D.run('UPDATE cultivators SET the_chat_prog = 500, linh_can_prog = 500 WHERE user_id = ?', a);
  Q = [0, 0, 0, 0, 0, 0, 0, 0]; const t1 = TO.awakenTheChat(a); ok(t1.ok && t1.success && row(a).the_chat_stage === 1, '5. thức tỉnh Thể Chất thành công → giai đoạn 1');
  const l1 = TO.awakenLinhCan(a); ok(l1.ok && l1.success && row(a).linh_can_awaken === 1, '5. thức tỉnh Linh Căn thành công → Lần I');
  const bag0 = row(a).bao_the_chat; Q = [0.999]; const t2 = TO.awakenTheChat(a); ok(t2.ok && t2.success === false && row(a).the_chat_stage === 1 && row(a).bao_the_chat === bag0 - Math.ceil(T.TC_AWAKEN[1].bao / 2) && row(a).truyen_thua === 500, '5. thức tỉnh thất bại: mất 1/2 Thiên Bảo, giữ Truyền Thừa, không đổi giai đoạn');
  Q = [0, 0, 0, 0]; TO.awakenTheChat(a); TO.awakenTheChat(a); TO.awakenTheChat(a); ok(row(a).the_chat_stage === 4, '5. thức tỉnh lên Viên Mãn');
  Q = [0, 0, 0, 0]; TO.awakenLinhCan(a); TO.awakenLinhCan(a); ok(row(a).linh_can_awaken === 3, '5. Linh Căn thức tỉnh Lần III');
}
// =====================================================================  6. MỞ KHÓA 20 THỂ CHẤT BIẾN DỊ (thật: chi phí, hiệu ứng, điều kiện)
for (const v of TCN) {
  const st = stateFor(v.cond); const id = mk(st); const r0 = row(id); const cost = TO.evolveCost(false);
  // thiếu điều kiện ⇒ KHÔNG mất gì
  const lack = mk({ ...st, tc: 0 }); const rl = row(lack); const resp = TO.evolveTheChat(lack, v.id);
  ok(resp.ok === false && row(lack).linh_thach === rl.linh_thach && row(lack).bao_the_chat === rl.bao_the_chat, `6. ${v.name}: thiếu điều kiện ⇒ từ chối, không mất tài nguyên`);
  const c = T.checkCond(r0, v.cond); ok(c.ok, `6. ${v.name}: trạng thái dựng đủ điều kiện`);
  const pool = T.eligibleVariants(r0); ok(pool.some((x) => x.id === v.id), `6. ${v.name} nằm trong nhóm có thể nhận`);
  const tot = pool.reduce((s, x) => s + x.weight * (x.id === v.id ? TO.TARGET_WEIGHT : 1), 0); let cum = 0; for (const x of pool) { if (x.id === v.id) break; cum += x.weight; }
  Q = [0, (cum + (v.weight * TO.TARGET_WEIGHT) / 2) / tot];
  const out = TO.evolveTheChat(id, v.id); ok(out.ok && out.success && out.variant.id === v.id, `6. ${v.name}: Biến Dị thành công`);
  const r1 = row(id); ok(r1.the_chat_bien_di === v.name && T.profile(r1).tc.variantId === v.id, `6. ${v.name}: ghi vào DB + hồ sơ`);
  ok(r0.linh_thach - r1.linh_thach === cost.thach && r0.bao_the_chat - r1.bao_the_chat === cost.bao && r0.truyen_thua - r1.truyen_thua === cost.truyen, `6. ${v.name}: trừ đúng chi phí`);
  // hiệu ứng thực sự đi vào bundle, đúng 1 lần
  const rNo = { ...r1, the_chat_bien_di: '' }; const withV = T.bundle(r1).raw; const without = T.bundle(rNo).raw; const d = delta(withV, without); const rs1 = resoSum(r1); const rs0 = resoSum(rNo);
  for (const k of Object.keys(T.CAPS)) near(d[k], (v.fx[k] || 0) + (rs1[k] || 0) - (rs0[k] || 0), `6. ${v.name}: hiệu ứng ${k} tính ĐÚNG 1 lần (biến dị + cộng hưởng phụ thuộc)`);
  const src = T.bundle(r1).sources.filter((s) => s.name === v.name); ok(src.length === 1, `6. ${v.name}: xuất hiện đúng 1 nguồn trong bundle`);
  // không thể biến dị lần 2
  ok(TO.evolveTheChat(id).ok === false, `6. ${v.name}: đã biến dị thì không tiến hóa thêm`);
}
// =====================================================================  8a. THẤT BẠI BIẾN DỊ / CHUYỂN HÓA TỪ BIẾN DỊ CŨ
{
  const id = mk({ tc: 4, lc: 5, roots: ['Quang'], realm: 12, tcPity: 0 }); const r0 = row(id);
  Q = [0.999]; const f = TO.evolveTheChat(id, 'tuLoi'); const r1 = row(id);
  ok(f.ok && f.success === false && r1.the_chat_bien_di === '' && r1.the_chat_pity === 1, '8. Biến Dị thất bại: không nhận gì, vận may +1');
  ok(r0.linh_thach - r1.linh_thach === T.TC_EVOLVE.thach && r0.bao_the_chat - r1.bao_the_chat === Math.ceil(T.TC_EVOLVE.bao / 2) && r1.truyen_thua === r0.truyen_thua, '8. thất bại: mất Linh Thạch + nửa Thiên Bảo, GIỮ Truyền Thừa');
  const rate1 = TO.nextStep(r1, 'tc').rate; ok(rate1 > TO.nextStep(r0, 'tc').rate && rate1 <= T.TC_EVOLVE.pityCap + 1e-9, '8. tỉ lệ tăng theo vận may, có trần');
  Q = [0, 0.0]; const s = TO.evolveTheChat(id); ok(s.ok && s.success && row(id).the_chat_pity === 0, '8. thành công: vận may về 0');
  // chuyển hóa từ biến dị cũ
  const old = mk({ tc: 4, lc: 5, roots: ['Quang'], realm: 12, variant: 'Thái Sơ Đạo Thể' }); const o0 = row(old); const c2 = TO.evolveCost(true);
  ok(c2.bao === 2 * T.TC_EVOLVE.bao && c2.thach === 2 * T.TC_EVOLVE.thach, '8. chuyển hóa tốn gấp đôi');
  ok(TO.evolveTheChat(old, 'cu1').ok === false && row(old).linh_thach === o0.linh_thach, '8. không thể "chuyển hóa" sang biến dị cổ (không mất gì)');
  Q = [0.999]; const fo = TO.evolveTheChat(old, 'tuLoi'); ok(fo.ok && fo.success === false && row(old).the_chat_bien_di === 'Thái Sơ Đạo Thể', '8. chuyển hóa thất bại: GIỮ biến dị cũ');
  const pool = T.eligibleVariants(row(old)).filter((v) => !v.legacy); const tot = pool.reduce((a, x) => a + x.weight * (x.id === 'tuLoi' ? 6 : 1), 0); let cum = 0; for (const x of pool) { if (x.id === 'tuLoi') break; cum += x.weight; }
  Q = [0, (cum + 3 * pool.find((x) => x.id === 'tuLoi').weight) / tot]; const so = TO.evolveTheChat(old, 'tuLoi'); ok(so.ok && so.success && row(old).the_chat_bien_di === 'Tử Lôi Bá Thể', '8. chuyển hóa thành công: thay biến dị cũ bằng biến dị mới');
  ok(o0.linh_thach - row(old).linh_thach >= c2.thach, '8. chuyển hóa trừ đúng chi phí ×2');
  // phân phối trọng số: Hiếm ≫ Tối Thượng
  const p4 = T.eligibleVariants(row(mk({ tc: 7, lc: 8, roots: ['Hỗn Độn'], realm: 12 }))); const cnt = {}; for (let i = 0; i < 20000; i++) { const v = TO.pickVariant(p4, '', realRandom()); cnt[v.id] = (cnt[v.id] || 0) + 1; }
  ok((cnt.vanDao || 0) < (cnt.cu1 || 1), '8. độ hiếm Tối Thượng thấp hơn biến dị cổ'); ok(p4.some((v) => v.id === 'vanDao'), '8. Vô Cực + Lần III đủ điều kiện Vạn Đạo Chí Tôn');
}
// =====================================================================  7. MỞ KHÓA 20 ĐẠO CĂN
const PRE = { thanhmoc: [], vansinh: ['thanhmoc'], vandaoquy: ['hugioi', 'nguyenso'], chicao: ['hugioi', 'nguyenso'] };
for (const d of DAO) {
  const st = stateFor(d.cond, { dao: PRE[d.id] || [], evo: d.cond.evo ? evoName('Hỗn Độn') : '' }); if (d.cond.evo) st.roots = ['Hỗn Độn'];
  if (d.id === 'vandaoquy') st.lc = 8;
  const id = mk(st); const r0 = row(id); const chk = T.checkDao(r0, d.id); ok(chk.ok, `7. ${d.name}: trạng thái dựng đủ điều kiện\n${chk.lines.filter((l) => !l.ok).map((l) => l.text).join(' | ')}`);
  // thiếu 1 điều kiện ⇒ từ chối & không mất gì (thử hạ độ tinh khiết)
  const low = mk({ ...st, purity: 1 }); const rl = row(low); const rr = TO.unlockDao(low, d.id); ok(rr.ok === false && row(low).linh_thach === rl.linh_thach && row(low).dao_can === rl.dao_can, `7. ${d.name}: thiếu điều kiện ⇒ từ chối, không mất gì`);
  const c = T.DAO_COST[d.grade]; Q = [0]; const out = TO.unlockDao(id, d.id); ok(out.ok && out.success, `7. ${d.name}: khai mở thành công`);
  const r1 = row(id); ok(T.profile(r1).lc.dao.includes(d.id) && r1.dao_can.split(',').includes(d.id), `7. ${d.name}: ghi vào DB + hồ sơ`);
  ok(r0.linh_thach - r1.linh_thach === c.thach && r0.bao_linh_can - r1.bao_linh_can === c.bao && r0.truyen_thua - r1.truyen_thua === c.truyen, `7. ${d.name}: trừ đúng chi phí hạng ${d.grade}`);
  const rN = { ...r1, dao_can: (PRE[d.id] || []).join(',') }; const dl = delta(T.bundle(r1).raw, T.bundle(rN).raw); const pS = T.purityScale(T.profile(r1).lc.purity); const q1 = resoSum(r1); const q0 = resoSum(rN);
  for (const k of Object.keys(T.CAPS)) near(dl[k], (d.fx[k] || 0) * pS + (q1[k] || 0) - (q0[k] || 0), `7. ${d.name}: hiệu ứng ${k} tính ĐÚNG 1 lần (× độ tinh khiết + cộng hưởng phụ thuộc)`);
  ok(TO.unlockDao(id, d.id).ok === false, `7. ${d.name}: không khai mở trùng`);
  ok(T.bundle(r1).sources.filter((s) => s.kind === 'Đạo Căn' && s.name === d.name).length === 1, `7. ${d.name}: đúng 1 nguồn`);
  // người xem được thông tin & cách mở khoá
  const emb = V.detail('lc', r1, d); const js = JSON.stringify(emb.toJSON ? emb.toJSON() : emb); ok(js.includes(d.name) && /Điều kiện/.test(js) && js.length < 6000, `7. ${d.name}: giao diện chi tiết hiển thị điều kiện`);
}
// 7b. thất bại / xung đột / giới hạn ô / không đổi Linh Căn gốc
{
  const st = stateFor(DAO[0].cond, { roots: ['Hỏa'] }); const id = mk(st); const r0 = row(id); Q = [0.999]; const f = TO.unlockDao(id, 'phanthien'); const r1 = row(id);
  ok(f.ok && f.success === false && r1.dao_can === '' && r1.dao_can_pity === 1, '7b. khai mở thất bại: không nhận Đạo Căn, vận may +1');
  ok(r0.linh_thach - r1.linh_thach === T.DAO_COST.A.thach && r0.bao_linh_can - r1.bao_linh_can === Math.ceil(T.DAO_COST.A.bao / 2) && r1.truyen_thua === r0.truyen_thua, '7b. thất bại: mất Linh Thạch + nửa Thiên Bảo, giữ Truyền Thừa');
  ok(r1.linh_can === r0.linh_can && r1.linh_can_hanh === r0.linh_can_hanh && r1.linh_can_purity === r0.linh_can_purity && r1.linh_can_tienhoa === r0.linh_can_tienhoa, '7b. Linh Căn gốc (phẩm cấp/hành/độ tinh khiết/tiến hóa) KHÔNG đổi');
  // xung đột
  const c = mk({ ...stateFor(T.DAO_BY_ID.cuuuhanminh.cond, { roots: ['Hỏa', 'Thủy'] }), dao: ['phanthien'] }); const rc = row(c);
  ok(T.checkDao(rc, 'cuuuhanminh').ok === false && TO.unlockDao(c, 'cuuuhanminh').ok === false && row(c).linh_thach === rc.linh_thach, '7b. Phần Thiên ⟂ Cửu U Hàn Minh: bị chặn, không mất gì');
  ok(T.checkDao(rc, 'cuuuhanminh').conflict.includes('phanthien'), '7b. báo rõ xung đột');
  // đầy ô
  const full = mk({ ...stateFor(T.DAO_BY_ID.thaicuc.cond, { lc: 8 }), roots: ['Thủy', 'Hỏa', 'Hỗn Độn'], dao: ['phanthien', 'hauthonguyen', 'chuthien', 'hukhong'].slice(0, 4) });
  ok(T.checkDao(row(full), 'thaicuc').ok === false, '7b. đầy 4 ô Đạo Căn ⇒ không mở thêm');
  // dữ liệu hỏng: id lạ / trùng / quá nhiều
  const bad = mk({}); D.run("UPDATE cultivators SET dao_can = 'xxx,phanthien,phanthien,thanhmoc,vansinh,hukhong,tuenguyet' WHERE user_id = ?", bad); const pb = T.profile(row(bad));
  ok(pb.lc.dao.join() === 'phanthien,thanhmoc,vansinh,hukhong', '7b. dữ liệu hỏng: bỏ id lạ/trùng, tối đa 4 ô');
  // lỗi giữa chừng: thiếu tài nguyên ⇒ không mất gì
  const poor = mk(st); D.run('UPDATE cultivators SET linh_thach = 100 WHERE user_id = ?', poor); const rp = row(poor); const po = TO.unlockDao(poor, 'phanthien'); ok(po.ok === false && row(poor).linh_thach === 100 && row(poor).bao_linh_can === rp.bao_linh_can, '7b. thiếu Linh Thạch: từ chối, không mất tài nguyên');
}
// =====================================================================  9. 10 CỘNG HƯỞNG  /  10. THIẾU ĐIỀU KIỆN
function resoState(r) {
  const P = r.parts; let st = { tc: 0, lc: 0, roots: ['Thổ'], awaken: 0, purity: 100, dao: [], variant: '', realm: 12 };
  if (P.variant) { const v = T.variantById(P.variant); st = { ...st, tc: v.cond.tcMin, variant: v.name, lc: Math.max(v.cond.lcMin || 0, st.lc) }; }
  if (P.dao) st.dao = P.dao.slice();
  if (P.el) st.roots = [P.el[0]];
  st.awaken = Math.max(P.awaken || 0, st.dao.length ? 3 : 0, 1);
  return st;
}
for (const r of RESO) {
  const st = resoState(r); const id = mk(st); const rw = row(id); const act = T.activeResonances(rw).map((x) => x.id);
  ok(act.includes(r.id), `9. ${r.name}: kích hoạt khi ĐỦ điều kiện`);
  const b = T.bundle(rw); ok(b.sources.filter((s) => s.kind === 'Cộng hưởng' && s.name === r.name).length === 1, `9. ${r.name}: đúng 1 nguồn hiệu ứng`);
  // hiệu ứng riêng: chênh lệch khi phá 1 thành phần đúng bằng r.fx ± phần của thành phần bị phá  ⇒ kiểm riêng bằng cách so sánh nguồn
  const srcFx = b.sources.find((s) => s.name === r.name).fx; for (const k of Object.keys(r.fx)) near(srcFx[k], r.fx[k], `9. ${r.name}: hiệu ứng ${k} đúng dữ liệu`);
  ok(Object.keys(r.fx).some((k) => !Object.keys(T.THECHAT_TALENTS.reduce((a, t) => ({ ...a, ...t.fx(1, { realm: 0 }) }), {})).includes(k)) || Object.keys(r.fx).length >= 4, `9. ${r.name}: có hiệu ứng riêng (không chỉ cộng lại cũ)`);
  // nhất quán: raw == tổng mọi nguồn (mỗi hiệu ứng đúng 1 lần)
  for (const k of Object.keys(T.CAPS)) near(b.raw[k] || 0, b.sources.reduce((s, x) => s + (x.fx[k] || 0), 0), `9. ${r.name}: raw[${k}] = Σ nguồn`);
  // thông báo mở khoá 1 lần
  const m1 = TO.announce(id, rw); ok(m1.includes(r.name), `9. ${r.name}: có thông báo mở khoá lần đầu`); const m2 = TO.announce(id, row(id)); ok(!m2.includes(r.name), `9. ${r.name}: không thông báo lại khi tải lại hồ sơ`);
  // hiển thị trạng thái trong hồ sơ
  const emb = V.theChat(rw); const js = JSON.stringify(emb.toJSON ? emb.toJSON() : emb); ok(js.includes(r.name), `9. ${r.name}: hiện trong hồ sơ Thể Chất`);
  // 10. thiếu 1 thành phần ⇒ không kích hoạt
  const P = r.parts; const brk = [];
  if (P.variant) brk.push({ ...st, variant: T.VARIANTS.find((v) => v.legacy).name, tc: 3 });
  for (const dd of P.dao || []) brk.push({ ...st, dao: st.dao.filter((x) => x !== dd) });
  if (P.el) brk.push({ ...st, roots: [['Kim', 'Thổ', 'Thủy'].find((e) => !P.el.includes(e))] });
  if (P.awaken) brk.push({ ...st, awaken: P.awaken - 1 });
  ok(brk.length >= 1, `10. ${r.name}: có kịch bản thiếu`);
  for (const [i, s2] of brk.entries()) { const i2 = mk(s2); const st2 = T.resonanceStatus(row(i2)).find((x) => x.r.id === r.id); ok(!st2.active && st2.missing.length >= 1, `10. ${r.name}: thiếu thành phần #${i + 1} ⇒ KHÔNG kích hoạt, báo điều kiện thiếu`); ok(!T.bundle(row(i2)).sources.some((s) => s.name === r.name), `10. ${r.name}: thiếu #${i + 1} ⇒ không có hiệu ứng`); }
}
// 10b. thành phần đơn lẻ
{
  ok(!T.activeResonances(row(mk({ tc: 3, lc: 7, roots: ['Hủy Diệt'], awaken: 3 }))).some((x) => x.id === 'huyetngucTula'), '10. chỉ có Linh Căn Hủy Diệt (không có Tu La Chiến Thể) ⇒ không kích hoạt');
  ok(!T.activeResonances(row(mk({ tc: 3, lc: 0, roots: ['Kim'], variant: 'Tu La Chiến Thể', awaken: 3 }))).some((x) => x.id === 'huyetngucTula'), '10. chỉ có Tu La Chiến Thể (không có hành Hủy Diệt) ⇒ không kích hoạt');
  ok(!T.activeResonances(row(mk({ lc: 8, roots: ['Hỗn Độn'], dao: ['thanhmoc'] }))).some((x) => x.id === 'vanCoTruongSinh'), '10. chỉ có Thanh Mộc (thiếu Vạn Sinh) ⇒ không kích hoạt');
  ok(!T.activeResonances(row(mk({ lc: 8, roots: ['Hỗn Độn'], dao: ['nguyenso'] }))).some((x) => x.id === 'hongMongNguyenThuy'), '10. chỉ có Nguyên Sơ Đạo Căn (thiếu Nguyên Sơ Thánh Thể) ⇒ không kích hoạt');
  // đủ thành phần nhưng chưa thức tỉnh
  ok(!T.activeResonances(row(mk({ tc: 3, lc: 7, roots: ['Hủy Diệt'], variant: 'Tu La Chiến Thể', awaken: 1 }))).some((x) => x.id === 'huyetngucTula'), '10. thiếu thức tỉnh Lần II ⇒ không kích hoạt');
}
// =====================================================================  11. TÍNH LẠI NHIỀU LẦN / TẢI LẠI HỒ SƠ
{
  const r = RESO[6]; const id = mk(resoState(r)); const snaps = [];
  for (let i = 0; i < 6; i++) { const rw = row(id); T.profile(rw); snaps.push(JSON.stringify(Object.keys(T.CAPS).map((k) => T.bundle(rw)[k]))); TO.ensure(id); }
  ok(new Set(snaps).size === 1, '11. tính hiệu ứng lặp lại 6 lần (tải lại hồ sơ) cho kết quả y hệt — không cộng dồn');
  const rw = row(id); const a1 = Cu.effectiveAtk(rw); for (let i = 0; i < 4; i++) { TO.ensure(id); TO.migrateAll(); } ok(Cu.effectiveAtk(row(id)) === a1, '11. effectiveAtk không đổi sau ensure/migrateAll lặp lại');
  const before = D.get('SELECT atk, def_, hp FROM cultivators WHERE user_id = ?', id); T.bundle(row(id)); const after = D.get('SELECT atk, def_, hp FROM cultivators WHERE user_id = ?', id);
  ok(JSON.stringify(before) === JSON.stringify(after), '11. hiệu ứng KHÔNG được ghi cứng vào chỉ số trong DB (luôn tính lại từ trạng thái)');
  TO.announce(id, row(id)); const seen = D.all('SELECT key FROM talent225_seen WHERE user_id = ?', id); TO.announce(id, row(id)); TO.announce(id, row(id)); ok(D.all('SELECT key FROM talent225_seen WHERE user_id = ?', id).length === seen.length, '11. nhật ký thông báo không phình khi tải lại');
  const sd = TO.seedResonances(); const sd2 = TO.seedResonances(); ok(sd2.skipped === true, '11. seed cộng hưởng chỉ chạy 1 lần'); void sd;
}
// =====================================================================  12. ADMIN ĐỔI TƯ CHẤT
{
  const id = mk({ tc: 1, lc: 1, roots: ['Kim'], variant: 'Thiên Sát Chiến Thể', dao: ['phanthien'] }); const orig = row(id);
  const g = AT.give(id, 'the_chat', 'Hồng Mông Đạo Thể', 'adm', 'tula'); ok(g.ok && row(id).the_chat === 'Hồng Mông Đạo Thể' && row(id).the_chat_bien_di === 'Tu La Chiến Thể' && row(id).the_chat_stage === 4, '12. admin tặng Thể Chất kèm Biến Dị mới');
  const bad = AT.give(id, 'the_chat', 'Hồng Mông Đạo Thể', 'adm', 'khongtontai'); ok(bad.ok === false, '12. admin gõ sai biến dị ⇒ từ chối, không đổi gì');
  const g2 = AT.give(id, 'linh_can', 'Tiên Linh Căn', 'adm', 'hukhong,tuenguyet'); ok(g2.ok && row(id).dao_can === 'hukhong,tuenguyet', '12. admin tặng Linh Căn kèm 2 Đạo Căn');
  ok(AT.give(id, 'linh_can', 'Tiên Linh Căn', 'adm', 'phanthien,cuuuhanminh').ok === false && row(id).dao_can === 'hukhong,tuenguyet', '12. admin không tặng được cặp xung đột');
  ok(AT.give(id, 'linh_can', 'Tiên Linh Căn', 'adm', 'a,b,c,d,e').ok === false, '12. admin không vượt số ô');
  const rv = AT.revoke(id, ['the_chat', 'linh_can'], 'adm'); ok(rv.restored.length === 2, '12. thu hồi 2 mục');
  const back = row(id); ok(back.the_chat === orig.the_chat && back.the_chat_bien_di === 'Thiên Sát Chiến Thể' && back.dao_can === 'phanthien' && back.linh_can === orig.linh_can, '12. thu hồi khôi phục NGUYÊN VẸN Biến Dị cũ + Đạo Căn cũ');
  const rr = AT.reroll(id, 'the_chat', 'adm'); ok(rr.ok && row(id).the_chat_bien_di === '' && row(id).the_chat_tier === row(id).the_chat, '12. roll lại Thể Chất: hồ sơ đặt lại sạch'); const rl = AT.reroll(id, 'linh_can', 'adm'); ok(rl.ok && row(id).dao_can === '' && row(id).dao_can_pity === 0, '12. roll lại Linh Căn: xoá Đạo Căn');
  AT.revoke(id, ['the_chat', 'linh_can'], 'adm');
}
// =====================================================================  13. CAPS / KHÔNG ÂM VÔ HẠN / FUZZ
{
  const LO = (k) => (k === 'regen' ? -0.5 : -0.1); let worst = {};
  const check = (rw, tag) => { const b = T.bundle(rw); for (const k of Object.keys(T.CAPS)) { ok(Number.isFinite(b[k]) && b[k] >= LO(k) - 1e-12 && b[k] <= T.CAPS[k] + 1e-12, `13. ${tag}: ${k}=${b[k]} trong [${LO(k)}, ${T.CAPS[k]}]`); worst[k] = Math.max(worst[k] || 0, b[k]); const sum = b.sources.reduce((s, x) => s + (x.fx[k] || 0), 0); ok(Math.abs((b.raw[k] || 0) - sum) < 1e-9, `13. ${tag}: raw[${k}] khớp Σ nguồn (mỗi hiệu ứng đúng 1 lần)`); } };
  // trường hợp cực đại: Vô Cực + Vạn Đạo Chí Tôn + Hỗn Độn + 4 Đạo Căn mạnh + cộng hưởng
  const mx = mk({ tc: 7, lc: 8, roots: ['Hỗn Độn'], variant: 'Vạn Đạo Chí Tôn Thể', evo: evoName('Hỗn Độn'), dao: ['nguyenso', 'hugioi', 'thiendien', 'vandaoquy'], awaken: 3, purity: 100 }); check(row(mx), 'cực đại');
  ok(T.bundle(row(mx)).atk <= T.CAPS.atk && T.bundle(row(mx)).tu <= T.CAPS.tu, '13. công/tu luyện không vượt trần ở tổ hợp mạnh nhất');
  // âm: Phần Thiên + Tịch Diệt + Hậu Thổ... không âm vượt -0.10 (regen -0.5)
  const neg = mk({ tc: 2, lc: 5, roots: ['Hỏa'], variant: 'Tu La Chiến Thể', dao: ['phanthien', 'tichdiet', 'vothan'.length ? 'hukhong' : '', 'hauthonguyen'], awaken: 3 }); check(row(neg), 'nhiều hiệu ứng âm');
  // fuzz
  const rnd = (a) => a[Math.floor(realRandom() * a.length)]; const dids = DAO.map((d) => d.id); const vars = T.VARIANTS.map((v) => v.name);
  for (let i = 0; i < 400; i++) {
    const roots = [...new Set(Array.from({ length: 1 + Math.floor(realRandom() * 3) }, () => rnd(T.ALL_ELEMENTS)))]; const dao = [...new Set(Array.from({ length: Math.floor(realRandom() * 5) }, () => rnd(dids)))];
    const idr = mk({ tc: Math.floor(realRandom() * 8), lc: Math.floor(realRandom() * 9), roots, purity: 1 + Math.floor(realRandom() * 100), awaken: Math.floor(realRandom() * 4), stage: Math.floor(realRandom() * 5), variant: rnd(vars), dao, evo: realRandom() < 0.5 ? evoName(rnd(T.ALL_ELEMENTS)) : '' });
    const rw = row(idr); const b = T.bundle(rw); for (const k of Object.keys(T.CAPS)) { if (!(b[k] >= LO(k) - 1e-12 && b[k] <= T.CAPS[k] + 1e-12)) assert.fail(`fuzz ${i}: ${k}=${b[k]}`); const sum = b.sources.reduce((s, x) => s + (x.fx[k] || 0), 0); if (Math.abs((b.raw[k] || 0) - sum) > 1e-9) assert.fail(`fuzz ${i}: raw lệch nguồn ${k}`); } n += 1;
    ok(S21.snapshot(rw).check.ok, `13. fuzz ${i}: snapshot chỉ số khớp công thức gameplay (không double-count)`);
  }
  ok(worst.atk <= 0.15 && worst.tu <= 0.35 && worst.hp <= 0.15, '13. fuzz 400 trạng thái: mọi hiệu ứng nằm dưới trần');
}
// =====================================================================  14. PvP / BÍ CẢNH / BOSS / LÔI KIẾP / CHỈ SỐ
{
  const base = { tc: 5, lc: 7, roots: ['Kim'], realm: 12 };
  const big = (i) => { D.run('UPDATE cultivators SET atk = 100000, def_ = 100000, hp = 100000 WHERE user_id = ?', i); return i; };
  const plain = row(big(mk(base))); const tula = row(big(mk({ ...base, variant: 'Tu La Chiến Thể' })));
  const ratio = Cu.effectiveAtk(tula) / Cu.effectiveAtk(plain); ok(ratio > 1.06 && ratio < 1.09, `14. chỉ số: công kích hiệu dụng tăng ~7% nhờ Tu La Chiến Thể (×${ratio.toFixed(4)})`);
  ok(Cu.effectiveDef(tula) <= Cu.effectiveDef(plain), '14. chỉ số: phòng ngự không tăng (đánh đổi −2%)');
  ok(S21.snapshot(tula).check.ok && S21.snapshot(tula).atk === Cu.effectiveAtk(tula), '14. stat21.snapshot khớp Cu.effectiveAtk (không lệch/double-count)');
  const bh = row(mk({ tc: 3, lc: 0, roots: ['Kim'], variant: 'Bạch Hổ Sát Thể' })); ok(T.combatMods(bh).pierce >= 0.08 - 1e-9, '14. Đấu Pháp: Bạch Hổ Sát Thể → Xuyên giáp vào combatMods');
  const vo = row(mk({ tc: 3, lc: 0, roots: ['Phong'], variant: 'Vô Ảnh Linh Thể' })); ok(T.combatMods(vo).dodge > T.combatMods(row(mk({ tc: 3, lc: 0, roots: ['Phong'] }))).dodge + 0.04, '14. Đấu Pháp: Vô Ảnh → né tránh tăng');
  const c21 = require('../src/game/combat21'); ok(typeof c21 === 'object', '14. combat21 nạp được (dùng T.combatMods/T.bundle)');
  // Bí Cảnh: thu hoạch & Linh Thạch
  const th = row(mk({ tc: 6, lc: 7, roots: ['Không Gian'], variant: 'Thái Hư Đạo Thể', stage: 4 })); ok(TO.lootMultOf(th) > 1.07 && T.bundle(th).thach >= 0.12 - 1e-9, '14. Bí Cảnh: Thái Hư Đạo Thể → thu hoạch + Linh Thạch Bí Cảnh tăng');
  const bcSrc = fs.readFileSync(path.join(root, 'src/game/bicanh.js'), 'utf8') + fs.readFileSync(path.join(root, 'src/game/bicanh19.js'), 'utf8'); ok(/bundle\(row\)\.thach|bundle\(row\)\)?\.thach/.test(bcSrc.replace(/\s+/g, '')) || /\.thach/.test(bcSrc), '14. mã Bí Cảnh đọc khoá thach/loot từ bundle');
  // Lôi Kiếp thật: 9 đạo lôi, không Linh Phù, ép Math.random để xem né/giảm sát thương
  const DP = require('../src/game/dotpha');
  const mkK = (variant) => { const id = mk({ tc: 4, lc: 0, roots: ['Kim'], variant, realm: 12 }); D.run('UPDATE cultivators SET linh_phu = 0, tien_phu = 0 WHERE user_id = ?', id); const r = row(id); D.run('UPDATE cultivators SET cur_hp = ? WHERE user_id = ?', Cu.effectiveMaxHp(r), id); return id; };
  const idA = mkK(''); const idB = mkK('Tử Lôi Bá Thể'); const rA = row(idA); const rB = row(idB);
  const dodgeRate = Math.min(0.88, K.CUULOIKIEP_DODGE_BASE + (rA.ngo_tinh + 0) * 0.01); const bB = T.bundle(rB); ok(bB.kiepDodge >= 0.05 - 1e-9 && bB.kiepDmg >= 0.25 - 1e-9, '14. Lôi Kiếp: Tử Lôi Bá Thể có kiepDmg/kiepDodge trong bundle');
  const seq = () => { Math.random = (() => { let c = 0; return () => { c += 1; return c % 2 === 1 ? dodgeRate + bB.kiepDodge / 2 : 0.5; }; })(); };
  seq(); const [, logA] = DP.resolveCuuLoiKiep(idA, row(idA)); seq(); const [, logB] = DP.resolveCuuLoiKiep(idB, row(idB)); Math.random = (() => realRandom)() && ((() => (Q.length ? Q.shift() : realRandom())));
  const hit = (log) => (log.match(/trúng đòn/g) || []).length; const lost = (log) => (log.split('\n').filter((l) => /mất [\d.,]+ Sinh Mệnh/.test(l)).length);
  ok(hit(logB) < hit(logA) || hit(logA) === 0, `14. Lôi Kiếp thật: Tử Lôi Bá Thể né nhiều đạo hơn (trúng ${hit(logA)} → ${hit(logB)})`); void lost;
  // Boss: hệ nguyên tố & chỉ số
  ok(T.bossElemMult(plain, 5) > 0, '14. Boss: bossElemMult vẫn hoạt động'); ok(require('../src/game/boss'), '14. boss nạp được');
  // Đột phá: bt
  const dpA = T.bundle(row(mk({ tc: 4, lc: 8, roots: ['Hỗn Độn'], dao: ['thienmenh'], awaken: 3 }))).bt; const dpB = T.bundle(row(mk({ tc: 4, lc: 8, roots: ['Hỗn Độn'], awaken: 3 }))).bt; ok(dpA > dpB, '14. Đột phá: Thiên Mệnh Đạo Căn tăng tỉ lệ đột phá (bundle.bt → dotpha/ascension)');
  // Tu luyện: tu
  const tuA = T.bundle(row(mk({ tc: 6, lc: 8, roots: ['Hỗn Độn'], variant: 'Vĩnh Hằng Tiên Thể' }))).tu; const tuB = T.bundle(row(mk({ tc: 6, lc: 8, roots: ['Hỗn Độn'] }))).tu; ok(tuA - tuB >= 0.07 - 1e-9, '14. Tu luyện: Vĩnh Hằng Tiên Thể tăng tu (bundle.tu → actionsBasic)');
  const abs = T.absorbMult(row(mk({ tc: 4, lc: 8, roots: ['Hỗn Độn'], dao: ['thiendien'] }))); ok(abs > T.absorbMult(row(mk({ tc: 4, lc: 8, roots: ['Hỗn Độn'] }))), '14. Hấp thu: Thiên Diễn Đạo Căn tăng hấp thu (absorbMult)');
}
// =====================================================================  15. DB MIGRATION & GIỮ DỮ LIỆU
{
  const dbDir = path.dirname(D.DB_PATH);
  const keep = [mk({ tc: 5, lc: 6, roots: ['Lôi'], variant: 'Không Gian Đạo Thể', evo: evoName('Lôi'), awaken: 2, purity: 66 }), mk({ tc: 1, lc: 2, roots: ['Kim', 'Mộc', 'Thủy'] })];
  const snapBefore = D.all(`SELECT user_id, the_chat, linh_can, the_chat_tier, the_chat_stage, the_chat_prog, the_chat_bien_di, the_chat_pity, linh_can_tier, linh_can_hanh, linh_can_purity, linh_can_awaken, linh_can_prog, linh_can_tienhoa, linh_can_pity, linh_thach, realm_index, tu_vi FROM cultivators WHERE user_id IN (?, ?)`, ...keep);
  D.run('DROP TABLE IF EXISTS talent225_seen'); D.db().exec('ALTER TABLE cultivators DROP COLUMN dao_can'); D.db().exec('ALTER TABLE cultivators DROP COLUMN dao_can_pity');   // giả lập DB v22.4.5
  ok(!D.all('PRAGMA table_info(cultivators)').some((c) => c.name === 'dao_can'), '15. giả lập DB cũ (chưa có cột Đạo Căn)');
  D.migrate();
  const cols = D.all('PRAGMA table_info(cultivators)').map((c) => c.name); ok(cols.includes('dao_can') && cols.includes('dao_can_pity'), '15. migration thêm cột dao_can, dao_can_pity');
  const snapAfter = D.all(`SELECT user_id, the_chat, linh_can, the_chat_tier, the_chat_stage, the_chat_prog, the_chat_bien_di, the_chat_pity, linh_can_tier, linh_can_hanh, linh_can_purity, linh_can_awaken, linh_can_prog, linh_can_tienhoa, linh_can_pity, linh_thach, realm_index, tu_vi FROM cultivators WHERE user_id IN (?, ?)`, ...keep);
  ok(JSON.stringify(snapBefore) === JSON.stringify(snapAfter), '15. dữ liệu người chơi cũ KHÔNG đổi sau migration (Biến Dị/Tiến hóa/Thức tỉnh/Linh Thạch…)');
  ok(D.all('SELECT dao_can, dao_can_pity FROM cultivators WHERE user_id = ?', keep[0]).every((r) => r.dao_can === '' && r.dao_can_pity === 0), '15. cột mới có mặc định an toàn');
  ok(D.get("SELECT name FROM sqlite_master WHERE name = 'talent225_seen'"), '15. bảng talent225_seen được tạo');
  const bk = fs.existsSync(path.join(dbDir, 'db_backups')) ? fs.readdirSync(path.join(dbDir, 'db_backups')).filter((f) => /PRE_V22_5_0/.test(f)) : [];
  ok(bk.length >= 1 && fs.statSync(path.join(dbDir, 'db_backups', bk[0])).size > 1000, `15. có bản sao lưu trước migration (${bk[0]})`);
  D.migrate(); ok(JSON.stringify(D.all(`SELECT user_id, the_chat_bien_di, linh_can_tienhoa FROM cultivators WHERE user_id IN (?, ?)`, ...keep)) === JSON.stringify(snapAfter.map((x) => ({ user_id: x.user_id, the_chat_bien_di: x.the_chat_bien_di, linh_can_tienhoa: x.linh_can_tienhoa }))), '15. chạy migration lần 2 không đổi gì (idempotent)');
  // phục hồi từ sao lưu: mở bản sao, dữ liệu còn đủ
  const { DatabaseSync } = require('node:sqlite'); const bdb = new DatabaseSync(path.join(dbDir, 'db_backups', bk[0]), { readOnly: true }); const brow = bdb.prepare('SELECT the_chat_bien_di, linh_can_tienhoa FROM cultivators WHERE user_id = ?').get(keep[0]); bdb.close();
  ok(brow.the_chat_bien_di === 'Không Gian Đạo Thể' && brow.linh_can_tienhoa === evoName('Lôi'), '15. bản sao lưu mở được và chứa đủ dữ liệu cũ (khôi phục được)');
  // cột mới dùng được ngay
  Cu.updateCultivator(keep[1], { dao_can: 'thanhmoc', dao_can_pity: 2 }); ok(row(keep[1]).dao_can === 'thanhmoc', '15. ghi/đọc cột mới sau migration');
}
// =====================================================================  GIAO DIỆN / LỆNH / HƯỚNG DẪN
{
  const id = mk({ tc: 7, lc: 8, roots: ['Hỗn Độn'], variant: 'Vạn Đạo Chí Tôn Thể', evo: evoName('Hỗn Độn'), dao: ['nguyenso', 'hugioi', 'thiendien', 'vandaoquy'] }); const rw = row(id);
  const size = (e) => { const j = e.toJSON ? e.toJSON() : e; const fl = j.fields || []; let t = (j.title || '').length + (j.description || '').length + (j.footer ? (j.footer.text || '').length : 0) + (j.author ? (j.author.name || '').length : 0); for (const f of fl) { ok(f.name.length <= 256 && f.value.length <= 1024 && f.value.length > 0, `UI: field "${f.name.slice(0, 30)}" ≤1024`); t += f.name.length + f.value.length; } ok(fl.length <= 25, 'UI: ≤25 field'); return t; };
  for (const [nm, e] of [['theChat', V.theChat(rw)], ['linhCan', V.linhCan(rw)], ['catalogTc', V.catalog('tc', rw)], ['catalogLc', V.catalog('lc', rw)], ['detailTc', V.detail('tc', rw, T.variantById('vanDao'))], ['detailLc', V.detail('lc', rw, T.DAO_BY_ID.chicao)]]) ok(size(e) <= 6000, `UI: ${nm} ≤ 6000 ký tự`);
  const cat = JSON.stringify(V.catalog('tc', rw).toJSON ? V.catalog('tc', rw).toJSON() : V.catalog('tc', rw)); for (const v of TCN) ok(cat.includes(v.name), `UI: danh mục liệt kê ${v.name}`);
  const cat2 = JSON.stringify(V.catalog('lc', rw).toJSON ? V.catalog('lc', rw).toJSON() : V.catalog('lc', rw)); for (const d of DAO) ok(cat2.includes(d.name), `UI: danh mục liệt kê ${d.name}`); for (const r of RESO) ok(cat2.includes(r.name), `UI: danh mục liệt kê cộng hưởng ${r.name}`);
  const lcv = JSON.stringify(V.linhCan(rw).toJSON ? V.linhCan(rw).toJSON() : V.linhCan(rw)); ok(lcv.includes('Đạo Căn (4/4)') && lcv.includes('Nguyên Sơ Đạo Căn'), 'UI: hồ sơ Linh Căn hiện Đạo Căn đang có + hiệu ứng');
  ok(V.resolveTarget('tc', 'Tu La Chiến Thể').id === 'tula' && V.resolveTarget('lc', 'phanthien').name === 'Phần Thiên Căn' && V.resolveTarget('lc', 'zzz') === null, 'UI: resolveTarget nhận id/tên');
  // lệnh thật
  const calls = []; const mkCtx = (uid, args) => ({ user: { id: uid }, args, send: async (x) => { calls.push(x); return x; } });
  const cmdT = reg.get('thechat'); const cmdL = reg.get('linhcan'); ok(cmdT && cmdL, 'lệnh /thechat /linhcan còn');
  const run = async (c, args, uid = id) => { calls.length = 0; await c.run(mkCtx(uid, args)); return calls[0]; };
  (async () => {
    for (const a of ['xem', 'danhmuc', 'chitiet']) { const out = await run(cmdT, { hanh_dong: a, muc_tieu: 'tula' }); ok(out && (out.embeds || []).length >= 1, `lệnh /thechat ${a} chạy`); }
    for (const a of ['xem', 'danhmuc', 'chitiet']) { const out = await run(cmdL, { hanh_dong: a, muc_tieu: 'chicao' }); ok(out && (out.embeds || []).length >= 1, `lệnh /linhcan ${a} chạy`); }
    const bad1 = await run(cmdT, { hanh_dong: 'tienhoa', muc_tieu: 'khongco' }); ok(typeof bad1 === 'string' && /Không tìm thấy/.test(bad1), 'lệnh: mục tiêu sai ⇒ báo lỗi, không trừ gì');
    const bad2 = await run(cmdL, { hanh_dong: 'daocan' }); ok(typeof bad2 === 'string', 'lệnh: /linhcan daocan thiếu mục tiêu ⇒ nhắc');
    const fresh = mk({ tc: 4, lc: 5, roots: ['Quang'], realm: 12 }); Q = [0, 0]; const ev = await run(cmdT, { hanh_dong: 'tienhoa', muc_tieu: 'tuLoi' }, fresh); ok(ev && ev.embeds && ev.embeds.length === 2, 'lệnh: /thechat tienhoa chạy đầy đủ qua giao diện');
    const dc = mk(stateFor(T.DAO_BY_ID.chuthien.cond, { roots: ['Quang'] })); Q = [0]; const o2 = await run(cmdL, { hanh_dong: 'daocan', muc_tieu: 'chuthien' }, dc); ok(o2 && o2.embeds && /Chu Thiên Tinh Đấu/.test(JSON.stringify(o2.embeds.map((e) => (e.toJSON ? e.toJSON() : e)))), 'lệnh: /linhcan daocan mở thật + hiển thị kết quả');
    const slash = [...reg.values()].filter((c) => !c.prefixOnly); ok(slash.length <= 100, `số slash ${slash.length} ≤ 100`);
    // hướng dẫn
    const labels = GT.PAGES.map((p) => p.key); ok(labels.includes('bidi') && labels.includes('daocan') && labels.includes('conghuong') && GT.PAGES.length <= 25, 'hướng dẫn có trang Biến Dị / Đạo Căn / Cộng Hưởng');
    for (const p of GT.PAGES) { const e = GT.pageEmbed(p).toJSON(); ok((e.fields || []).length <= 25 && (e.fields || []).every((f) => f.value.length <= 1024 && f.value.length > 0), `hướng dẫn trang ${p.key} hợp lệ`); const tot = (e.description || '').length + e.fields.reduce((s, f) => s + f.name.length + f.value.length, 0); ok(tot <= 6000, `hướng dẫn trang ${p.key} ≤ 6000 ký tự (${tot})`); }
    const gj = JSON.stringify(GT.PAGES.filter((p) => ['bidi', 'daocan', 'conghuong'].includes(p.key)).map((p) => GT.pageEmbed(p).toJSON())); for (const nm of [...NAMES_TC, ...NAMES_DAO, ...NAMES_RESO]) ok(gj.includes(nm), `hướng dẫn nêu ${nm}`);
    Math.random = realRandom;
    console.log(`\n✅ test_talent225: ${n} kiểm tra PASS`);
  })().catch((e) => { Math.random = realRandom; console.error(e); process.exit(1); });
}
