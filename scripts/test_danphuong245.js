'use strict';
// V22.4.5 — Gỡ hệ thống Đan Phương CŨ (mua/nâng cấp, 9 phẩm cấp, buff dan_phuong_quality, lò đan cũ). Giữ Đan Phương Thất Truyền/Sổ Tay/Tàn Quyển.
process.env.TULUYEN_DB_PATH = require('node:path').join(require('node:os').tmpdir(), `tg_dp245_${Date.now()}.db`);
const assert = require('node:assert'); const fs = require('node:fs'); const path = require('node:path');
const D = require('../src/db'); D.initDb(); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const root = path.join(__dirname, '..');
for (const f of fs.readdirSync(path.join(root, 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
const Cu = require('../src/game/cultivator'); const Inv = require('../src/game/invsvc'); const Cat = require('../src/game/catalog17'); const X = require('../src/game/craft17');
const Dan = require('../src/game/dan'); const K = require('../src/game/constants'); const Learn = require('../src/game/learn20'); const Dan17 = require('../src/game/dan17');
const reg = require('../src/commands/framework').registry; const { C } = Cat; const SH = require('../src/ui/shopViews');
const mk = (id, q = 0) => { Cu.createCultivator(id); D.run('UPDATE cultivators SET realm_index = 9, world_tier = 2, linh_thach = 900000000000, dan_phuong_quality = ? WHERE user_id = ?', q, id); };

// ---- 8. không còn slash /muadanphuong; không menu mua; không hàm/hằng cũ
ok(!reg.get('muadanphuong'), '8. registry không còn lệnh muadanphuong');
const slash = [...reg.values()].filter((c) => !c.prefixOnly); ok(slash.length <= 100, `số slash ${slash.length} ≤ 100`);
ok(!('buyDanPhuong' in Dan) && !('refreshRotatingDanduoc' in Dan) && !('getCurrentDanduocList' in Dan), 'Dan không còn buyDanPhuong / vòng xoay tên đan');
ok(K.DAN_PHUONG === undefined && K._DANDUOC_NAME_PREFIX === undefined, 'constants không còn bảng 9 cấp Đan Phương');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
const srcFiles = walk(path.join(root, 'src')).filter((f) => /\.(js|json)$/.test(f) && !/schema\.js$/.test(f));
const hits = srcFiles.filter((f) => /muadanphuong|buyDanPhuong|phuongQ|DAN_PHUONG\b|refreshRotatingDanduoc|getCurrentDanduocList/.test(fs.readFileSync(f, 'utf8')));
ok(hits.length === 0, `không còn tham chiếu mã cũ: ${hits.join(', ')}`);
const guide = JSON.stringify(require('../src/data/guide.json')) + JSON.stringify(require('../src/data/constants.json').GUIDE_CATEGORIES);
ok(!/muadanphuong|Mua Đan Phương/i.test(guide), '7. hướng dẫn không còn nhắc mua Đan Phương');
ok(/Đan Phương Thất Truyền|Đan Sư/.test(JSON.stringify(require('../src/data/guide.json')) + fs.readFileSync(path.join(root, 'src/ui/nghe20Views.js'), 'utf8')), 'Đan Phương Thất Truyền vẫn có trong UI Sổ Tay');
mk(8001); const row0 = Cu.getCultivator(8001);
const shopTxt = (() => { const v = SH.shopView('8001'); const comps = (v.components ? v.components() : []).map((r) => (r.toJSON ? r.toJSON() : r)); return JSON.stringify(comps); })();
ok(!/danphuong|Đan Phương/i.test(shopTxt), '7. Cửa Hàng không còn menu mua Đan Phương');
ok(JSON.parse(shopTxt).every((r) => r.components.length >= 1) && JSON.parse(shopTxt).length <= 5, 'Cửa Hàng vẫn hợp lệ ≤5 hàng');
// ---- 9. cột DB còn nguyên, không lỗi tham chiếu
ok(D.all('PRAGMA table_info(cultivators)').some((c) => c.name === 'dan_phuong_quality'), '5/9. cột dan_phuong_quality GIỮ trong DB');
ok(row0.dan_phuong_quality === 0 && !!Cu.getCultivator(8001), 'đọc nhân vật không lỗi');

// ---- 1-4. Luyện đan (Đan Sư) không cần Đan Phương cũ; tỉ lệ/phẩm không phụ thuộc dan_phuong_quality
const rr = C.RECIPES.find((x) => x.prof === 'dan' && x.lv === 1 && !x.rare);
mk(8002, 0); mk(8003, 9);
const c0 = X.calc('8002', rr.id); const c9 = X.calc('8003', rr.id);
ok(c0.rate === c9.rate && c0.shift === c9.shift && c0.time === c9.time, `2/3. tỉ lệ & phẩm chất không còn phụ thuộc dan_phuong_quality (rate ${c0.rate}, shift ${c0.shift})`);
const lo = X.calc('8002', rr.id, { boost: false }); const hi = X.calc('8002', rr.id, { boost: true });
ok(hi.rate > lo.rate && hi.shift > lo.shift, '4. buff Boost (kỹ thuật/trợ lực) vẫn hoạt động');
ok(rr.rate >= 1 || (c0.rate >= Math.min(0.98, rr.rate) - 1e-9), 'tỉ lệ ≥ tỉ lệ gốc công thức');
// thành thạo + cấp nghề (surplus) vẫn cộng
D.run("UPDATE prof_state SET level = 5 WHERE user_id = ? AND prof_id = 'dan'", '8002'); X.state('8002', 'dan'); D.run("UPDATE prof_state SET level = 5 WHERE user_id = ? AND prof_id = 'dan'", '8002');
const cl = X.calc('8002', rr.id); ok(rr.rate >= 1 || cl.rate > c0.rate, '4. cấp nghề vẫn tăng tỉ lệ'); ok(cl.shift > c0.shift, '4. cấp nghề vẫn tăng phẩm chất');
// Dị Hỏa
const dh = require('../src/game/dihoa20'); const origFx = dh.fxFor; dh.fxFor = () => ({ succ: 0.07, qup: 0.05 }); const cd = X.calc('8003', rr.id); dh.fxFor = origFx;
ok(cd.rate > c9.rate && cd.shift > c9.shift, '4. buff Dị Hỏa vẫn được cộng vào calc');
// luyện thật: không cần mua gì
for (const [k, q] of Object.entries(rr.ing)) Inv.add(8002, k, q * 3);
D.run("UPDATE prof_state SET level = 4 WHERE user_id = ? AND prof_id = 'dan'", '8002');
const s = X.start('8002', rr.id, 1); ok(s.ok, `1. luyện đan khi dan_phuong_quality = 0: ${JSON.stringify(s.msg)}`);
D.run('UPDATE craft_jobs SET ready_at = 0 WHERE user_id = ?', '8002'); const e0 = X.state('8002', 'dan').exp; const got = X.claimAll('8002'); ok(got.length === 1 && X.state('8002', 'dan').exp > e0, '1. nhận đan + EXP bình thường');
ok(Inv.qtyAny('8002', rr.out.item) > 0 || /thất bại|hỏng|Thất/i.test(got[0]), '3. đan vào kho (hoặc mẻ hỏng ghi nhận)');
// phẩm chất vẫn phân bố được
const qd = X.qualityDist('8002', rr.id); ok(qd && Object.keys(qd).length >= 1, '3. phân bố phẩm chất vẫn tính được');

// ---- 5. Học công thức Đan Phương Thất Truyền
const rare = C.RECIPES.find((x) => x.rare && x.prof === 'dan'); const scroll = Object.keys(Learn.scrollMap()).find((id) => Learn.scrollMap()[id] === rare.id);
ok(!!scroll && Learn.needLearn(rare.id) && !Learn.learned('8002', rare.id), 'có cuộn Thất Truyền, chưa học');
Inv.add('8002', scroll, 1); const lr = Learn.learn('8002', scroll); ok(Learn.learned('8002', rare.id), `5. học công thức từ cuộn Thất Truyền: ${JSON.stringify(lr).slice(0, 80)}`);
ok(Inv.qtyAny('8002', scroll) === 0, 'cuộn bị tiêu hao đúng 1 lần');
Inv.add('8002', 'tdc_tan_quyen_dan_phuong', 1); ok(X.useTanQuyen('8002').ok, '5. Tàn Quyển Đan Phương (hệ mới) vẫn dùng được');

// ---- 6. Dùng đan không đòi Đan Phương cũ
mk(8004, 0); const pill = Cat.I.ITEMS.find((it) => it.cat === 'DAN_DUOC' && Dan17.isPill(it.id)); Inv.add('8004', pill.id, 3, { q: 2 });
const u1 = Dan17.use('8004', pill.id, 2, 1); ok(!/Đan Phương/.test(JSON.stringify(u1)), '6. dùng đan hệ mới không nhắc Đan Phương');
D.run('UPDATE cultivators SET dan_duoc = 3 WHERE user_id = 8004'); const r8 = Cu.getCultivator('8004'); const uses = Dan.getDanDuocUses(r8);
ok(uses.some((x) => x.key === 'tangtuvi'), '6. Đan Dược cũ (cột dan_duoc) dùng được dù dan_phuong_quality = 0');
const t0 = Cu.getCultivator('8004').tu_vi; const msg = Dan.useDanDuoc('8004', 'tangtuvi'); ok(/nhận ngay/.test(msg) && !/Đan Phương/.test(msg) && Cu.getCultivator('8004').dan_duoc === 2 && Cu.getCultivator('8004').tu_vi > t0, `6. cắn Đan Dược cũ: ${msg}`);

// ---- 7/dữ liệu: lò đan cũ đang dở → hoàn nguyên liệu, không mất gì; không hoàn Linh Thạch
mk(8005, 5); D.run('UPDATE cultivators SET luyendan_start = ?, nguyen_lieu = 10, dan_duoc = 7 WHERE user_id = 8005', Math.floor(Date.now() / 1000) - 5);
const lt0 = Cu.getCultivator('8005').linh_thach; const m = Dan.doLuyendan('8005'); const a5 = Cu.getCultivator('8005');
ok(a5.luyendan_start === 0 && a5.nguyen_lieu === 10 + K.LUYENDAN_COST && a5.dan_duoc === 7, `lò cũ dở → hoàn ${K.LUYENDAN_COST} nguyên liệu, giữ Đan Dược`);
ok(a5.linh_thach === lt0 && a5.dan_phuong_quality === 5, 'KHÔNG hoàn Linh Thạch; dữ liệu dan_phuong_quality giữ nguyên');
ok(!/mua Đan Phương/i.test(Dan.doLuyendan('8005')) && /Đan Sư/.test(Dan.doLuyendan('8005')), 'luyện đan cũ chỉ chỉ sang Đan Sư');
// Không đổi cấp nghề/EXP/công thức đã học của người cũ
ok(Learn.learned('8002', rare.id) && X.state('8002', 'dan').level >= 4, 'cấp nghề/công thức đã học không bị reset');
// embeds trạng thái không lỗi
const Em = require('../src/ui/embeds'); ok(typeof Em === 'object', 'embeds nạp được');
console.log(`PASS test_danphuong245: ${n} checks`);
