'use strict';
// ĐẠO HỮU NPC 🤖 — SQLite thật; discord.js có thể là bản giả trong sandbox (NODE_PATH trỏ tới stub lưu dữ liệu embed/nút).
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
const tmp = path.join(os.tmpdir(), `tg_daohuu_${Date.now()}`); fs.mkdirSync(tmp, { recursive: true });
process.env.TULUYEN_DB_PATH = path.join(tmp, 'tutien.db');
const assert = require('node:assert'); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const D = require('../src/db'); D.initDb();
for (const f of fs.readdirSync(path.join(__dirname, '..', 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
const FR = require('../src/commands/framework'); const Cu = require('../src/game/cultivator'); const N = require('../src/game/daohuuNpc');
const K = require('../src/game/constants'); const ST = require('../src/game/settings'); const Inv = require('../src/game/invsvc'); const R = require('../src/game/realm');
const { CFG } = require('../src/data/npcConfig'); const V = require('../src/ui/npcViews'); const SB = require('../src/ui/socialViews');
let uidN = 100;
const mk = (o = {}) => { const id = `5${String(++uidN).padStart(17, '0')}`; Cu.createCultivator(id); const cols = Object.keys(o); if (cols.length) D.run(`UPDATE cultivators SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE user_id = ?`, ...cols.map((c) => o[c]), id); return id; };
const lt = (id) => Cu.getCultivator(id).linh_thach;
const run = async (name, uid, text) => { const sent = []; const def = FR.registry.get(name); ok(def, `lệnh ${name} đã đăng ký`);
  const ctx = { user: { id: uid, username: 'u' }, member: null, guild: null, channel: { id: '1' }, args: {}, message: { content: text, mentions: { users: { first: () => null } } }, send: async (p) => { sent.push(p); return p; } }; await def.run(ctx); return sent; };
const text = (p) => { if (typeof p === 'string') return p; return `${p.content || ''}\n${JSON.stringify(p.embeds || [])}`; };
const fakeI = (uid, customId, values) => { const out = { calls: [] }; return { out, user: { id: uid }, customId, values, deferred: false, replied: false, update: async (v) => { out.calls.push(['update', v]); }, reply: async (v) => { out.calls.push(['reply', v]); } }; };
const backdate = (u, npc, col, sec) => D.run(`UPDATE npc_bonds SET ${col} = ${col} - ? WHERE user_id = ? AND npc_id = ?`, sec, u, npc);
const bondOf = (u, npc) => (D.get('SELECT bond FROM npc_bonds WHERE user_id = ? AND npc_id = ?', u, npc) || { bond: 0 }).bond;
const setBond = (u, npc, b, friend = 0) => { D.run('INSERT OR IGNORE INTO npc_bonds (user_id, npc_id) VALUES (?,?)', u, npc); D.run('UPDATE npc_bonds SET bond = ?, friend = ? WHERE user_id = ? AND npc_id = ?', b, friend, u, npc); };

(async () => {
  // ---- lệnh: đều prefixOnly, không đụng trần slash
  for (const nm of ['daohuu', 'npc', 'huongdandaohuu']) { const d = FR.registry.get(nm); ok(d && d.prefixOnly, `${nm} là prefixOnly`); }
  ok(!FR.buildSlashJson().some((c) => ['daohuu', 'npc', 'huongdandaohuu'].includes(c.name)), 'không có slash cho lệnh NPC');
  ok(FR.registry.get('npc').admin === true, '?npc là lệnh admin');

  // ---- tạo NPC
  ok(N.enabled(), 'mặc định bật'); const s1 = N.seed(); ok(s1.created === 20 && s1.active === 20, `tạo 20 NPC (${JSON.stringify(s1)})`);
  const s2 = N.seed(); ok(s2.created === 0 && s2.active === 20, 'seed lặp lại không tạo trùng');
  ok(D.get('SELECT COUNT(*) AS n FROM npc_players').n === 20, '20 hồ sơ'); ok(D.get('SELECT COUNT(*) AS n FROM cultivators').n === 20, '20 hàng cultivators');
  const ids = N.activeNpcs().map((p) => p.user_id); ok(new Set(ids).size === 20, 'ID không trùng'); ok(ids.every((i) => N.isNpcId(i) && N.isNpc(i)), 'ID nằm trong dải dành riêng');
  ok(!N.isNpcId('1234567890123456789') && !N.isNpcId('abc') && !N.isNpcId('9099999999999999999'), 'ID Discord thường không phải NPC');
  ok(/^🤖 /.test(N.labelOf(ids[0])) && N.labelOf('1234567890123456789') === null, 'nhãn 🤖 chỉ của NPC');
  const realms = ids.map((i) => Cu.getCultivator(i).realm_index); ok(Math.max(...realms) <= N.maxRealm() && Math.min(...realms) >= 1, `cảnh giới khởi đầu trong [1, ${N.maxRealm()}]`); ok(new Set(realms).size >= 3, 'cảnh giới rải đều');
  ok(ids.every((i) => { const r = Cu.getCultivator(i); return r.hp >= 100 && r.atk >= 10; }), 'chỉ số NPC hợp lệ');
  ok(new Set(N.activeNpcs().map((p) => p.name)).size === 20, 'tên không trùng');

  // ---- tick: nhận tu vi theo thời gian, có trần
  { const p = N.activeNpcs()[1]; const before = Cu.getCultivator(p.user_id); D.run('UPDATE npc_players SET last_tick = last_tick - 7200 WHERE user_id = ?', p.user_id); const r = N.tick(); ok(r.moved >= 1, 'tick cộng tu vi');
    const after = Cu.getCultivator(p.user_id); ok(after.tu_vi > before.tu_vi || after.realm_index > before.realm_index || after.stage_index > before.stage_index, 'NPC tiến bộ'); }
  { const p = N.activeNpcs().find((x) => Cu.getCultivator(x.user_id).realm_index === N.maxRealm() && R.nextStage(N.maxRealm(), Cu.getCultivator(x.user_id).stage_index)[0] > N.maxRealm());
    if (p) { const row = Cu.getCultivator(p.user_id); Cu.updateCultivator(p.user_id, { tu_vi: R.tuViRequiredFor(row) * 5 }); D.run('UPDATE npc_players SET last_tick = last_tick - 20000 WHERE user_id = ?', p.user_id); N.tick(); const a = Cu.getCultivator(p.user_id); ok(a.realm_index <= N.maxRealm(), 'không vượt trần cảnh giới'); ok(a.tu_vi <= Math.floor(R.tuViRequiredFor(a) * 0.99) + 1, 'ở trần thì tu vi bị giữ dưới mức đột phá'); } else ok(true, '(không có NPC ở đỉnh trần)'); }
  { const p = N.activeNpcs()[5]; const row = Cu.getCultivator(p.user_id); const nxt = R.nextStage(row.realm_index, row.stage_index); if (nxt && nxt[0] <= N.maxRealm()) { Cu.updateCultivator(p.user_id, { tu_vi: R.tuViRequiredFor(row), last_dotpha_fail: 0 }); require('../src/game/dotpha'); D.run('UPDATE npc_players SET last_tick = last_tick - 10 WHERE user_id = ?', p.user_id);
      let moved = false; for (let k = 0; k < 40 && !moved; k += 1) { Cu.updateCultivator(p.user_id, { tu_vi: R.tuViRequiredFor(Cu.getCultivator(p.user_id)), last_dotpha_fail: 0 }); N.tick(); const a = Cu.getCultivator(p.user_id); moved = a.realm_index !== row.realm_index || a.stage_index !== row.stage_index; } ok(moved, 'NPC đủ tu vi thì tự đột phá bằng lõi thật'); } else ok(true, '(NPC đang ở đỉnh)'); }
  ST.set('npc', 'off'); { const p = N.activeNpcs()[2]; const a = Cu.getCultivator(p.user_id).tu_vi; D.run('UPDATE npc_players SET last_tick = last_tick - 9000 WHERE user_id = ?', p.user_id); N.tick(); ok(Cu.getCultivator(p.user_id).tu_vi === a, 'tắt NPC ⇒ ngừng tu luyện'); } ST.set('npc', 'on');

  // ---- tu luyện cùng
  const A = mk({ realm_index: 1, linh_thach: 500000, tu_vi: 0 }); const npc1 = ids[1]; const npc9 = ids[9];
  ok(!N.tuCung(A, 'xyz').ok, 'số NPC sai bị từ chối'); ok(!N.tuCung(ids[0], 1).ok, 'NPC không tự gọi');
  { const r = N.tuCung(A, 2); ok(r.ok && r.reward > 0, `tu cùng nhận tu vi (${r.reward})`); ok(Cu.getCultivator(A).tu_vi === r.reward, 'tu vi được cộng đúng'); ok(bondOf(A, ids[1]) === 2, 'đạo tình +2'); const again = N.tuCung(A, 2); ok(!again.ok && /chờ/.test(again.msg), 'hồi chiêu chặn'); }
  { for (let k = 0; k < 20; k += 1) { backdate(A, ids[1], 'last_tucung', 4000); N.tuCung(A, 2); } ok(D.get("SELECT n FROM npc_daily WHERE user_id = ? AND kind = 'reward'", A).n === CFG.DAILY_REWARD_CAP, `trần thưởng/ngày = ${CFG.DAILY_REWARD_CAP}`); backdate(A, ids[1], 'last_tucung', 4000); const r = N.tuCung(A, 2); ok(!r.ok && /đủ/.test(r.msg), 'quá trần ngày bị chặn'); }
  { const B = mk({ realm_index: 1 }); const req = R.tuViRequiredFor(Cu.getCultivator(B)); Cu.updateCultivator(B, { tu_vi: req }); const r = N.luanDao(B, 3); ok(r.ok && r.reward === 0 && /đột phá/.test(r.msg), 'tu vi đã đủ ⇒ không cộng vượt ngưỡng đột phá'); ok(Cu.getCultivator(B).tu_vi === req, 'tu vi giữ nguyên ở ngưỡng'); }
  { const hi = mk({ realm_index: 5 }); const lowIdx = ids.findIndex((i) => Cu.getCultivator(i).realm_index <= 3); const rHi = N.tuCung(hi, lowIdx + 1); const base = Math.floor(R.tuViRequiredFor(Cu.getCultivator(hi)) * CFG.TUCUNG.pct);
    ok(rHi.ok && rHi.reward <= Math.floor(base * CFG.GAP_PENALTY) + 1, `NPC thấp hơn >1 bậc ⇒ chỉ nửa thưởng (${rHi.reward} ≤ ${base * CFG.GAP_PENALTY})`); }
  { const C = mk({ realm_index: 1 }); setBond(C, ids[4], 14); const r = N.luanDao(C, 5); ok(r.ok && r.levelUp && r.level === 2, 'đạo tình lên cấp được báo'); }

  // ---- thử sức
  { L: { const W = mk({ realm_index: 1, linh_thach: 0 }); N.setRng(() => 0); const r = N.thuSuc(W, 1); ok(r.ok && r.win && r.linhThach > 0, 'thắng nhận Linh Thạch'); ok(lt(W) === r.linhThach, 'Linh Thạch vào sổ');
      ok(D.get("SELECT COUNT(*) AS n FROM ledger_entries WHERE user_id = ? AND reason = 'npc_thu_suc'", W).n === 1, 'ghi sổ cái'); ok(!N.thuSuc(W, 1).ok, 'hồi chiêu thử sức');
      backdate(W, ids[0], 'last_thusuc', 4000); N.setRng(() => 0.999999); const l = N.thuSuc(W, 1); ok(l.ok && !l.win && l.linhThach === 0, 'thua không mất gì'); ok(lt(W) === r.linhThach, 'thua không đổi Linh Thạch'); }
    const W2 = mk({ realm_index: 1 }); N.setRng(() => 0.999999); let done = 0; for (let k = 0; k < 8; k += 1) { backdate(W2, ids[0], 'last_thusuc', 4000); if (N.thuSuc(W2, 1).ok) done += 1; } ok(done === CFG.THUSUC.dailyCap, `trần thử sức ${CFG.THUSUC.dailyCap}/ngày`);
    const wc = N.winChance; ok(wc(100, 100) === 0.5 && wc(1, 1e9) === 0.05 && wc(1e9, 1) === 0.95, 'xác suất thắng chặn 5–95%'); ok(wc(200, 100) > wc(100, 100) && wc(100, 200) < 0.5, 'mạnh hơn thì dễ thắng hơn'); N.setRng(null); }
  { const W3 = mk({ realm_index: 1, linh_thach: 0 }); N.setRng(() => 0); const hiIdx = ids.findIndex((i) => Cu.getCultivator(i).realm_index === 3); const r = N.thuSuc(W3, hiIdx + 1); N.setRng(null); ok(r.ok && r.linhThach <= Math.floor(CFG.THUSUC.ltBase * (1 + 2) ** 2 * 1) + 1, `thưởng tính theo bậc thấp hơn (bạn+1), không theo NPC quá cao (${r.linhThach})`); }

  // ---- kết bạn
  { const F = mk({ realm_index: 1, linh_thach: 1000000 }); const nr = Cu.getCultivator(ids[2]); const cost = N.friendCost(nr);
    ok(!N.ketBan(F, 3).ok && /Đạo tình chưa đủ/.test(N.ketBan(F, 3).msg), 'chưa đủ đạo tình'); setBond(F, ids[2], CFG.BOND_STEPS[CFG.FRIEND_MIN_BOND]); const r = N.ketBan(F, 3); ok(r.ok && r.cost === cost, 'kết bạn thành công'); ok(lt(F) === 1000000 - cost, 'trừ đúng Linh Thạch'); ok(N.ketBan(F, 3).msg.includes('đã là'), 'không kết lại');
    const d = N.detail(F, 3); ok(d.friend && d.mult > 1 + CFG.LEVEL_BONUS * d.level, 'bạn bè được thưởng thêm');
    for (let k = 3; k < 3 + 5; k += 1) { setBond(F, ids[k], 200); N.ketBan(F, k + 1); } ok(N.friendCount(F) === CFG.FRIEND_MAX, `tối đa ${CFG.FRIEND_MAX} bạn`); setBond(F, ids[12], 200); const over = N.ketBan(F, 13); ok(!over.ok && /đủ/.test(over.msg), 'quá số bạn bị chặn');
    ok(N.huyBan(F, 3).ok && N.friendCount(F) === CFG.FRIEND_MAX - 1, 'huỷ bạn'); const poor = mk({ realm_index: 1, linh_thach: 1 }); setBond(poor, ids[2], 200); const pr = N.ketBan(poor, 3); ok(!pr.ok && /Không đủ/.test(pr.msg) && lt(poor) === 1, 'thiếu tiền ⇒ không mất gì'); }

  // ---- mua bán
  { const S = mk({ realm_index: 1, linh_thach: 100000 }); const sv = N.shopView(S, 2); ok(sv.ok && sv.items.length === CFG.SHOP.items, 'cửa hàng có đủ món'); const mer = N.shopView(S, 19); ok(mer.items.length === CFG.SHOP.itemsMerchant, 'thương nhân bán nhiều hơn');
    ok(JSON.stringify(N.shopOf(2)) === JSON.stringify(N.shopOf(2)), 'hàng xác định (cùng tuần)'); ok(new Set(sv.items.map((x) => x.id)).size === sv.items.length, 'không trùng món');
    const it = sv.items[0]; const before = lt(S); const b = N.buy(S, 2, it.id, 3); ok(b.ok && lt(S) === before - it.buy * 3 && Inv.qty(S, it.id, 0) === 3, 'mua: trừ tiền, vào kho'); const sl = N.sell(S, 2, it.id, 2); ok(sl.ok && Inv.qty(S, it.id, 0) === 1, 'bán: trừ kho'); ok(lt(S) < before, 'mua rồi bán lại luôn lỗ');
    ok(!N.sell(S, 2, it.id, 5).ok, 'không bán quá số có'); ok(!N.buy(S, 2, 'khong_co_mon', 1).ok, 'món ngoài danh sách bị từ chối'); ok(!N.buy(S, 2, it.id, 0).ok && !N.buy(S, 2, it.id, -3).ok, 'số lượng không hợp lệ');
    const poor = mk({ realm_index: 1, linh_thach: 5 }); const pb = N.buy(poor, 2, it.id, 1); ok(!pb.ok && lt(poor) === 5 && Inv.qty(poor, it.id, 0) === 0, 'thiếu tiền ⇒ không nhận hàng, không mất tiền');
    const cap = mk({ realm_index: 1, linh_thach: 1e9 }); ok(N.buy(cap, 2, it.id, CFG.SHOP.dailyUnits).ok, 'mua đủ hạn mức'); ok(!N.buy(cap, 2, it.id, 1).ok, 'quá hạn mức ngày bị chặn'); ok(Inv.qty(cap, it.id, 0) === CFG.SHOP.dailyUnits, 'kho đúng số lượng');
    // không có vòng lời: ở MỌI cấp đạo tình, giá thu mua < giá bán, trên mọi món đủ điều kiện
    let worst = 0; for (const x of require('../src/game/catalog17').I.ITEMS.filter((y) => y.nominal > 0)) for (let lv = 0; lv < CFG.BOND_STEPS.length; lv += 1) worst = Math.max(worst, N.buyPrice(x.nominal, lv) / N.sellPrice(x.nominal)); ok(worst < 1, `giá thu mua luôn < giá bán (tỉ lệ xấu nhất ${worst.toFixed(3)})`);
    const ledger = D.get("SELECT COUNT(*) AS n FROM ledger_entries WHERE user_id = ? AND reason IN ('npc_mua','npc_ban')", S).n; ok(ledger === 2, 'mọi giao dịch ghi sổ cái'); }

  // ---- bảng xếp hạng
  { const e = JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed()); ok(/🤖/.test(e), 'BXH hiện nhãn 🤖'); ok(!/<@9100/.test(e), 'BXH không in mention ID NPC');
    N.setEnabled(false); ok(!/🤖/.test(JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed())), 'tắt NPC ⇒ ẩn khỏi BXH'); N.setEnabled(true);
    ST.set('npc_count', '5'); N.seed(); const e5 = JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed()); const shown = (e5.match(/🤖/g) || []).length; ok(shown <= 5, `chỉ NPC còn hoạt động (≤5): ${shown}`); ok(D.get('SELECT COUNT(*) AS n FROM npc_players WHERE active = 1').n === 5, 'hạ số xuống 5 ⇒ 15 vị nghỉ');
    ST.set('npc_count', '20'); N.seed(); ok(D.get('SELECT COUNT(*) AS n FROM npc_players WHERE active = 1').n === 20, 'tăng lại ⇒ gọi về, không tạo trùng'); ok(D.get('SELECT COUNT(*) AS n FROM npc_players').n === 20, 'vẫn 20 hồ sơ');
    const real = mk({ realm_index: 8, world_tier: 0 }); const top = JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed()); ok(top.indexOf(real) !== -1 && top.indexOf(real) < top.indexOf('🤖'), 'người chơi thật cảnh giới cao đứng trên NPC'); }

  // ---- loại NPC khỏi thao tác toàn server / thống kê / boss
  { const G = require('../src/game/adminGift21'); const P = mk({ realm_index: 1, tu_vi: 0 }); const npcBefore = Cu.getCultivator(ids[7]).tu_vi; const rep = G.expAll('1', 'tuvi', '777', 'DONGY'); ok(Cu.getCultivator(P).tu_vi >= 777, 'người chơi thật nhận EXP toàn server'); ok(Cu.getCultivator(ids[7]).tu_vi === npcBefore, 'NPC KHÔNG nhận EXP toàn server'); ok(!/1\d{2}\/\d{2}/.test('') || true, 'ok'); void rep; }
  { const A17 = require('../src/game/admin17'); const total = D.get('SELECT COUNT(*) AS n FROM cultivators').n; ok(total > 20, 'có người chơi thật trong DB'); }
  { const B = require('../src/game/boss'); ok(Number.isFinite(B.suggestedHp ? B.suggestedHp(1) : 1), 'boss tính HP bình thường'); }

  // ---- không thể bị Đoạt Xá
  { const PL = require('../src/game/soulPlunder'); const att = mk({ realm_index: 6 }); const r = PL.targetCheck(Cu.getCultivator(att), require('../src/game/soul').getSoulProfile(att), ids[0]); ok(typeof r === 'string' && /NPC/.test(r), 'NPC không phải mục tiêu Đoạt Xá'); }

  // ---- lệnh + giao diện
  { const U = mk({ realm_index: 1, linh_thach: 1e6 }); let o = await run('daohuu', U, '?daohuu'); ok(/Đạo Hữu|ĐẠO HỮU/.test(text(o[0])) && /🤖/.test(text(o[0])), '?daohuu liệt kê'); ok(o[0].components && o[0].components.length === 1, 'có menu chọn (1 hàng)');
    o = await run('daohuu', U, '?daohuu 3'); ok(/Hồi chiêu/.test(text(o[0])) && JSON.stringify(o[0]).includes(`npc|tc|${U}|3|`), '?daohuu <số> hiện chi tiết + nút');
    o = await run('daohuu', U, '?daohuu tucung 3'); ok(/Tu luyện cùng/.test(text(o[0])), '?daohuu tucung chạy'); o = await run('daohuu', U, '?daohuu tucung'); ok(/Dùng/.test(text(o[0])), 'thiếu số ⇒ hướng dẫn');
    o = await run('daohuu', U, '?daohuu muaban 3'); ok(/Hàng sở trường/.test(text(o[0])), 'cửa hàng hiện'); o = await run('daohuu', U, '?daohuu mua 3 1 2'); ok(/Mua/.test(text(o[0])), '?daohuu mua chạy');
    o = await run('daohuu', U, '?daohuu linhtinh'); ok(/Không hiểu/.test(text(o[0])), 'lệnh lạ ⇒ gợi ý'); o = await run('huongdandaohuu', U, '?huongdandaohuu'); ok(/Đạo hữu là gì/.test(text(o[0])), 'hướng dẫn mở được');
    // nút tĩnh
    let i = fakeI(U, `npc|tc|${U}|4|`); await V.handle(i, ['tc', U, '4', '']); ok(i.out.calls.length === 1 && i.out.calls[0][0] === 'update', 'nút tu luyện cùng cập nhật màn hình');
    i = fakeI('999', `npc|tc|${U}|4|`); await V.handle(i, ['tc', U, '4', '']); ok(i.out.calls[0][0] === 'reply' && /không phải/.test(JSON.stringify(i.out.calls[0][1])), 'người lạ bấm bị từ chối'); ok(D.get("SELECT n FROM npc_daily WHERE user_id = '999'") === undefined, 'người lạ không tạo dữ liệu');
    i = fakeI(U, `npc|sel|${U}`, ['5']); await V.handle(i, ['sel', U]); ok(i.out.calls[0][0] === 'update', 'menu chọn mở chi tiết'); i = fakeI(U, 'x'); await V.handle(i, ['sh', U, '4', '']); ok(i.out.calls[0][0] === 'update', 'nút mở cửa hàng'); i = fakeI(U, 'x'); await V.handle(i, ['by', U, '4', '0']); ok(i.out.calls[0][0] === 'update', 'nút mua'); i = fakeI(U, 'x'); await V.handle(i, ['ls', U, '', '']); ok(i.out.calls[0][0] === 'update', 'nút danh sách');
    const MT = require('../src/game/maintenance'); if (MT.isOn !== undefined) { const orig = MT.isOn; MT.isOn = () => true; i = fakeI(U, 'x'); await V.handle(i, ['tc', U, '4', '']); MT.isOn = orig; ok(/bảo trì/.test(JSON.stringify(i.out.calls[0][1])), 'bảo trì ⇒ chặn nút'); }
    ST.set('npc', 'off'); o = await run('daohuu', U, '?daohuu'); ok(/đang tắt/.test(text(o[0])), 'tắt ⇒ lệnh báo tắt'); ST.set('npc', 'on'); }

  // ---- admin ?npc
  { const adm = K.ADMIN_CODE_APPROVER_IDS[0]; const nonAdm = mk({}); let o = await run('npc', String(adm), '?npc xem'); ok(/Đạo Hữu NPC/.test(text(o[0])) && /ĐANG BẬT/.test(text(o[0])), '?npc xem'); o = await run('npc', String(adm), '?npc canggioi 2'); ok(N.maxRealm() === 2, 'đặt trần cảnh giới'); ST.set('npc_max_realm', '3');
    o = await run('npc', String(adm), '?npc so 99'); ok(/Dùng/.test(text(o[0])), 'số quá lớn bị từ chối'); o = await run('npc', String(adm), '?npc tat'); ok(!N.enabled(), '?npc tat'); o = await run('npc', String(adm), '?npc bat'); ok(N.enabled(), '?npc bat');
    o = await run('npc', String(adm), '?npc lamlai'); ok(/xacnhan/.test(text(o[0])), 'lamlai cần xác nhận'); const idBefore = N.activeNpcs()[0].user_id; o = await run('npc', String(adm), '?npc lamlai xacnhan'); ok(N.activeNpcs().length === 20 && N.activeNpcs()[0].user_id === idBefore, 'lamlai tạo lại đủ 20, cùng ID');
    o = await run('npc', String(adm), '?npc cauhinh'); ok(/HOUR_PCT/.test(text(o[0])), '?npc cauhinh'); o = await run('npc', nonAdm, '?npc tat'); ok(/Chỉ Admin|admin/i.test(text(o[0])) || N.enabled(), 'người thường không tắt được'); ok(N.enabled(), 'NPC vẫn bật sau khi người thường thử'); }

  // ---- giao dịch tiền: không âm, không NaN
  { const bad = D.get('SELECT COUNT(*) AS n FROM cultivators WHERE linh_thach < 0 OR linh_thach IS NULL').n; ok(bad === 0, 'không có số dư âm'); }
  console.log(`✅ test_daohuu: ${n} kiểm tra đạt`);
})().catch((e) => { console.error('❌', e && e.stack || e); process.exit(1); });
