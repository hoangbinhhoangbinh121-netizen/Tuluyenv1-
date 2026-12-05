'use strict';
// ĐOẠT XÁ · TRÙNG SINH — LỆNH + GIAO DIỆN + NÚT TĨNH + WORKER + HỒI QUY (SQLite thật; discord.js có thể là bản giả trong sandbox).
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
const tmp = path.join(os.tmpdir(), `tg_soului_${Date.now()}`); fs.mkdirSync(tmp, { recursive: true });
process.env.TULUYEN_DB_PATH = path.join(tmp, 'tutien.db');
const assert = require('node:assert'); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const D = require('../src/db'); D.initDb();
for (const f of fs.readdirSync(path.join(__dirname, '..', 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
const FR = require('../src/commands/framework'); const Cu = require('../src/game/cultivator'); const T = require('../src/game/talent');
const SV = require('../src/ui/soulViews'); const L = require('../src/game/soulLifecycle'); const Q = require('../src/game/soulQuest'); const Body = require('../src/game/soulBody'); const Soul = require('../src/game/soul');
const K = require('../src/game/constants');
Body.syncCatalog();
let uidN = 8000;
const mk = (o = {}, race = ['nhan', 'nhan_hoang', 1, 0]) => {
  const id = `4${String(++uidN).padStart(17, '0')}`; Cu.createCultivator(id);
  const r0 = o.realm_index == null ? 3 : o.realm_index;
  const set = { realm_index: 3, stage_index: 0, world_tier: r0 > 5 ? 1 : 0, hp: 3e13, atk: 3e13, def_: 3e13, spd: 3e13, ruong_bonus_lucchien: 5e9, thiennhanngusuy_passed: 1, the_chat: 'Linh Thể', ...o };
  const cols = Object.keys(set); D.run(`UPDATE cultivators SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE user_id = ?`, ...cols.map((c) => set[c]), id); Cu.updateCultivator(id, T.tcFields(set.the_chat));
  const t = 1; D.run('INSERT INTO race_state (user_id, race_id, bloodline_id, bloodline_level, awakening_stage, evolved, chosen_at, changed_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', id, race[0], race[1], race[2], race[3], 0, t, t, t, t);
  return id;
};
const age = (uid, sec) => { const q = Q.activeOf(uid); const p = q.progress; p.stage_at -= sec; D.run('UPDATE soul_quests SET progress_json = ? WHERE quest_id = ?', JSON.stringify(p), q.quest_id); };
const run = async (name, uid, text, mentions = []) => {
  const sent = []; const def = FR.registry ? FR.registry.get(name) : null; ok(def, `lệnh ${name} đã đăng ký`);
  const ctx = { user: { id: uid, username: 'u' }, member: null, guild: null, channel: { id: '1' }, args: {}, message: { content: text, mentions: { users: { first: () => mentions[0] ? { id: mentions[0] } : null } } }, send: async (p) => { sent.push(p); return p; } };
  await def.run(ctx); return sent;
};
const text = (p) => { if (typeof p === 'string') return p; const e = (p.embeds && p.embeds[0]) || {}; const d = e.data || e; return `${p.content || ''}\n${d.title || ''}\n${d.description || ''}\n${(d.fields || []).map((f) => `${f.name}: ${f.value}`).join('\n')}`; };
const fakeI = (uid, customId) => { const out = { calls: [] }; return { out, user: { id: uid }, customId, deferred: false, replied: false, update: async (v) => { out.calls.push(['update', v]); }, reply: async (v) => { out.calls.push(['reply', v]); }, editReply: async (v) => { out.calls.push(['edit', v]); }, followUp: async (v) => { out.calls.push(['follow', v]); } }; };

(async () => {
  // ---- lệnh đã đăng ký, đều prefixOnly (không đụng trần 100 slash)
  for (const nm of ['doatxa', 'hienthan', 'trungsinh', 'lucdaoluanhoi', 'soul']) { const d = FR.registry.get(nm); ok(d && d.prefixOnly, `${nm} là prefixOnly`); }
  const slash = FR.buildSlashJson ? FR.buildSlashJson() : null; if (slash) ok(!slash.some((c) => ['doatxa', 'hienthan', 'trungsinh', 'lucdaoluanhoi', 'soul'].includes(c.name)), 'lệnh Linh Hồn KHÔNG đăng ký slash (không đụng trần 100)');
  // ---- /doatxa luồng đầy đủ qua LỆNH
  const u = mk(); let r = await run('doatxa', u, '?doatxa xem'); ok(/HỒ SƠ LINH HỒN/.test(text(r[0])), 'xem hồ sơ');
  r = await run('doatxa', u, '?doatxa timthan'); ok(/TẦM THÂN/.test(text(r[0])) && /Tán Tu Trúc Cơ|Tán Tu/.test(text(r[0])), 'danh sách thân thể');
  ok(!/Long Vương|Ma Tôn/.test(text(r[0])), 'không hiện thân thể boss bị khoá'); ok(r[0].components.length >= 1, 'có nút');
  const cat = L.catalog(u); const idx = cat.items.findIndex((x) => x.tpl.id === 'npc_tusi_nhan_trucco') + 1; ok(idx > 0, 'có Tán Tu Trúc Cơ trong danh sách');
  r = await run('doatxa', u, `?doatxa chitiet ${idx}`); ok(/tương thích|Tương thích/i.test(text(r[0])), 'chi tiết có độ tương thích');
  r = await run('doatxa', u, `?doatxa batdau ${idx}`); ok(/Tầm Thân|Thí Luyện/.test(text(r[0])), `bắt đầu: ${text(r[0]).slice(0, 80)}`);
  r = await run('doatxa', u, '?doatxa tieptuc'); ok(/chưa xong|Chờ thêm/.test(text(r[0])), 'chưa đủ thời gian thì báo chờ');
  age(u, 7200); r = await run('doatxa', u, '?doatxa tieptuc'); ok(/Cộng Hưởng/.test(text(r[0])), 'qua Thí Luyện'); age(u, 7200); r = await run('doatxa', u, '?doatxa tieptuc'); ok(/Dung Hợp/.test(text(r[0])), 'tới Dung Hợp');
  r = await run('doatxa', u, '?doatxa tieptuc'); ok(/Dung Hợp/.test(text(r[0])), 'tới bước cuối vẫn không tự Dung Hợp'); ok(Soul.getSoulProfile(u).current_body_id === Soul.getSoulProfile(u).origin_body_id, 'chưa xác nhận → vẫn ở thân gốc');
  // ---- nút tĩnh
  const stranger = mk(); let i = fakeI(stranger, `soul|fuse|${u}|1`); await SV.handle(i, ['fuse', u, '1']); ok(i.out.calls.length && i.out.calls[0][0] !== 'update', 'người lạ bấm nút của người khác bị từ chối');
  i = fakeI(u, `soul|fuse|${u}|1`); await SV.handle(i, ['fuse', u, '1']); ok(i.out.calls[0][0] === 'update' && /XÁC NHẬN DUNG HỢP/.test(text(i.out.calls[0][1])), 'nút Dung Hợp… hiện màn hình xác nhận');
  ok(Soul.getSoulProfile(u).possession_count === 0, 'màn xác nhận chưa đổi gì');
  i = fakeI(u, `soul|fuse|${u}|2`); await SV.handle(i, ['fuse', u, '2']); ok(/Dung Hợp thành công/.test(text(i.out.calls[0][1])), 'xác nhận → Dung Hợp thành công'); ok(Soul.getSoulProfile(u).possession_count === 1, 'đếm 1 lần');
  const i2 = fakeI(u, `soul|fuse|${u}|2`); await SV.handle(i2, ['fuse', u, '2']); ok(i2.out.calls[0][0] !== 'update' || !/Dung Hợp thành công/.test(text(i2.out.calls[0][1])), 'bấm lần 2 không nhận lại'); ok(Soul.getSoulProfile(u).possession_count === 1, 'vẫn 1 lần');
  i = fakeI(u, `soul|ov|${u}`); await SV.handle(i, ['ov', u]); ok(/Thân thể mượn/.test(text(i.out.calls[0][1])), 'hồ sơ hiện thân thể mượn');
  r = await run('doatxa', u, '?doatxa lichsu'); ok(/Dung Hợp thành công/.test(text(r[0])), 'lịch sử Đoạt Xá');
  r = await run('doatxa', u, '?doatxa trove'); ok(/trở về thân thể gốc/.test(text(r[0])), 'về thân gốc');
  // ---- Hiến thân qua lệnh + nút
  const A = mk({}, ['nhan', 'nhan_hoang', 2, 1]); const B = mk();
  r = await run('hienthan', A, `?hienthan taoloi <@${B}>`, [B]); ok(/LỜI MỜI HIẾN THÂN/.test(text(r[0])), 'tạo lời mời'); const offer = D.get('SELECT * FROM soul_offers WHERE source_user_id = ?', A);
  r = await run('hienthan', B, '?hienthan chapnhan'); ok(/(không còn hiệu lực|Không có lời mời)/.test(text(r[0])), 'B chưa nhận được khi A chưa xác nhận');
  i = fakeI(A, `soul|of|${A}|${offer.offer_id}|cfm`); await SV.handle(i, ['of', A, offer.offer_id, 'cfm']); ok(/Đã gửi lời mời/.test(text(i.out.calls[0][1])), 'A xác nhận bằng nút');
  r = await run('hienthan', B, '?hienthan xemloi'); ok(/Chấp nhận|LỜI MỜI/.test(text(r[0])) && r[0].components.length === 1, 'B xem lời mời, có nút Chấp nhận');
  i = fakeI(B, `soul|of|${B}|${offer.offer_id}|acc`); await SV.handle(i, ['of', B, offer.offer_id, 'acc']); ok(/hai bên đã xác nhận|Hai bên đã xác nhận/i.test(text(i.out.calls[0][1])), `B chấp nhận: ${text(i.out.calls[0][1]).slice(0, 100)}`);
  // ---- Trùng Sinh + Lục Đạo qua lệnh
  const R = mk({ realm_index: 8, the_chat: 'Hoang Cổ Thánh Thể' });
  r = await run('trungsinh', R, '?trungsinh xem'); ok(/TRÙNG SINH/.test(text(r[0])), 'xem điều kiện'); r = await run('trungsinh', R, '?trungsinh disan'); ok(/Ngộ Đạo Tiền Kiếp/.test(text(r[0])), 'xem Di Sản');
  r = await run('trungsinh', R, '?trungsinh batdau'); ok(/Hồi Cố Nhân Sinh/.test(text(r[0])), 'bắt đầu chuỗi'); r = await run('lucdaoluanhoi', R, '?lucdaoluanhoi'); ok(/LỤC ĐẠO LUÂN HỒI/.test(text(r[0])) && /🔥 Hồi Cố/.test(text(r[0])), 'bảng Lục Đạo hiện giai đoạn đang chạy');
  r = await run('trungsinh', R, '?trungsinh tieptuc'); ok(/Vấn Tâm/.test(text(r[0])), 'sang Vấn Tâm'); age(R, 7200); r = await run('trungsinh', R, '?trungsinh vanTam ngo_dao'); ok(/Ngộ Đạo/.test(text(r[0])), 'Vấn Tâm bằng lệnh');
  r = await run('trungsinh', R, '?trungsinh tieptuc'); ok(/Nghiệp Quả/.test(text(r[0])), 'sang Nghiệp Quả'); age(R, 7200); r = await run('trungsinh', R, '?trungsinh tieptuc'); ok(/chọn một thân thể mới|Nghiệp Quả đã định/.test(text(r[0])), 'sang Chuyển Sinh');
  ok(Cu.getCultivator(R).the_chat === 'Hoang Cổ Thánh Thể', 'chưa xác nhận → chưa đổi'); r = await run('trungsinh', R, '?trungsinh xacnhan 4'); ok(/hoàn tất/.test(text(r[0])), 'xác nhận (giữ phẩm cấp)'); ok(Cu.getCultivator(R).the_chat === 'Hoang Cổ Thánh Thể' && Soul.getSoulProfile(R).rebirth_count === 1, 'giữ phẩm cấp, +1 chu kỳ');
  r = await run('trungsinh', R, '?trungsinh lichsu'); ok(/Chu kỳ 1/.test(text(r[0])), 'lịch sử chu kỳ');
  // ---- admin
  const ADM = K.ADMIN_CODE_APPROVER_IDS[0] ? String(K.ADMIN_CODE_APPROVER_IDS[0]) : null;
  if (ADM) { r = await run('soul', ADM, '?soul tat'); ok(/TẮT/.test(text(r[0])), 'admin tắt'); const blocked = L.startPossession(u, 'npc:npc_tusi_nhan_trucco'); ok(!blocked.ok, 'tắt → từ chối'); await run('soul', ADM, '?soul bat'); r = await run('soul', ADM, `?soul xem ${u}`); ok(/Đoạt Xá/.test(text(r[0])), 'admin xem'); r = await run('soul', ADM, '?soul quet'); ok(/Dọn dẹp/.test(text(r[0])), 'admin quét'); r = await run('soul', ADM, '?soul cauhinh unlock 4'); ok(/= \*\*4\*\*/.test(text(r[0])) && Soul.unlockRealm() === 4, 'admin đổi mốc'); await run('soul', ADM, '?soul cauhinh unlock 3'); }
  // ---- hồi quy: người chưa dùng Linh Hồn → chỉ số/đột phá y hệt (bundle không có nguồn Linh Hồn)
  const plain = mk({ realm_index: 5 }); const b = T.bundle(Cu.getCultivator(plain)); ok(!b.sources.some((s) => s.kind === 'Linh Hồn'), 'người chưa dùng không có nguồn Linh Hồn'); const row = Cu.getCultivator(plain);
  ok(require('../src/game/stat21').snapshot(row).maxHp > 0, 'snapshot chỉ số bình thường');
  console.log(`✅ ${n} kiểm tra giao diện/lệnh đạt.`);
})().catch((e) => { console.error('❌', e.stack || e.message); process.exit(1); });
