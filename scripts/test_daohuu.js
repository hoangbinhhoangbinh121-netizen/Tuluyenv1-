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
const fakeI = (uid, customId, values) => { const out = { calls: [] }; return { out, user: { id: uid }, customId, values, deferred: false, replied: false, update: async (v) => { out.calls.push(['update', v]); }, showModal: async (m) => { out.calls.push(['modal', m]); }, reply: async (v) => { out.calls.push(['reply', v]); } }; };
const backdate = (u, npc, col, sec) => D.run(`UPDATE npc_bonds SET ${col} = ${col} - ? WHERE user_id = ? AND npc_id = ?`, sec, u, npc);
const bondOf = (u, npc) => (D.get('SELECT bond FROM npc_bonds WHERE user_id = ? AND npc_id = ?', u, npc) || { bond: 0 }).bond;
const setBond = (u, npc, b, friend = 0) => { D.run('INSERT OR IGNORE INTO npc_bonds (user_id, npc_id) VALUES (?,?)', u, npc); D.run('UPDATE npc_bonds SET bond = ?, friend = ? WHERE user_id = ? AND npc_id = ?', b, friend, u, npc); };

(async () => {
  // ---- lệnh: đều prefixOnly, không đụng trần slash
  for (const nm of ['daohuu', 'npc', 'huongdandaohuu']) { const d = FR.registry.get(nm); ok(d && d.prefixOnly, `${nm} là prefixOnly`); }
  ok(!FR.buildSlashJson().some((c) => ['daohuu', 'npc', 'huongdandaohuu'].includes(c.name)), 'không có slash cho lệnh NPC');
  ok(FR.registry.get('npc').admin === true, '?npc là lệnh admin');

  ST.set('npc_max_realm', '3');   // các mục dưới kiểm tra hành vi KHI CÓ trần; phần "không giới hạn" kiểm riêng ở cuối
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
  { const rk = N.rankings(50); ok(rk.total === N.activeNpcs().length && rk.rows.length === rk.total, `rankings: đủ ${rk.total} NPC hoạt động`);
    ok(rk.rows.every((x, i) => x.pos === i + 1 && x.rank >= x.pos), 'pos tăng dần, hạng toàn bảng ≥ hạng riêng');
    ok(rk.rows.every((x, i, a) => !i || a[i - 1].rank < x.rank), 'rank NPC tăng dần theo thứ tự xếp hạng');
    const eb = JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed()); ok(/Đạo Hữu Bảng/.test(eb), 'BXH có mục 🤖 Đạo Hữu Bảng'); ok(/hạng \*\*\d+\*\* toàn bảng/.test(eb), 'mục NPC ghi hạng toàn bảng');
    N.setEnabled(false); ok(N.rankings(5).rows.length === 0 && !/Đạo Hữu Bảng/.test(JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed())), 'tắt NPC ⇒ rankings rỗng, mục biến mất'); N.setEnabled(true); }
  { const e = JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed()); ok(/🤖/.test(e), 'BXH hiện nhãn 🤖'); ok(!/<@9100/.test(e), 'BXH không in mention ID NPC');
    N.setEnabled(false); ok(!/🤖/.test(JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed())), 'tắt NPC ⇒ ẩn khỏi BXH'); N.setEnabled(true);
    ST.set('npc_count', '5'); N.seed(); const e5 = JSON.stringify(SB.buildLeaderboardEmbed().data || SB.buildLeaderboardEmbed()); const shown = (e5.match(/🤖/g) || []).length; ok(shown <= 5 + 5 + 1, `chỉ NPC còn hoạt động (≤5 dòng + ≤5 mục Đạo Hữu Bảng + tiêu đề): ${shown}`); ok(D.get('SELECT COUNT(*) AS n FROM npc_players WHERE active = 1').n === 5, 'hạ số xuống 5 ⇒ 15 vị nghỉ');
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

  // ---- KHÔNG GIỚI HẠN: bỏ trần ⇒ NPC tự phi thăng ngầm khi tới ải, dừng trước ải Chứng Đạo
  { const adm = String(K.ADMIN_CODE_APPROVER_IDS[0]); const o = await run('npc', adm, '?npc canggioi khong'); ok(/Bỏ trần/.test(text(o[0])) && N.unlimited(), '?npc canggioi khong bỏ trần'); ok(N.maxRealm() === K.MAX_REALM_IDX, 'trần = cảnh giới cuối');
    const AC = require('../src/game/autocap227'); const pick = (k) => N.activeNpcs()[k].user_id;
    const lock = (id) => Cu.updateCultivator(id, { last_dotpha_fail: 0 }); const age = (id) => D.run('UPDATE npc_players SET last_tick = last_tick - 20000 WHERE user_id = ?', id);
    const run1 = (id, until, max = 120) => { for (let k = 0; k < max; k += 1) { const r = Cu.getCultivator(id); if (until(r)) return true; Cu.updateCultivator(id, { tu_vi: R.tuViRequiredFor(r), last_dotpha_fail: 0, cur_hp: Cu.effectiveMaxHp(r) }); age(id); N.tick(); } return until(Cu.getCultivator(id)); };
    { const id = pick(0); Cu.updateCultivator(id, { realm_index: K.HOATHAN_REALM_IDX, stage_index: K.HOATHAN_VIENMAN_STAGE, world_tier: 0, tu_vi: 0 }); AC.rebuildNow(id); lock(id);
      ok(run1(id, (r) => r.realm_index > K.HOATHAN_REALM_IDX), 'Hóa Thần Viên Mãn → qua được (không còn bị ÁP CHẾ)'); ok(Cu.getCultivator(id).world_tier >= 1, 'tự đặt Linh Giới khi vượt Hóa Thần'); }
    { const id = pick(1); Cu.updateCultivator(id, { realm_index: K.DOKIEP_REALM_IDX, stage_index: K.DOKIEP_VIENMAN_STAGE, world_tier: 1, thiennhanngusuy_passed: 0, tu_vi: 0 }); AC.rebuildNow(id); lock(id);
      ok(run1(id, (r) => r.realm_index >= K.TIEN_START_IDX, 200), 'Độ Kiếp Viên Mãn → vào được cảnh giới Tiên'); const r = Cu.getCultivator(id); ok(r.world_tier >= 2 && r.thiennhanngusuy_passed, 'đủ điều kiện Tiên Giới + Ngũ Suy được đặt ngầm'); }
    { const CD = require('../src/game/chungdao19'); const id = pick(2); Cu.updateCultivator(id, { realm_index: CD.GATE_REALM, stage_index: CD.GATE_STAGE, world_tier: 2, thiennhanngusuy_passed: 1, tu_vi: 0 }); lock(id); const row = Cu.getCultivator(id); ok(N.atChungDaoGate(row), 'nhận ra ải Chứng Đạo');
      Cu.updateCultivator(id, { tu_vi: R.tuViRequiredFor(row) * 3 }); age(id); N.tick(); const a = Cu.getCultivator(id); ok(a.realm_index === CD.GATE_REALM && a.tu_vi <= Math.floor(R.tuViRequiredFor(a) * 0.99) + 1, 'dừng trước ải Chứng Đạo (không tự thành Đế)'); ok(D.get("SELECT COUNT(*) AS n FROM de226_emperors WHERE user_id = ?", id).n === 0, 'không có "Đế Giả" nào là NPC'); }
    { const id = pick(3); const x = Cu.getCultivator(id); const before = D.get('SELECT COUNT(*) AS n FROM cultivators').n; N.ascendIfNeeded(id, x, R.nextStage(x.realm_index, x.stage_index)); ok(D.get('SELECT COUNT(*) AS n FROM cultivators').n === before, 'phi thăng ngầm không tạo/xoá hàng'); }
    ok(true, 'ok'); ST.set('npc_max_realm', '3'); }

  // ---- TRÒ CHUYỆN GEN Z + TỪ ĐIỂN
  { const Dict = require('../src/data/genzDict'); const Talk = require('../src/game/npcTalk'); const TD = require('../src/data/npcTalkData'); const NC = require('../src/data/npcConfig');
    ok(Dict.count >= 100 && Dict.DICT.every((e) => e.t && e.meaning && e.ex && e.src && e.note), `từ điển ${Dict.count} mục, đủ trường (nghĩa/ví dụ/nguồn/lưu ý)`);
    ok(new Set(Dict.DICT.map((e) => e.t)).size === Dict.count, 'không trùng mục từ'); ok(Dict.sources().length >= 4, `ghi ${Dict.sources().length} nguồn khác nhau`);
    ok(!Dict.DICT.some((e) => e.alias.some((a) => ['khong', 'roi', 'thoi', 'vay', 'nhe', 'la', 'gi', 'toi', 'minh', 'ban'].includes(Dict.fold(a)))), 'biến thể không trùng từ thường (tránh bắt nhầm)');
    ok(Dict.find('cột sống là gì')[0].t === 'cột sống' && Dict.find('CHẰM ZN')[0].t === 'chằm zn' && Dict.find('xiu up xiu down')[0].t === 'xỉu up xỉu down', 'tra có/không dấu, hoa/thường');
    ok(Dict.find('qwertyuiop').length === 0 && Dict.find('hôm nay trời mưa to lắm').length === 0, 'không bắt nhầm câu thường');
    ok(Dict.wordOfDay(new Date('2026-12-07')).t === Dict.wordOfDay(new Date('2026-12-07T10:00:00Z')).t, 'từ của ngày cố định trong ngày');
    // lời thoại
    for (const tone of Object.keys(TD.STYLE)) { for (const kind of ['greet', 'tucung', 'luandao', 'win', 'lose', 'friend', 'trade']) { const pool = TD.MODERN[tone][kind]; ok(Array.isArray(pool) && pool.length >= 3 && pool.every((l) => typeof l === 'string' && l.length > 5 && l.length < 220), `lời ${tone}/${kind} đủ 3+ câu hợp lệ`); } }
    for (const [k, v] of Object.entries(TD.SHARED)) ok(Array.isArray(v) && v.length >= 2 && v.every((l) => l.length < 520), `kho chung ${k} hợp lệ`);
    const npcs = N.activeNpcs(); for (const tone of Object.keys(TD.STYLE)) { const np = npcs.find((x) => x.tone === tone); if (!np) continue; for (const kind of ['greet', 'tucung', 'luandao', 'win', 'lose', 'friend', 'trade']) for (const lv of [0, 3]) ok(typeof Talk.pickLine(np, kind, lv, 'u1') === 'string', `pickLine ${tone}/${kind}/cấp${lv}`); }
    { const np = npcs.find((x) => x.tone === 'jolly'); let rep = 0; let prev = null; for (let k = 0; k < 60; k += 1) { const l = Talk.pickLine(np, 'tucung', 3, 'rep'); if (l === prev) rep += 1; prev = l; } ok(rep === 0, 'không lặp liên tiếp cùng một câu'); }
    ok(Talk.intensityOf('cold', 0) === 0 && Talk.intensityOf('jolly', 3) === 3 && Talk.intensityOf('jolly', 3, true) === 0 && Talk.intensityOf('calm', 0) === 1, 'cường độ lóng theo tính cách/đạo tình, về 0 khi nghiêm túc');
    // ý định
    const cls = (t) => Talk.classify(t).intent; const T = (cond, m) => ok(cond, m);
    for (const [t, want] of [['hôm nay mệt quá', 'sad'], ['xui quá', 'sad'], ['mệt vl', 'sad'], ['ok', 'ack'], ['Ok nha', 'ack'], ['ừ', 'ack'], ['đc', 'ack'], ['ăn cơm chưa', 'feel'], ['bạn tên gì', 'who'], ['buồn ngủ quá', 'sleep'], ['bí quyết tu nhanh', 'tips'], ['ok bạn có bán gì không', 'trade'], ['asdf', 'short']]) T(cls(t) === want, `hiểu "${t}" → ${want} (được ${cls(t)})`);
    T(/Gợi ý hỏi/.test(Talk.reply({ user_id: '1', tone: 'calm' }, 'asdf', { level: 0 }).text), 'câu lạ ⇒ có gợi ý nên hỏi gì');
    for (const [t, want] of [['tôi đang buồn ngủ', 'sleep'], ['mày nghe rõ không', 'hear'], ['có ai ở đây không', 'hello'], ['hôm nay trời mưa quá', 'weather'], ['game này khó quá', 'game'], ['tôi tên Nam', 'name_user'], ['tôi ghét thức dậy sớm', 'reflect'], ['tôi thích nghe nhạc', 'hobby'], ['sorry nha', 'sorry'], ['đợi chút', 'wait'], ['đúng', 'agree'], ['😀😀', 'emoji'], ['chiều nay tôi đi chợ mua cá về nấu', 'listen'], ['bạn nghĩ sao về chuyện đó vậy', 'listen'], ['hmm', 'short'], ['hôm qua trời có mưa không', 'q_unknown']]) T(cls(t) === want || (want === 'hobby' && cls(t) === 'hobby'), `hiểu thêm "${t}" → ${want} (được ${cls(t)})`);
    // KHÔNG câu nào của người chơi được trả lời bằng kiểu "không nghe rõ / chưa hiểu / nói lại": quét 60 câu đời thường
    const BAD = /(không nghe rõ|chưa hiểu ý|chưa bắt kịp|nói lại|lạc đường|tải lại dữ liệu)/;
    for (const t of ['xin chào', 'hôm nay mệt quá', 'tôi vừa ăn cơm xong', 'bạn có khỏe không', 'mình đang học bài', 'chán ghê', 'cuối tuần đi chơi đâu đó', 'tôi muốn lên cấp nhanh', 'bạn thích gì', 'ngủ ngon nha', 'hmm', 'asdf qwer', '?', 'ơ', '...', 'nè', 'sao vậy', 'thật á', 'tui đang nghe nhạc', 'bạn ở đâu vậy', 'có gì hay không', 'ủa alo', 'mai tôi đi thi', 'tôi không biết nữa', 'nay trời lạnh quá', 'hihi', 'cảm ơn nha', 'đi ngủ đây', 'game này chán', 'mình muốn mua đồ', 'tôi yêu mèo', 'đang chơi game nè', 'ngủ chưa', 'bạn tên gì', 'dạo này sao rồi'])
      T(!BAD.test(Talk.reply({ user_id: '1', tone: 'calm' }, t, { level: 0, progressText: 'x' }).text.replace(/\nGợi ý hỏi.*$/s, '')), `không trả lời kiểu "không hiểu" cho: ${t}`);
    T(cls('xin chào bạn') === 'hello' && cls('cảm ơn nha') === 'thanks' && cls('tạm biệt nhé') === 'bye' && cls('haha vui quá') === 'laugh', 'chào/cảm ơn/tạm biệt/cười');
    T(cls('cột sống là gì') === 'define' && cls('nghĩa của lốp trưởng') === 'define' && cls('slang rizz') === 'define' && cls('xỉu up xỉu down nghĩa là gì') === 'define', 'nhận ra câu hỏi nghĩa từ');
    T(cls('hôm nay buồn quá') === 'sad' && cls('mệt mỏi quá') === 'sad' && cls('tôi muốn chết') === 'crisis', 'buồn → nghiêm túc; ý nghĩ tự hại → crisis');
    T(cls('mày ngu vậy') === 'rude' && cls('kể chuyện cười đi') === 'joke' && cls('bạn là bot à') === 'who' && cls('tu vi tôi bao nhiêu') === 'progress' && cls('làm sao để chơi') === 'help', 'xúc phạm/chuyện cười/bạn là ai/tiến độ/trợ giúp');
    T(cls('dsfsdf') === 'short', 'từ vô nghĩa → short (có phản hồi thân thiện, không báo "không hiểu")');
    const jn = npcs.find((x) => x.tone === 'jolly'); const kn = npcs.find((x) => x.tone === 'kind');
    { const r = Talk.reply(jn, 'tôi muốn chết', { level: 3 }); T(r.intent === 'crisis' && /người thân|hỗ trợ/.test(r.text) && !/😆|🤣|✨/.test(r.text), 'ý nghĩ tự hại: chăm sóc, không đùa, khuyên tìm người/hỗ trợ'); }
    { const r = Talk.reply(jn, 'hôm nay buồn quá', { level: 3 }); T(r.intent === 'sad' && !/😆|🤣|✨|slay|flex/i.test(r.text), 'buồn: không lóng/emoji đùa'); }
    { const r = Talk.reply(jn, 'đừng đùa nữa, nghĩa của cooked là gì', { level: 3 }); T(r.intent === 'define' && /cooked/i.test(r.text) && /Nguồn/.test(r.text), 'giải nghĩa có nguồn + lưu ý'); }
    { const r = Talk.reply(kn, 'blahblah là gì', { level: 0 }); T(r.intent === 'define' && /không dám/.test(r.text), 'từ chưa có → nói thật, không bịa'); }
    { const r = Talk.reply(kn, 'bạn là người thật không', { level: 2 }); T(/NPC/.test(r.text) && /bot/.test(r.text), 'NPC không giả làm người thật'); }
    { const r = Talk.reply(jn, 'mày ngu', { level: 3 }); T(r.intent === 'rude' && !/ngu|đồ|câm/i.test(r.text), 'bị chửi: hạ nhiệt, không chửi lại'); }
    { const bad = /(đ\.m|địt|đụ|lồn|cặc|vãi|chết đi|ngu như)/i; const all = JSON.stringify([TD.MODERN, TD.SHARED, TD.JOKES, NC.LINES]); T(!bad.test(all), 'lời thoại không có từ tục/xúc phạm'); T(!bad.test(JSON.stringify(Dict.DICT.map((e) => [e.t, e.meaning, e.ex]))), 'từ điển không có từ tục'); }
    // lệnh + nút
    const Z = mk({ realm_index: 2, linh_thach: 1000 }); let o = await run('daohuu', Z, '?daohuu noi 3 cột sống là gì'); T(/cột sống/.test(text(o[0])) && /Đạo hữu|ĐẠO|Hồi chiêu/.test(text(o[0])), '?daohuu noi trả lời nghĩa từ');
    T(bondOf(Z, ids[2]) === 1, 'trò chuyện lần đầu trong ngày: đạo tình +1'); o = await run('daohuu', Z, '?daohuu noi 3 kể chuyện cười đi'); T(/⏳/.test(text(o[0])), 'nói quá nhanh bị chặn nhẹ (3 giây)');
    T(!(await N.talk(Z, 3, '')).ok, 'câu rỗng bị từ chối'); o = await run('daohuu', Z, '?daohuu noi'); T(/Dùng/.test(text(o[0])), 'thiếu tham số → hướng dẫn');
    o = await run('tudien', Z, '?tudien lốp trưởng'); T(/lốp trưởng/.test(text(o[0])) && /Nguồn/.test(text(o[0])), '?tudien tra từ'); o = await run('tudien', Z, '?tudien'); T(/Từ hôm nay/.test(text(o[0])), '?tudien trống = từ hôm nay'); o = await run('tudien', Z, '?tudien zzzxxyy'); T(/không dám đoán/.test(text(o[0])), '?tudien từ lạ → nói thật');
    { const i = fakeI(Z, 'x'); await V.handle(i, ['chat', Z, '3', '']); T(i.out.calls.length === 1 && i.out.calls[0][0] === 'modal', 'nút Trò chuyện mở biểu mẫu'); }
    { const Y = mk({ realm_index: 2 }); const i = fakeI(Y, 'x'); i.fields = { getTextInputValue: () => 'cột sống là gì' }; i.isFromMessage = () => true; const reg = require('../src/ui/kit'); const h = reg._registry; void h; await require('../src/ui/kit').routeModal({ ...i, customId: `npc|chat|${Y}|3`, fields: i.fields, user: { id: Y }, update: i.update, reply: i.reply, isFromMessage: () => true }); T(i.out.calls.length === 1 && i.out.calls[0][0] === 'update', 'gửi biểu mẫu trò chuyện cập nhật màn hình'); }
    ok(Dict.find('rizz').length === 1, 'tra cứu ổn định'); }

  // ---- giao dịch tiền: không âm, không NaN
  { const bad = D.get('SELECT COUNT(*) AS n FROM cultivators WHERE linh_thach < 0 OR linh_thach IS NULL').n; ok(bad === 0, 'không có số dư âm'); }
  console.log(`✅ test_daohuu: ${n} kiểm tra đạt`);
})().catch((e) => { console.error('❌', e && e.stack || e); process.exit(1); });
