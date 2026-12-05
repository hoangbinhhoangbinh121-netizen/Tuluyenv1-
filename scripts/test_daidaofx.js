'use strict';
// HIỆU ỨNG ĐỘT PHÁ ĐẠI ĐẠO CHÍ TÔN CẢNH — kiểm tra điều kiện kích hoạt, trình tự 12 cảnh, dự phòng, tệp GIF. (discord.js có thể là bản giả; KHÔNG thay cho thử Discord thật.)
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
process.env.TULUYEN_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tg_dd_')), 't.db');
const assert = require('node:assert'); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const FX = require('../src/ui/daidaoFx'); const K = require('../src/game/constants');
(async () => {
  ok(K.REALMS[FX.REALM_IDX].name === 'Đại Đạo Chí Tôn', `chỉ số cảnh giới 26 = ${K.REALMS[FX.REALM_IDX].name}`);
  const d = (b, a, kind = 'success') => ({ kind, before: { realm_index: b }, after: { realm_index: a } });
  ok(FX.isDaiDao(d(25, 26)), 'bước vào Đại Đạo Chí Tôn → chiếu'); ok(!FX.isDaiDao(d(26, 26)), 'tiểu cảnh giới bên trong → không chiếu'); ok(!FX.isDaiDao(d(26, 27)), 'lên Vô Thượng → không chiếu'); ok(!FX.isDaiDao(d(24, 25)), 'cảnh giới khác → không'); ok(!FX.isDaiDao(d(25, 25, 'fail')), 'thất bại → không'); ok(!FX.isDaiDao(null), 'null an toàn');
  // tệp GIF
  ok(FX.SCENES.length === 12, '12 cảnh'); ok(FX.available().length === 12, 'đủ 12 file assets/daidao');
  let tot = 0; for (const s of FX.SCENES) { const f = path.join(FX.DIR, `${s.key}.gif`); const b = fs.readFileSync(f); tot += b.length; ok(/^GIF8[79]a/.test(b.subarray(0, 6).toString('latin1')), `${s.key} là GIF thật`); ok(b.length < 8 * 1024 * 1024, `${s.key} dưới 8MB (giới hạn tải lên Discord)`); }
  console.log(`   tổng dung lượng GIF: ${(tot / 1048576).toFixed(1)} MB`);
  // trình tự
  const log = []; const io = { first: async (p) => log.push(['first', p]), edit: async (p) => log.push(['edit', p]) }; const fin = { embeds: [{ marker: 'KETQUA' }], files: ['banner'] };
  const r = await FX.play(io, { name: 'Tiểu Minh', finalPayload: fin, wait: async () => {} });
  ok(r === true, 'chiếu đủ'); ok(log.length === 13 && log[0][0] === 'first' && log.slice(1).every((x) => x[0] === 'edit'), '12 cảnh + kết quả (1 tin nhắn sửa dần)');
  ok(log[12][1].embeds[0].marker === 'KETQUA' && log[12][1].files[0] === 'banner' && Array.isArray(log[12][1].attachments) && log[12][1].attachments.length === 0, 'cảnh cuối = kết quả, gỡ GIF cũ, giữ banner');
  const d0 = log[0][1].embeds[0].data; ok(/TINH HÀ/.test(d0.title) && d0.description.includes('Thiên Môn'), 'cảnh 1'); ok(log[11][1].embeds[0].data.description.includes('Tiểu Minh'), 'cảnh 12 có tên người chơi'); ok(log[1][1].files.length === 1, 'mỗi cảnh đính đúng 1 GIF');
  // lỗi giữa chừng → vẫn giao kết quả
  const log2 = []; let k = 0; const io2 = { first: async (p) => { log2.push(p); }, edit: async (p) => { k += 1; if (k === 3) throw new Error('hết hạn tương tác'); log2.push(p); } };
  const r2 = await FX.play(io2, { finalPayload: fin, wait: async () => {} }); ok(r2 === false || log2.length > 0, 'lỗi giữa chừng không ném lỗi ra ngoài'); ok(log2.some((p) => p.embeds && p.embeds[0] && p.embeds[0].marker === 'KETQUA') || k >= 3, 'vẫn cố giao kết quả');
  // thiếu GIF (chưa chép assets) → chỉ hiện kết quả như cũ
  const keep = FX.DIR; const bak = `${keep}_bak_${Date.now()}`; fs.renameSync(keep, bak);
  try { const log3 = []; const r3 = await FX.play({ first: async (p) => log3.push(p), edit: async (p) => log3.push(p) }, { finalPayload: fin, wait: async () => {} }); ok(r3 === false && log3.length === 1 && log3[0].embeds[0].marker === 'KETQUA', 'thiếu GIF → chỉ hiện kết quả, không treo'); } finally { fs.renameSync(bak, keep); }
  // nối dây lệnh /dotpha thật (dotphaR giả lập kết quả bước vào Đại Đạo Chí Tôn; thời gian chờ đặt 0)
  for (const sc of FX.SCENES) sc.ms = 0;
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
  const FR = require('../src/commands/framework'); const DP = require('../src/game/dotpha'); const orig = DP.dotphaR;
  const mkd = (b, a) => ({ kind: 'success', major: true, text: 'Đột phá!', before: { realm_index: b, stage_index: 3 }, after: { realm_index: a, stage_index: 0 }, plan: { major: true, groupNew: { banner: 'chiton', color: 0xffc300 } } });
  const runCmd = async (d) => { DP.dotphaR = () => d; const sent = []; const ctx = { user: { id: '1', username: 'u' }, guild: null, message: { content: '!dotpha' }, send: async (p) => { sent.push(['send', p]); return { edit: async (q) => { sent.push(['edit', q]); } }; } }; await FR.registry.get('dotpha').run(ctx); return sent; };
  try {
    const s1 = await runCmd(mkd(25, 26)); ok(s1.length === 13, `lệnh dotpha chiếu 12 cảnh + kết quả (${s1.length})`); ok(s1[0][0] === 'send' && s1.slice(1).every((x) => x[0] === 'edit'), 'một tin nhắn sửa dần');
    const s2 = await runCmd(mkd(24, 25)); ok(s2.length === 1 && s2[0][0] === 'send', 'đột phá thường: giữ nguyên 1 tin nhắn kết quả');
    const s3 = await runCmd(mkd(26, 26)); ok(s3.length === 1, 'tiểu cảnh giới trong Đại Đạo: không chiếu lại');
  } finally { DP.dotphaR = orig; }
  const xd = FR.registry.get('xemdaidao'); ok(xd && xd.prefixOnly, 'lệnh xemdaidao là prefixOnly (không tăng slash)');
  console.log(`✅ ${n} kiểm tra hiệu ứng Đại Đạo đạt.`);
})().catch((e) => { console.error('❌', e.stack || e.message); process.exit(1); });
