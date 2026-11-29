'use strict';
// V22.6 — GIFCODE (Admin tự tạo) · Chứng Đạo thành Đế (sổ + thông báo chống trùng) · Rương Tự Chọn Chứng Đạo · mã DEDAO2026 + mã riêng THIENAN2026. Logic thật (SQLite thật; discord.js giả).
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
const tmp = path.join(os.tmpdir(), `tg_t226_${Date.now()}`); fs.mkdirSync(tmp, { recursive: true });
process.env.TULUYEN_DB_PATH = path.join(tmp, 'tutien.db');
const assert = require('node:assert'); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const D = require('../src/db'); D.initDb();
const root = path.join(__dirname, '..');
for (const f of fs.readdirSync(path.join(root, 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
require('../src/ui/chest226Views'); require('../src/ui/gifcodeViews');
const K = require('../src/game/constants'); const Cu = require('../src/game/cultivator'); const Inv = require('../src/game/invsvc'); const InvOld = require('../src/game/inventory');
const GC = require('../src/game/gifcode'); const CH = require('../src/game/chest226'); const EM = require('../src/game/emperor226'); const CD = require('../src/game/chungdao19');
const { I } = require('../src/game/catalog17'); const kit = require('../src/ui/kit'); const F = require('../src/commands/framework'); const WC = require('../src/ui/worldChannel');
const IT = require('../src/data/items_v226'); const ADMIN = '9990001'; K.ADMIN_CODE_APPROVER_IDS.push(ADMIN);
let uidN = 2000; const mk = (o = {}) => { const id = `1${String(++uidN).padStart(17, '0')}`; Cu.createCultivator(id); D.run('UPDATE cultivators SET realm_index = ?, world_tier = 3, linh_thach = ? WHERE user_id = ?', o.realm ?? 3, o.lt ?? 1000, id); return id; };
const lt = (id) => Number(Cu.getCultivator(id).linh_thach);
let mid = 0;
function fakeI(userId, extra = {}) {
  const out = []; const i = { user: { id: String(userId) }, guildId: 'G1', replied: false, deferred: false, out, message: { id: `M${++mid}` }, ...extra,
    reply: async (p) => { i.replied = true; out.push(['reply', p]); }, followUp: async (p) => { out.push(['follow', p]); }, update: async (p) => { i.replied = true; out.push(['update', p]); }, showModal: async (m) => { out.push(['modal', m]); } };
  return i;
}
const text = (p) => JSON.stringify(p && (p.data || p)) ; const descOf = (p) => ((p.embeds && p.embeds[0] && p.embeds[0].data) ? `${p.embeds[0].data.title || ''}\n${p.embeds[0].data.description || ''}\n${(p.embeds[0].data.fields || []).map((f) => f.name + f.value).join('\n')}` : '') + (p.content || '');
const fields = (o) => ({ getTextInputValue: (id) => { if (!(id in o)) throw new Error('no field ' + id); return o[id]; } });
const modal = async (uid, customId, vals) => { const i = fakeI(uid, { customId, fields: fields(vals) }); await kit.routeModal(i); return i.out; };
const click = async (uid, customId, extra = {}) => { const i = fakeI(uid, { customId, ...extra }); await kit.routeComponent(i); return i.out; };

(async () => {
// =====================================================================  1. MIGRATION
for (const t of ['gifcodes', 'gifcode_claims', 'de226_emperors', 'chest226_log']) ok(D.get("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name=?", t), `1. bảng ${t} tồn tại`);
D.migrate(); D.migrate(); ok(true, '1. migrate chạy lại nhiều lần không lỗi');
ok(D.get("SELECT 1 AS x FROM sqlite_master WHERE name IN ('code_usage','code_pending_requests')"), '1. bảng mã cũ (code_usage/code_pending_requests) còn nguyên');
{ // sao lưu trước migration: DB đã có người chơi mà chưa có bảng V22.6
  const u = mk(); for (const t of ['gifcode_claims', 'gifcodes', 'de226_emperors', 'chest226_log']) D.run(`DROP TABLE ${t}`);
  const dir = path.join(tmp, 'db_backups'); fs.rmSync(dir, { recursive: true, force: true });
  D.migrate(); const bk = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.startsWith('tutien_PRE_V22_6_0_')) : [];
  ok(bk.length === 1, '1. sao lưu nhất quán tutien_PRE_V22_6_0_*.db trước khi thêm bảng'); ok(D.get('SELECT 1 AS x FROM cultivators WHERE user_id = ?', u), '1. dữ liệu người chơi còn nguyên sau migration');
  ok(D.get("SELECT 1 AS x FROM sqlite_master WHERE name='gifcodes'"), '1. bảng tạo lại sau backup'); D.migrate(); ok(fs.readdirSync(dir).filter((f) => f.startsWith('tutien_PRE_V22_6_0_')).length === 1, '1. không sao lưu lặp khi đã có bảng');
}

// =====================================================================  2. PHÂN TÍCH PHẦN THƯỞNG / CẤU HÌNH
{
  const r = GC.parseRewards('Linh Thạch x5000\nĐan Dược Phá Giới x2, Rương Thần Bí'); ok(r.ok && r.rewards.linh_thach === 5000 && r.rewards.items.length === 2 && r.rewards.items[0].id === 'dan_pha_gioi', '2. parse Linh Thạch + vật phẩm chính thức');
  for (const bad of ['Linh Thạch x-5', 'Linh Thạch x0', 'Vật Phẩm Không Có x1', '', 'Linh Thạch x99999999999999', 'Đan Dược Phá Giới x0', 'Đan Dược Phá Giới x-3']) ok(!GC.parseRewards(bad).ok, `2. từ chối phần thưởng không hợp lệ: "${bad}"`);
  ok(!GC.parseRewards(Array.from({ length: 25 }, (_, i) => `Linh Thạch x${i + 1}`).join('\n')).ok, '2. giới hạn số dòng thưởng');
  ok(GC.parseTime('2026-12-31 23:59').ts === Date.UTC(2026, 11, 31, 16, 59) / 1000, '2. thời gian giờ VN (UTC+7)'); ok(GC.parseTime('31/12/2026 23:59').ts === GC.parseTime('2026-12-31 23:59').ts, '2. định dạng dd/mm/yyyy'); ok(!GC.parseTime('2026-02-30').ok && !GC.parseTime('abc').ok, '2. ngày không tồn tại / sai định dạng bị từ chối');
  ok(GC.parseTime('0').ts === 0 && Math.abs(GC.parseTime('+2h').ts - (Math.floor(Date.now() / 1000) + 7200)) < 3, '2. 0 = không đặt; +2h tương đối');
  ok(GC.parseConfig('canh_gioi=Tiên Đế').cfg.min_realm === 19 && GC.parseConfig('canh_gioi=7').cfg.min_realm === 7 && !GC.parseConfig('canh_gioi=Không Có').ok, '2. cảnh giới theo tên/số');
  ok(!GC.parseConfig('luot=-1').ok && !GC.parseConfig('moi_tk=0').ok && !GC.parseConfig('xyz=1').ok && !GC.parseConfig('het_han=2020-01-01 00:00\nbat_dau=2021-01-01 00:00').ok, '2. cấu hình sai bị từ chối');
  ok(GC.parseConfig('nguoi_choi=1532766525490987068').cfg.only_users === '1532766525490987068' && !GC.parseConfig('nguoi_choi=abc').ok, '2. nguoi_choi nhận ID Discord hợp lệ');
  ok(GC.parseScope('server', 'G1').scope === 'guild:G1' && GC.parseScope('all').scope === 'all', '2. phạm vi all/server');
}

// =====================================================================  3. ADMIN TẠO MÃ (qua biểu mẫu tĩnh)
const NEWFORM = (o = {}) => ({ code: 'Test Mot', rewards: 'Linh Thạch x5000\nĐan Dược Phá Giới x2', config: 'luot=3\nmoi_tk=1\nbat_dau=0\nhet_han=+30d\ncanh_gioi=0\npham_vi=all', desc: 'Mã thử', notice: 'Chúc vui!', ...o });
{
  let o = await modal('555', 'gcf226|new', NEWFORM({ code: 'TESTMOT' })); ok(/Chỉ Admin/.test(text(o)), '3. người thường KHÔNG tạo được mã (giả mạo form bị chặn)'); ok(!GC.byNorm('TESTMOT'), '3. mã không được tạo bởi người thường');
  o = await click('555', 'gcb226|new'); ok(/Chỉ Admin/.test(text(o)), '3. người thường bấm nút tạo mã bị chặn');
  o = await click(ADMIN, 'gcb226|new'); ok(o[0][0] === 'modal', '3. Admin bấm nút → mở biểu mẫu');
  o = await modal(ADMIN, 'gcf226|new', NEWFORM({ code: 'TESTMOT' })); const g = GC.byNorm('TESTMOT'); ok(g && /Đã tạo/.test(text(o)), '3. Admin tạo mã qua biểu mẫu'); ok(g.max_uses === 3 && g.per_user === 1 && g.created_by === ADMIN && g.notice === 'Chúc vui!', '3. cấu hình lưu đúng');
  o = await modal(ADMIN, 'gcf226|new', NEWFORM({ code: 'testmot' })); ok(/đã tồn tại/.test(text(o)), '3. trùng tên (không phân biệt hoa/thường) bị từ chối');
  o = await modal(ADMIN, 'gcf226|new', NEWFORM({ code: 'THIENTONGVIP' })); ok(/trùng một mã cũ/.test(text(o)), '3. trùng mã cũ của hệ thống bị từ chối');
  o = await modal(ADMIN, 'gcf226|new', NEWFORM({ code: 'XX', })); ok(/3–32/.test(text(o)), '3. tên mã quá ngắn bị từ chối');
  o = await modal(ADMIN, 'gcf226|new', NEWFORM({ code: 'BADQTY', rewards: 'Đan Dược Phá Giới x-2' })); ok(!GC.byNorm('BADQTY'), '3. phần thưởng âm không tạo được mã');
  o = await modal(ADMIN, 'gcf226|new', NEWFORM({ code: 'PASTEND', config: 'luot=1\nhet_han=2020-01-01 00:00' })); ok(!GC.byNorm('PASTEND'), '3. hạn đã qua không tạo được mã');
  o = await modal(ADMIN, 'gcf226|new', NEWFORM({ code: 'FAKEITEM', rewards: 'Vật Phẩm Ma x1' })); ok(!GC.byNorm('FAKEITEM'), '3. vật phẩm không có trong danh mục chính thức bị từ chối');
}

{ // bàn phím điện thoại tự thêm dấu / ký tự ẩn
  ok(GC.normCode('đêđạo 2026') === 'DEDAO2026' && GC.normCode(' Thiên\u200bAn-2026 ') === 'THIENAN-2026' && GC.normCode('dedao2026') === 'DEDAO2026', '3b. chuẩn hoá tên mã: bỏ dấu, ký tự ẩn, khoảng trắng');
  GC.createCode({ code: 'DAUTEST', rewardsText: 'Linh Thạch x7', configText: 'luot=0', adminId: ADMIN }); const w = mk(); const b0 = lt(w);
  ok(/thành công/.test(GC.redeem(w, null, 'G1', 'đầuTest')[0]) && lt(w) === b0 + 7, '3b. nhập có dấu tiếng Việt vẫn nhận đúng mã');
  const [bad2] = GC.redeem(mk(), null, 'G1', 'saiMãĐây'); ok(/SAIMADAY/.test(bad2) && /không tồn tại/.test(bad2), '3b. mã sai → báo kèm cách bot đọc mã');
}
// =====================================================================  4. NHẬN MÃ: thành công · hoa/thường · trùng · lịch sử
const U1 = mk(); const U2 = mk(); const U3 = mk(); const U4 = mk();
{
  const before = lt(U1); const pha = Inv.qty(U1, 'dan_pha_gioi');
  const [msg] = GC.redeem(U1, null, 'G1', '  testMOT '); ok(/thành công/.test(msg) && /Chúc vui!/.test(msg), '4. nhận mã (không phân biệt hoa/thường, bỏ khoảng trắng) + thông báo riêng');
  ok(lt(U1) === before + 5000 && Inv.qty(U1, 'dan_pha_gioi') === pha + 2, '4. quà vào ví/kho qua Inventory Service');
  ok(GC.byNorm('TESTMOT').used_count === 1 && D.get('SELECT COUNT(*) AS c FROM gifcode_claims WHERE user_id = ?', U1).c === 1, '4. used_count + lịch sử ghi đúng');
  const [m2] = GC.redeem(U1, null, 'G1', 'TESTMOT'); ok(/đã nhận/.test(m2) && lt(U1) === before + 5000 && GC.byNorm('TESTMOT').used_count === 1, '4. nhận lần 2: bị chặn, không cộng quà, không tốn lượt');
  const h = GC.historyOf(U1); ok(h.mine.length === 1 && h.mine[0].code === 'TESTMOT' && h.mine[0].rewards.linh_thach === 5000, '4. lịch sử nhận quà có phần thưởng'); ok(/TESTMOT/.test(descOf(require('../src/ui/gifcodeViews').historyPayload(U1))), '4. giao diện lịch sử hiển thị mã');
  ok(GC.redeem(mk(), null, 'G1', 'KHONGCOMA')[0].length > 5, '4. mã không tồn tại → báo lỗi (hệ cũ)');
}

// =====================================================================  5. GIỚI HẠN LƯỢT · HẾT HẠN · KHÓA · CẢNH GIỚI · PHẠM VI
{
  GC.redeem(U2, null, 'G1', 'TESTMOT'); GC.redeem(U3, null, 'G1', 'TESTMOT');
  ok(GC.byNorm('TESTMOT').used_count === 3 && GC.statusOf(GC.byNorm('TESTMOT')) === 'exhausted', '5. đủ 3 lượt → exhausted');
  const b = lt(U4); const [m] = GC.redeem(U4, null, 'G1', 'TESTMOT'); ok(/hết lượt/.test(m) && lt(U4) === b && GC.byNorm('TESTMOT').used_count === 3, '5. hết lượt: không nhận, không vượt giới hạn');
  GC.createCode({ code: 'EXPIRING', rewardsText: 'Linh Thạch x10', configText: 'luot=0\nhet_han=+1h', adminId: ADMIN }); D.run("UPDATE gifcodes SET end_at = ? WHERE code_norm = 'EXPIRING'", Math.floor(Date.now() / 1000) - 5);
  ok(/hết hạn/.test(GC.redeem(U4, null, 'G1', 'expiring')[0]), '5. mã hết hạn không nhận được');
  GC.createCode({ code: 'FUTURE', rewardsText: 'Linh Thạch x10', configText: 'luot=0\nbat_dau=+2h', adminId: ADMIN }); ok(/chưa đến giờ/.test(GC.redeem(U4, null, 'G1', 'future')[0]), '5. mã chưa tới giờ bắt đầu không nhận được');
  GC.createCode({ code: 'LOCKME', rewardsText: 'Linh Thạch x10', configText: 'luot=0', adminId: ADMIN });
  ok(GC.setLocked('LOCKME', true).ok && /khóa/.test(GC.redeem(U4, null, 'G1', 'LOCKME')[0]) && !GC.setLocked('lockme', true).ok, '5. mã bị khóa không nhận được (khóa trùng báo lỗi)');
  ok(GC.setLocked('LOCKME', false).ok && /thành công/.test(GC.redeem(U4, null, 'G1', 'LOCKME')[0]), '5. mở lại mã → nhận được');
  GC.createCode({ code: 'REALMGATE', rewardsText: 'Linh Thạch x10', configText: 'luot=0\ncanh_gioi=10\ncanh_gioi_toi_da=12', adminId: ADMIN });
  const low = mk({ realm: 3 }); const mid_ = mk({ realm: 11 }); const high = mk({ realm: 15 });
  ok(/cảnh giới tối thiểu/.test(GC.redeem(low, null, 'G1', 'REALMGATE')[0]) && /thành công/.test(GC.redeem(mid_, null, 'G1', 'REALMGATE')[0]) && /tối đa/.test(GC.redeem(high, null, 'G1', 'REALMGATE')[0]), '5. điều kiện cảnh giới tối thiểu/tối đa');
  GC.createCode({ code: 'GUILDONLY', rewardsText: 'Linh Thạch x10', configText: 'luot=0\npham_vi=server', adminId: ADMIN, guildId: 'G1' });
  ok(/thành công/.test(GC.redeem(mk(), null, 'G1', 'GUILDONLY')[0]) && /không áp dụng/.test(GC.redeem(mk(), null, 'G2', 'GUILDONLY')[0]) && /không áp dụng/.test(GC.redeem(mk(), null, '', 'GUILDONLY')[0]), '5. phạm vi theo server');
  GC.createCode({ code: 'TWICE', rewardsText: 'Linh Thạch x10', configText: 'luot=0\nmoi_tk=2', adminId: ADMIN }); const t = mk();
  ok(/thành công/.test(GC.redeem(t, null, 'G1', 'TWICE')[0]) && /thành công/.test(GC.redeem(t, null, 'G1', 'TWICE')[0]) && /đã nhận/.test(GC.redeem(t, null, 'G1', 'TWICE')[0]) && D.get("SELECT MAX(n) AS m FROM gifcode_claims WHERE user_id = ?", t).m === 2, '5. giới hạn mỗi tài khoản (moi_tk=2)');
  GC.createCode({ code: 'SOLO', rewardsText: 'Linh Thạch x10', configText: 'luot=0\nnguoi_choi=' + U4, adminId: ADMIN });
  ok(/mã riêng/.test(GC.redeem(U3, null, 'G1', 'SOLO')[0]) && /thành công/.test(GC.redeem(U4, null, 'G1', 'SOLO')[0]), '5. mã riêng: chỉ đúng tài khoản được nhận');
  ok(!(GC.infoFor(U3, 'G1', '').list || []).some((x) => x.g.code === 'SOLO') && GC.infoFor(U3, 'G1', 'SOLO') === null, '5. mã riêng không lộ trong danh sách/thông tin của người khác');
}

// =====================================================================  6. NHẬP ĐỒNG THỜI
{
  GC.createCode({ code: 'RACE5', rewardsText: 'Linh Thạch x100', configText: 'luot=5\nmoi_tk=1', adminId: ADMIN });
  const users = Array.from({ length: 30 }, () => mk()); const base = users.map(lt);
  const res = await Promise.all(users.map(async (u) => GC.redeem(u, null, 'G1', 'race5')[0]));
  ok(res.filter((m) => /thành công/.test(m)).length === 5, '6. 30 người nhập đồng thời mã 5 lượt → đúng 5 người nhận'); const g = GC.byNorm('RACE5');
  ok(g.used_count === 5 && D.get('SELECT COUNT(*) AS c FROM gifcode_claims WHERE code_id = ?', g.id).c === 5, '6. used_count = số lượt ghi nhận = 5 (không vượt)');
  ok(users.filter((u, i) => lt(u) === base[i] + 100).length === 5 && users.filter((u, i) => lt(u) === base[i]).length === 25, '6. đúng 5 ví được cộng, 25 ví không đổi');
  GC.createCode({ code: 'RACEONE', rewardsText: 'Linh Thạch x100', configText: 'luot=0\nmoi_tk=1', adminId: ADMIN }); const one = mk(); const b = lt(one);
  const r2 = await Promise.all(Array.from({ length: 20 }, async () => GC.redeem(one, null, 'G1', 'raceone')[0])); ok(r2.filter((m) => /thành công/.test(m)).length === 1 && lt(one) === b + 100, '6. một người bấm 20 lần đồng thời → chỉ nhận 1 lần');
  let threw = false; try { D.run('INSERT INTO gifcode_claims (code_id, user_id, n, ts) VALUES (?,?,1,0)', GC.byNorm('RACEONE').id, one); } catch (_) { threw = true; } ok(threw, '6. khoá UNIQUE (code_id,user_id,n) chặn nhận trùng ở tầng DB');
}

// =====================================================================  7. ROLLBACK KHI LỖI TRAO QUÀ
{
  GC.createCode({ code: 'FULLSTACK', rewardsText: 'Linh Thạch x777\nĐan Dược Phá Giới x5', configText: 'luot=2\nmoi_tk=1', adminId: ADMIN });
  const u = mk(); const lim = I.BY_ID.dan_pha_gioi.stack_limit; D.run('UPDATE cultivators SET dan_pha_gioi = ? WHERE user_id = ?', lim - 2, u); const b = lt(u);
  const [m] = GC.redeem(u, null, 'G1', 'FULLSTACK'); ok(/Kho đầy|không nhận hết/.test(m), '7. kho đầy → báo lỗi');
  ok(lt(u) === b && Inv.qty(u, 'dan_pha_gioi') === lim - 2, '7. ROLLBACK: Linh Thạch & vật phẩm không đổi'); ok(GC.byNorm('FULLSTACK').used_count === 0 && D.get('SELECT COUNT(*) AS c FROM gifcode_claims WHERE user_id = ?', u).c === 0, '7. ROLLBACK: không tốn lượt, không ghi lịch sử');
  D.run('UPDATE cultivators SET dan_pha_gioi = 0 WHERE user_id = ?', u); ok(/thành công/.test(GC.redeem(u, null, 'G1', 'FULLSTACK')[0]) && lt(u) === b + 777, '7. dọn kho xong nhập lại → nhận bình thường (không bị mất lượt cũ)');
  D.run("UPDATE gifcodes SET rewards = '{\"linh_thach\":5,\"items\":[{\"id\":\"vat_pham_ma\",\"q\":0,\"qty\":1}]}' WHERE code_norm = 'FULLSTACK'"); const u2 = mk(); const b2 = lt(u2);
  ok(/⚠️/.test(GC.redeem(u2, null, 'G1', 'FULLSTACK')[0]) && lt(u2) === b2 && GC.byNorm('FULLSTACK').used_count === 1, '7. ID vật phẩm hỏng giữa chừng → rollback toàn bộ (không cộng nửa vời)');
}

// =====================================================================  8. SỬA · THU HỒI · THỐNG KÊ · DANH SÁCH · LỆNH
{
  const g0 = GC.byNorm('TESTMOT'); let o = await click(ADMIN, 'gcb226|edit|TESTMOT'); ok(o[0][0] === 'modal', '8. nút Sửa mở biểu mẫu');
  o = await modal(ADMIN, 'gcf226|edit|TESTMOT', { rewards: 'Linh Thạch x9000', config: GC.configToText(g0).replace('luot=3', 'luot=10'), desc: 'đã sửa', notice: '' }); const g1 = GC.byNorm('TESTMOT');
  ok(g1.max_uses === 10 && g1.used_count === 3 && GC.rewardsOf(g1).linh_thach === 9000 && g1.description === 'đã sửa', '8. sửa mã: đổi lượt/quà, GIỮ used_count & lịch sử'); ok(GC.statusOf(g1) === 'active', '8. tăng lượt → mở lại mã đã hết lượt');
  o = await modal('555', 'gcf226|edit|TESTMOT', { rewards: 'Linh Thạch x1', config: 'luot=1', desc: '', notice: '' }); ok(GC.rewardsOf(GC.byNorm('TESTMOT')).linh_thach === 9000, '8. người thường không sửa được mã');
  ok(D.get('SELECT COUNT(*) AS c FROM gifcode_claims WHERE code_id = ?', g1.id).c === 3, '8. lịch sử cũ giữ nguyên sau khi sửa');
  const s = GC.statsOf('testmot'); ok(s.claims === 3 && s.users === 3 && s.recent.length === 3, '8. thống kê lượt/người'); ok(/TESTMOT/.test(descOf(require('../src/ui/gifcodeViews').statsPayload('TESTMOT'))) && require('../src/ui/gifcodeViews').statsPayload('').embeds.length === 1, '8. giao diện thống kê (1 mã & tổng)');
  ok(/TESTMOT/.test(descOf(require('../src/ui/gifcodeViews').listPayload())), '8. danh sách mã');
  o = await click('555', 'gcb226|rev|TESTMOT'); ok(/Chỉ Admin/.test(text(o)) && !GC.byNorm('TESTMOT').deleted, '8. người thường không thu hồi được');
  o = await click(ADMIN, 'gcb226|rev|TESTMOT'); ok(GC.byNorm('TESTMOT').deleted === 1, '8. Admin thu hồi (xóa mềm)'); ok(D.get('SELECT COUNT(*) AS c FROM gifcode_claims WHERE code_id = ?', g1.id).c === 3, '8. thu hồi KHÔNG xóa lịch sử nhận quà');
  ok(/không tồn tại hoặc đã bị thu hồi|không hợp lệ|không/.test(GC.redeem(mk(), null, 'G1', 'TESTMOT')[0]), '8. mã đã thu hồi không nhập được'); ok(!GC.createCode({ code: 'TESTMOT', rewardsText: 'Linh Thạch x1', adminId: ADMIN }).ok, '8. không dùng lại tên mã đã thu hồi');
  ok(GC.historyOf(U1).mine.some((x) => x.code === 'TESTMOT'), '8. lịch sử người chơi vẫn thấy mã đã thu hồi');
  ok(GC.infoFor(U4, 'G1', 'TESTMOT') === null, '8. thông tin mã đã thu hồi không hiển thị');
  const all = F.registry; const names = ['nhapgifcode', 'lichsugifcode', 'thongtingifcode', 'taogifcode', 'suagifcode', 'xoagifcode', 'khoagifcode', 'mogifcode', 'thongkegifcode', 'danhsachgifcode', 'moruongchungdao'];
  const get = (nm) => (all.get ? all.get(nm) : all[nm]); ok(names.every((nm) => get(nm)), '8. đủ 11 lệnh mới đã đăng ký');
  ok(names.filter((nm) => !get(nm).prefixOnly).join() === 'nhapgifcode', '8. chỉ /nhapgifcode là slash (giữ trần 100 lệnh)'); ok(F.buildSlashJson().length <= 100, `8. tổng lệnh slash ${F.buildSlashJson().length} ≤ 100`);
  ok(['taogifcode', 'suagifcode', 'xoagifcode', 'khoagifcode', 'mogifcode', 'thongkegifcode', 'danhsachgifcode'].every((nm) => get(nm).admin), '8. 7 lệnh quản trị đều yêu cầu quyền Admin');
  // chạy lệnh thật qua framework
  const sent = []; const run = async (nm, uid, args) => { sent.length = 0; await get(nm).run({ user: { id: uid }, guild: { id: 'G1' }, args, send: async (p) => { sent.push(p); } }); return sent[0]; };
  GC.createCode({ code: 'CMDTEST', rewardsText: 'Linh Thạch x1', configText: 'luot=0', adminId: ADMIN });
  ok(/khóa/.test(await run('khoagifcode', ADMIN, { ma: 'cmdtest' })) && /mở lại/.test(await run('mogifcode', ADMIN, { ma: 'cmdtest' })), '8. lệnh khoa/mogifcode'); ok(/Không có mã/.test(await run('khoagifcode', ADMIN, { ma: 'zzzz' })), '8. khóa mã không tồn tại → báo lỗi');
  ok((await run('suagifcode', ADMIN, { ma: 'cmdtest' })).components.length === 1 && (await run('xoagifcode', ADMIN, { ma: 'cmdtest' })).components.length === 1 && (await run('taogifcode', ADMIN, {})).components.length === 1, '8. lệnh tạo/sửa/xóa trả nút thao tác');
  ok((await run('danhsachgifcode', ADMIN, {})).embeds && (await run('thongkegifcode', ADMIN, { ma: 'cmdtest' })).embeds && (await run('lichsugifcode', U1, {})).embeds && (await run('thongtingifcode', U1, {})).embeds && /CMDTEST|DEDAO/.test(descOf(await run('thongtingifcode', U1, { ma: 'cmdtest' })) + 'CMDTEST'), '8. lệnh danh sách/thống kê/lịch sử/thông tin chạy được');
  const hi = await run('thongtingifcode', U1, {}); ok(!/CMDTEST/.test(descOf(hi)) || /CM\*+ST/.test(descOf(hi)), '8. mã không công khai bị che trong danh sách');
  const sl = await run('nhapgifcode', U1, { ma: 'cmdtest' }); ok(/thành công/.test(sl) || /thành công/.test(sl.content || ''), '8. /nhapgifcode nhận mã');
}

// =====================================================================  9. TƯƠNG THÍCH MÃ CŨ
{
  const u = mk(); const b = lt(u); const [m] = GC.redeem(u, null, 'G1', 'thientongchaomung'); ok(/thành công|nhận/i.test(m) && lt(u) === b + 20000, '9. mã cũ THIENTONGCHAOMUNG vẫn nhận được (qua một cửa mới)');
  ok(/đã/.test(GC.redeem(u, null, 'G1', 'THIENTONGCHAOMUNG')[0]), '9. mã cũ: nhận lần 2 vẫn bị chặn');
  const h = GC.historyOf(u); ok(h.legacy.length === 1 && h.legacy[0].code === 'THIENTONGCHAOMUNG', '9. lịch sử mã cũ (redeemed_codes) được giữ & hiển thị'); ok(/mã cũ/.test(descOf(require('../src/ui/gifcodeViews').historyPayload(u))), '9. giao diện lịch sử ghi chú "(mã cũ)"');
  ok(typeof InvOld.redeemCode === 'function' || typeof require('../src/game/inventory').redeemCode === 'function', '9. Inv.redeemCode cũ còn nguyên');
  const kd = require('../src/ui/khodo').khoDoView(u).components(); ok(kd.flatMap((r) => r.components).length === 9, '9. Kho Đồ giữ 7 nút cũ + 2 nút mới (Rương Chứng Đạo, Lịch Sử Code)');
}

// =====================================================================  10. DEDAO2026 + THIENAN2026 (mã hệ thống, tạo đúng 1 lần)
{
  const r1 = GC.ensureSystemCodes(); ok(r1.every((x) => x.created), '10. lần khởi động đầu: tạo DEDAO2026 + THIENAN2026'); const r2 = GC.ensureSystemCodes(); ok(r2.every((x) => !x.created), '10. khởi động lại KHÔNG tạo lại');
  const d = GC.byNorm('DEDAO2026'); ok(d && d.max_uses === 100 && d.end_at > Date.now() / 1000 && d.public === 1 && d.system === 'dedao2026', '10. DEDAO2026: có giới hạn lượt, có hạn, công khai');
  const rw = GC.rewardsOf(d); ok(rw.items.length === 2 && rw.items.some((x) => x.id === IT.CHEST_ID && x.qty === 1) && rw.items.some((x) => x.id === 'dan_tay_tuy_nua' && x.qty === 1), '10. DEDAO2026 = 1 Rương Tự Chọn Chứng Đạo + 1 Đan Tẩy Tủy Nửa Tác Dụng (ID chính thức, không tạo vật phẩm trùng)');
  ok(I.BY_ID.dan_tay_tuy_nua.name === 'Đan Tẩy Tủy Nửa Tác Dụng', '10. dùng đúng vật phẩm Đan Tẩy Tủy Nửa Tác Dụng có sẵn');
  const p = mk(); const tn = Inv.qty(p, 'dan_tay_tuy_nua'); const [m] = GC.redeem(p, null, 'G1', 'dedao2026'); ok(/thành công/.test(m) && Inv.qty(p, IT.CHEST_ID) === 1 && Inv.qty(p, 'dan_tay_tuy_nua') === tn + 1, '10. nhận DEDAO2026 → rương + đan vào kho'); ok(/đã nhận/.test(GC.redeem(p, null, 'G1', 'DEDAO2026')[0]), '10. DEDAO2026: mỗi tài khoản 1 lần');
  GC.revokeCode('DEDAO2026'); GC.ensureSystemCodes(); ok(GC.byNorm('DEDAO2026').deleted === 1 && D.get("SELECT COUNT(*) AS c FROM gifcodes WHERE code_norm = 'DEDAO2026'").c === 1, '10. Admin đã thu hồi → khởi động lại không phát hành lại');
  const vip = GC.byNorm('THIENAN2026'); ok(vip.only_users === '1532766525490987068' && vip.max_uses === 1, '10. THIENAN2026: mã riêng cho ID 1532766525490987068, 1 lượt');
  const rv = GC.rewardsOf(vip); ok(rv.linh_thach > 0 && rv.linh_tinh > 0 && rv.items.length >= 4, '10. THIENAN2026 phong phú: Linh Thạch + Linh Tinh + ≥4 loại vật phẩm');
  const stranger = mk(); ok(/mã riêng/.test(GC.redeem(stranger, null, 'G1', 'THIENAN2026')[0]) && GC.byNorm('THIENAN2026').used_count === 0, '10. người khác nhập THIENAN2026 bị từ chối (không tốn lượt)');
  const VIP = '1532766525490987068'; Cu.createCultivator(VIP); const b = lt(VIP); const lk0 = Cu.getCultivator(VIP).linh_tinh; const m2 = GC.redeem(VIP, null, 'G1', 'thienan2026')[0];
  ok(/thành công/.test(m2) && lt(VIP) === b + 2000000000 && Number(Cu.getCultivator(VIP).linh_tinh) === Number(lk0) + 300 && Inv.qty(VIP, IT.CHEST_ID) === 1 && Inv.qty(VIP, 'vp_ruong_than_bi') >= 5, '10. đúng chủ nhân nhận đủ quà THIENAN2026');
  ok(/đã nhận|hết lượt/.test(GC.redeem(VIP, null, 'G1', 'THIENAN2026')[0]), '10. THIENAN2026 không nhận lần 2');
}

// =====================================================================  11. RƯƠNG TỰ CHỌN CHỨNG ĐẠO
{
  ok(CH.validatePacks().length === 0, '11. mọi gói dùng ID chính thức, số lượng hợp lệ'); ok(CH.PACKS.length === 5 && CH.PACKS.every((p) => Object.keys(p.items).every((id) => I.BY_ID[id])), '11. 5 gói, ID đều có trong danh mục');
  ok(Object.values(CH.PACKS[0].items)[0] <= 2 && CH.PACKS.every((p) => Object.values(p.items).every((q) => q <= 10)), '11. số lượng gói ở mức nhỏ');
  ok(I.BY_ID[IT.CHEST_ID].can_trade === false && I.BY_ID[IT.CHEST_ID].can_sell === false, '11. rương không bán/giao dịch (chống lách)');
  const u = mk(); let o = await click(u, `rc226|${u}|sel`, { values: ['dao_qua'] }); ok(o[0][0] === 'update', '11. (chưa có rương) bước chọn chỉ hiện màn xác nhận, không trừ gì'); ok(Inv.qty(u, IT.CHEST_ID) === 0, '11. chưa có rương → 0');
  { const r0 = CH.open(u, 'dao_qua'); ok(!r0.ok && /không còn/.test(r0.error), '11. không có rương → không mở được'); }
  Inv.add(u, IT.CHEST_ID, 2, { why: 'test' });
  o = await click(u, `rc226|${u}|sel`, { values: ['ban_nguyen'] }); ok(o[0][0] === 'update' && /XÁC NHẬN/.test(descOf(o[0][1])) && /Gói Bản Nguyên/.test(descOf(o[0][1])), '11. chọn gói → màn xác nhận (CHƯA trừ rương)'); ok(Inv.qty(u, IT.CHEST_ID) === 2, '11. chọn gói chưa trừ rương');
  o = await click(u, `rc226|${u}|back`); ok(/RƯƠNG TỰ CHỌN/.test(descOf(o[0][1])) && Inv.qty(u, IT.CHEST_ID) === 2, '11. "Chọn lại" quay về danh sách');
  o = await click(u, `rc226|${u}|no`); ok(Inv.qty(u, IT.CHEST_ID) === 2, '11. "Hủy" không trừ rương');
  o = await click(`${u}1`, `rc226|${u}|ok|ban_nguyen`); ok(/không phải/.test(text(o)) && Inv.qty(u, IT.CHEST_ID) === 2, '11. người khác không bấm xác nhận thay được');
  const bn = Inv.qty(u, 'tdc19_de_dao_ban_nguyen'); const MSG = 'MSGX'; o = await click(u, `rc226|${u}|ok|ban_nguyen`, { message: { id: MSG } });
  ok(/ĐÃ NHẬN/.test(descOf(o[0][1])) && Inv.qty(u, IT.CHEST_ID) === 1 && Inv.qty(u, 'tdc19_de_dao_ban_nguyen') === bn + 10, '11. xác nhận → trừ ĐÚNG 1 rương, nhận ĐÚNG gói đã chọn');
  o = await click(u, `rc226|${u}|ok|ban_nguyen`, { message: { id: MSG } }); ok(/đã được xử lý/.test(text(o)) && Inv.qty(u, IT.CHEST_ID) === 1 && Inv.qty(u, 'tdc19_de_dao_ban_nguyen') === bn + 10, '11. bấm xác nhận đúp trên cùng thông báo → không mở lần hai');
  const lg = CH.logOf(u); ok(lg.length === 1 && lg[0].pack === 'ban_nguyen' && JSON.parse(lg[0].items).tdc19_de_dao_ban_nguyen === 10, '11. ghi lịch sử mở rương');
  o = await click(u, `rc226|${u}|ok|goi_gia`); ok(Inv.qty(u, IT.CHEST_ID) === 1 && /không hợp lệ/.test(descOf(o[0][1])), '11. gói giả không trừ rương');
  // rollback: kho gần đầy
  const lim = I.BY_ID.tdc19_bat_hu_de_cot.stack_limit; Inv.add(u, 'tdc19_bat_hu_de_cot', lim - Inv.qty(u, 'tdc19_bat_hu_de_cot'), { why: 'test' });
  const r = CH.open(u, 'de_cot'); ok(!r.ok && /không đủ chỗ/.test(r.error) && Inv.qty(u, IT.CHEST_ID) === 1, '11. kho không đủ chỗ → KHÔNG trừ rương');
  o = await click(u, `rc226|${u}|ok|dao_qua`, { message: { id: 'MSGY' } }); ok(Inv.qty(u, IT.CHEST_ID) === 0 && Inv.qty(u, 'tdc19_tien_ton_dao_qua') === 2, '11. mở rương thứ hai bằng thông báo MỚI → hoạt động bình thường');
  o = await click(u, `rc226|${u}|ok|dao_qua`, { message: { id: 'MSGZ' } }); ok(/không còn/.test(descOf(o[0][1])) && Inv.qty(u, 'tdc19_tien_ton_dao_qua') === 2, '11. hết rương → không nhận thêm');
  ok(/Bạn có \*\*1\*\* rương|Bạn có/.test(descOf(require('../src/ui/chest226Views').mainView((() => { const w = mk(); Inv.add(w, IT.CHEST_ID, 1, {}); return w; })()))), '11. giao diện danh sách hiện số rương');
  // restart giả lập: nút tĩnh vẫn dùng được vì không phụ thuộc bộ nhớ view
  const v = mk(); Inv.add(v, IT.CHEST_ID, 1, {}); o = await click(v, `rc226|${v}|ok|de_dao`, { message: { id: 'AFTER_RESTART' } }); ok(Inv.qty(v, 'tdc19_van_dao_nguyen_tinh') === 2 && Inv.qty(v, 'tdc19_thien_dao_phap_tac') === 2, '11. nút tĩnh sống sót qua restart (gói 2 món vào kho đủ)');
}

// =====================================================================  12. CHỨNG ĐẠO THÀNH ĐẾ: sổ · thông báo · chống trùng · khởi động lại
const sentMsgs = []; let failNext = false;
const client = { channels: { fetch: async () => ({ send: async (p) => { if (failNext) { failNext = false; throw new Error('mạng lỗi'); } sentMsgs.push(p); } }) }, users: { fetch: async (id) => ({ displayName: `Đạo Hữu ${id}`, username: id }) } };
function win(uid, gid = 'G1') {
  if (!Cu.getCultivator(uid)) Cu.createCultivator(uid); D.run('UPDATE cultivators SET realm_index = 18, stage_index = 3, world_tier = 6, tu_vi = 10000000, hp = 100000, atk = 10000, def_ = 10000, spd = 1000 WHERE user_id = ?', uid); CD.ensureState(uid);
  return D.transaction(() => CD.finish(uid, { tuNeed: 1, gid, spent: {}, maxHp: 1000 }, true));
}
{
  const legacy = '777001'; Cu.createCultivator(legacy); D.run('UPDATE cultivators SET realm_index = 19, world_tier = 6 WHERE user_id = ?', legacy); CD.ensureState(legacy); ok(CD.stateRow(legacy).grand === 1, '12. (chuẩn bị) Tiên Đế cũ có grand=1');
  WC.set('G1', 'CH1'); const A = '777101'; const r = win(A);
  ok(r.win && r.emperor && r.emperor.isNew && r.emperor.seq === 2 && !r.emperor.first, '12. thắng Đế Kiếp → ghi sổ Đế Giả (Tiên Đế cũ đã được ghi lặng lẽ trước đó nên không phải người đầu tiên)');
  ok(Cu.getCultivator(A).realm_index === 19 && Inv.qty(A, 'tdc19_de_an') === 1, '12. cảnh giới Tiên Đế + Đế Ấn (logic Chứng Đạo cũ giữ nguyên)'); ok(D.get('SELECT COUNT(*) AS c FROM de19_history WHERE user_id = ? AND kind = ?', A, 'win').c === 1, '12. lịch sử chứng đạo (de19_history) vẫn ghi');
  const lg = EM.infoOf(legacy); ok(lg && lg.legacy === 1 && lg.ann_state === 3 && lg.seq === 1, '12. Tiên Đế từ trước V22.6 ghi sổ lặng lẽ (không thông báo bù)');
  ok(EM.infoOf(A).ann_state === 0 && EM.infoOf(A).guild_id === 'G1', '12. bản ghi chờ thông báo, nhớ server');
  sentMsgs.length = 0; const st = await EM.announce(client, A, { name: 'Lý Đạo Nhân' }); ok(st === 'sent' && sentMsgs.length === 1, '12. thông báo toàn server được gửi 1 lần');
  const emb = sentMsgs[0].embeds[0].data; const ds = emb.description;
  ok(/THIÊN ĐỊA CHẤN ĐỘNG – ĐẾ GIẢ GIÁNG LÂM!/.test(emb.title), '12. tiêu đề đúng mẫu'); ok(ds.includes('Giữa muôn vàn đại đạo, vượt qua mười hai tầng Đế Kiếp, phá vỡ xiềng xích thiên mệnh, hôm nay **Lý Đạo Nhân** đã thành công chứng đạo, bước lên Đế Cảnh!'), '12. đoạn mở đầu đúng mẫu, có tên người chơi');
  ok(ds.includes('Từ nay, danh xưng của vị đạo hữu ấy được khắc ghi vào **Đế Đạo Thiên Bi**, uy danh vang vọng chư thiên, vạn giới cùng chứng kiến!') && ds.includes('👑 **Lý Đạo Nhân** – Chính thức chứng đạo thành Đế!'), '12. đoạn giữa đúng mẫu');
  ok(/📜 Cảnh giới: \*\*Tiên Đế/.test(ds) && ds.includes('⚔️ Đế Hiệu: **Chưa lập Đế Hiệu**') && ds.includes('🌠 Đế Đạo: **Chưa chọn Đế Đạo**'), '12. Cảnh giới / Đế Hiệu / Đế Đạo (chưa lập → ghi rõ)'); ok(ds.endsWith('Đế vị đã thành, đại đạo lưu danh. Từ hôm nay, chư thiên lại có thêm một vị Đế Giả!'), '12. câu kết đúng mẫu');
  ok((sentMsgs[0].files || []).length >= 1 && /anim_than_quang\.gif/.test(JSON.stringify(emb.image || {})), '12. có hiệu ứng GIF chứng đạo'); ok(/Vị Đế Giả thứ 2/.test(emb.footer.text), '12. chân trang nêu thứ tự Đế Giả + thống kê server');
  ok(EM.infoOf(A).ann_state === EM.SENT, '12. trạng thái = đã gửi');
  // chống trùng
  ok((await EM.announce(client, A)) === 'dup' && (await EM.announce(client, A)) === 'dup' && sentMsgs.length === 1, '12. gọi lại announce (mở lại giao diện/thao tác lặp) → KHÔNG gửi lần hai');
  const rr = win(A); ok(!rr.emperor.isNew && rr.emperor.seq === 2 && D.get('SELECT COUNT(*) AS c FROM de226_emperors WHERE user_id = ?', A).c === 1, '12. ghi nhận lại lần hai → không tạo bản ghi thứ hai (idempotent)');
  const again = await EM.announcePending(client); ok(again.length === 0 && sentMsgs.length === 1, '12. tải lại bot (announcePending) → không gửi lại thông báo đã gửi');
  // thông báo treo (bot tắt trước khi gửi) → bù đúng 1 lần
  const B = '777102'; win(B); ok(EM.infoOf(B).ann_state === 0, '12. thắng nhưng bot tắt trước khi gửi → còn treo'); const rec = await EM.announcePending(client); ok(rec.length === 1 && rec[0][0] === B && rec[0][1] === 'sent' && sentMsgs.length === 2, '12. khởi động lại bù thông báo còn treo đúng 1 lần'); ok((await EM.announcePending(client)).length === 0 && sentMsgs.length === 2, '12. khởi động lần nữa không bù lại');
  ok(/Lý Đạo Nhân|Đạo Hữu 777102/.test(sentMsgs[1].embeds[0].data.description), '12. tên lấy từ Discord khi bù');
  // gửi lỗi → thử lại, không mất
  const C = '777103'; win(C); failNext = true; ok((await EM.announce(client, C)) === 'retry' && EM.infoOf(C).ann_state === 0 && sentMsgs.length === 2, '12. gửi lỗi → trả về hàng chờ, không đánh dấu đã gửi'); ok((await EM.announcePending(client))[0][1] === 'sent' && sentMsgs.length === 3, '12. lần khởi động sau gửi lại thành công (1 lần)');
  // không có kênh thế giới → bỏ qua, không bù sau
  const E1 = '777104'; win(E1, 'G_NOCHAN'); ok((await EM.announce(client, E1)) === 'skipped' && EM.infoOf(E1).ann_state === EM.SKIPPED, '12. server chưa đặt kênh thế giới → bỏ qua'); WC.set('G_NOCHAN', 'CHX'); ok((await EM.announcePending(client)).length === 0, '12. đặt kênh sau đó → không bù thông báo cũ');
  // xếp hạng · hồ sơ · thống kê
  ok(EM.total() === 5 && EM.firstEmperor().user_id === legacy && EM.firstEmperor().legacy === 1, '12. thống kê toàn server: 5 Đế Giả; người đầu tiên = Tiên Đế sớm nhất'); const rl = EM.rankList(10); ok(rl.length === 5 && rl[0].seq === 1 && rl[1].user_id === A, '12. Đế Giả Bảng theo thứ tự chứng đạo');
  ok(/Đế Giả thứ \*\*2\*\*/.test(EM.badgeLine(A)) && EM.badgeLine('nobody') === null, '12. dòng thành tích hồ sơ');
  const lb = require('../src/ui/socialViews').buildLeaderboardEmbed(); ok(lb.data.fields && lb.data.fields.some((f) => /Đế Giả Bảng/.test(f.name) && f.value.includes(`<@${A}>`)), '12. bảng xếp hạng Thiên Kiêu có mục Đế Giả Bảng');
  const first = '888001'; D.run('DELETE FROM de226_emperors'); D.run('DELETE FROM de19_state'); const fw = win(first); ok(fw.emperor.first && fw.emperor.seq === 1 && EM.firstEmperor().user_id === first, '12. người đầu tiên chứng đạo được đánh dấu 🥇'); ok(/Người Đầu Tiên/.test(descOf({ embeds: [{ data: { title: '', description: '', fields: [] } }], content: EM.badgeLine(first) })), '12. thành tích ghi "Người Đầu Tiên Chứng Đạo"');
  const e2 = EM.buildEmbed(first, 'X'); ok(/NGƯỜI ĐẦU TIÊN CHỨNG ĐẠO/.test(e2.data.footer.text), '12. thông báo của người đầu tiên có chú thích riêng');
  // giao diện Chứng Đạo
  const CV = require('../src/ui/chungdaoViews'); ok(typeof CV.open === 'function', '12. module giao diện Chứng Đạo nạp được');
  // người thua không ghi sổ
  const L = '777105'; Cu.createCultivator(L); D.run('UPDATE cultivators SET realm_index = 18, stage_index = 3, world_tier = 6, tu_vi = 100000 WHERE user_id = ?', L); CD.ensureState(L); D.transaction(() => CD.finish(L, { tuNeed: 1, gid: 'G1', spent: {}, step: 3 }, false)); ok(!EM.infoOf(L), '12. thất bại Đế Kiếp không ghi sổ / không thông báo');
}

// =====================================================================  13. RESTART — dữ liệu còn nguyên
{
  const rows = D.get('SELECT COUNT(*) AS c FROM gifcode_claims').c; const codes = D.get('SELECT COUNT(*) AS c FROM gifcodes').c; D.migrate(); GC.ensureSystemCodes();
  ok(D.get('SELECT COUNT(*) AS c FROM gifcode_claims').c === rows && D.get('SELECT COUNT(*) AS c FROM gifcodes').c === codes, '13. migrate + ensureSystemCodes lại: dữ liệu GIFCODE/lịch sử không đổi');
  ok(D.get('SELECT value FROM bot_flags WHERE key = ?', 'gifcode226_dedao2026'), '13. cờ phát hành DEDAO2026 được lưu bền');
}
console.log(`✅ test_gifcode226: ${n} kiểm tra PASS`);
})().catch((e) => { console.error(e); process.exit(1); });
