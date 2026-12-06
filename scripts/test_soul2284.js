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
Body.syncCatalog(); L.setRng(() => 0.999999);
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
  // ---- phản phệ: giao diện cảnh báo + hiện khoá
  { const TPL = require('../src/ui/templates/soul'); const Aa = mk({ realm_index: 6 }, ['nhan', 'nhan_hoang', 2, 1]); const Bb = mk({ realm_index: 4 }, ['nhan', 'nhan_hoang', 1, 0]);
    const o = L.createOffer(Aa, Bb); L.confirmOffer(Aa, o.offer_id); L.acceptOffer(Bb, o.offer_id); const bid = Q.activeOf(Bb).progress.body_id; const pv = L.previewBody(Bb, bid);
    const tv = text(TPL.previewView(Bb, pv)); ok(/phản phệ/i.test(tv) && /30%/.test(tv), 'xem trước cảnh báo rủi ro phản phệ 30%'); ok(/phản phệ/i.test(text(TPL.fusionConfirmView(Bb, pv))), 'màn xác nhận Dung Hợp cảnh báo phản phệ');
    for (let i = 0; i < 2; i += 1) { age(Bb, 7200); L.continueQuest(Bb); } L.setRng(() => 0); const fr = L.confirmFusion(Bb); L.setRng(() => 0.999999); ok(fr.backlash, 'phản phệ'); const rv = TPL.resultView(Bb, fr.msg, fr.ok); ok(/PHẢN PHỆ/.test(text(rv)), 'màn kết quả hiện phản phệ');
    const rr = await run('doatxa', Bb, '?doatxa xem'); ok(/Phản phệ/.test(text(rr[0])) && /khoá thêm/.test(text(rr[0])), 'hồ sơ hiện thời gian khoá'); ok(/Phản phệ khi Dung Hợp/.test(TPL.evtName('backlash')), 'lịch sử có tên sự kiện'); }
  // ---- Đoạt Xá người chơi: lệnh + nút + tin nhắn riêng + vòng nền
  { const TPL = require('../src/ui/templates/soul'); const PL = require('../src/game/soulPlunder'); const NT = require('../src/ui/soulPlunderNotify');
    const Aa = mk({ realm_index: 5 }); const Vv = mk({ realm_index: 5 }); Cu.updateCultivator(Vv, { linh_thach: 1000 });
    let rr = await run('doatxa', Vv, '?doatxa mo'); ok(/MỞ/.test(text(rr[0])) && PL.isOpen(Soul.getSoulProfile(Vv)), 'lệnh ?doatxa mo');
    rr = await run('doatxa', Vv, '?doatxa xem'); ok(/Đoạt Xá người chơi/.test(text(rr[0])) && /MỞ/.test(text(rr[0])), 'hồ sơ hiện trạng thái mở');
    rr = await run('doatxa', Aa, '?doatxa doat', []); ok(/Dùng `\?doatxa doat @người`/.test(text(rr[0])), 'doat thiếu mục tiêu → hướng dẫn');
    rr = await run('doatxa', Aa, '?doatxa doat', [Vv]); ok(/ĐOẠT XÁ NGƯỜI CHƠI/.test(text(rr[0])) && /Thí Luyện/.test(text(rr[0])), 'doat @người mở nhiệm vụ');
    for (let i = 0; i < 2; i += 1) { age(Aa, 7200); await run('doatxa', Aa, '?doatxa tieptuc'); }
    rr = await run('doatxa', Aa, '?doatxa hientrang'); ok(/Báo Trước/.test(text(rr[0])) && JSON.stringify(rr[0].components).includes('soul|plx|'), 'bước cuối có nút Gửi báo trước');
    const ic = fakeI(Aa, `soul|plx|${Aa}|1`); await SV.handle(ic, ['plx', Aa, '1']); ok(/GỬI BÁO TRƯỚC/.test(text(ic.out.calls[0][1])), 'nút xem xác nhận gửi báo trước');
    const i2 = fakeI(Aa, `soul|plx|${Aa}|2`); await SV.handle(i2, ['plx', Aa, '2']); ok(PL.noticeOf(Vv), 'nút Gửi báo trước tạo thông báo');
    const dms = []; const client = { users: { fetch: async (id) => ({ send: async (p) => { dms.push([String(id), p]); return p; } }) } };
    let rep = await NT.tick(client); ok(rep.notified === 1 && dms.length === 1 && dms[0][0] === Vv, 'vòng nền gửi tin nhắn riêng cho nạn nhân');
    ok(/ĐANG ĐOẠT XÁ BẠN/.test(text(dms[0][1])) && JSON.stringify(dms[0][1].components).includes(`soul|plr|${Vv}|`), 'tin nhắn có nút Từ chối (nút tĩnh đúng người)');
    const wrong = fakeI(Aa, 'x'); await SV.handle(wrong, ['plr', Vv, PL.noticeOf(Vv).plunder_id]); ok(/không phải bảng Linh Hồn của bạn/.test(text(wrong.out.calls[0][1])), 'người khác bấm Từ chối bị chặn');
    D.run("UPDATE soul_plunders SET expires_at = ? WHERE status = 'notice'", Math.floor(Date.now() / 1000) - 1);
    rep = await NT.tick(client); ok(rep.executed === 1 && rep.results === 1, 'hết hạn → thực thi + báo kết quả'); ok(dms.some((d) => d[0] === Aa && /THÀNH CÔNG/.test(text(d[1]))) && dms.some((d) => d[0] === Vv && /BỊ ĐOẠT XÁ/.test(text(d[1]))), 'cả hai phía nhận kết quả');
    ok(Cu.getCultivator(Vv).linh_thach === 500, 'nạn nhân mất 50% Linh Thạch qua vòng nền'); rep = await NT.tick(client); ok(rep.notified === 0 && rep.executed === 0 && rep.results === 0, 'vòng nền chạy lại không làm lặp');
    // nút Từ chối
    const A3 = mk({ realm_index: 5 }); const V3 = mk({ realm_index: 5 }); PL.setOpen(V3, true); PL.startPlunder(A3, V3); for (let i = 0; i < 2; i += 1) { age(A3, 7200); L.continueQuest(A3); } PL.confirmPlunder(A3);
    const nid = PL.noticeOf(V3).plunder_id; const rf = fakeI(V3, 'x'); await SV.handle(rf, ['plr', V3, nid]); ok(/TỪ CHỐI/.test(text(rf.out.calls[0][1])) && PL.get(nid).status === 'refused', 'nút Từ chối hoạt động');
    // admin
    const ADM = '4999999999999999999'; process.env.ADMIN_CODE_APPROVER_IDS = ADM; const dn = PL.get(D.get("SELECT plunder_id FROM soul_plunders WHERE status = 'done'").plunder_id);
    const fcheck = FR.registry.get('soul'); ok(fcheck && fcheck.prefixOnly, 'soul admin vẫn prefixOnly'); ok(/MỞ/.test(TPL.plunderLine({ open: true, immuneLeft: 100, cdLeft: 0, incoming: null, outgoing: null })), 'plunderLine hiển thị'); ok(dn.status === 'done', 'có lần đã thực thi để admin hoàn tác'); }
  // ---- ?huongdandoatxa: 6 trang, đúng giới hạn Discord, số liệu khớp cấu hình, không thêm lệnh gạch chéo
  { const GS = require('../src/commands/guideSoul'); const rg = await run('huongdandoatxa', mk(), '?huongdandoatxa'); ok(rg && rg[0] && rg[0].embeds, 'lệnh ?huongdandoatxa chạy');
    ok(GS.PAGES.length === 6, '6 trang hướng dẫn'); for (const pg of GS.PAGES) { const e = GS.pageEmbed(pg).data || GS.pageEmbed(pg); const flds = e.fields || []; ok(flds.length <= 25 && flds.every((f) => String(f.value).length <= 1024 && String(f.name).length <= 256) && String(e.description || '').length <= 4096, `trang ${pg.key} đúng giới hạn`); }
    const all = GS.PAGES.map((pg) => JSON.stringify(GS.pageEmbed(pg))).join('\n'); ok(/15%/.test(all) && /75%/.test(all) && /50%/.test(all) && /10 phút/.test(all) && /24 giờ/.test(all) && /6 giờ/.test(all), 'số liệu hướng dẫn khớp cấu hình (15%/75%/50%/10 phút/24 giờ/6 giờ)');
    ok(/Nguyên Bảo/.test(all) && /hoàn tác/i.test(all), 'hướng dẫn nêu Nguyên Bảo không bị lấy + hoàn tác'); }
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
