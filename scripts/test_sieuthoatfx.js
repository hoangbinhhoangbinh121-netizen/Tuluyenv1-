'use strict';
// HIỆU ỨNG ĐỘT PHÁ SIÊU THOÁT CẢNH — điều kiện kích hoạt, 5 clip GIF, trình tự, dự phòng, nối dây lệnh. (discord.js có thể là bản giả)
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs');
process.env.TULUYEN_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tg_st_')), 't.db');
const assert = require('node:assert'); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const FX = require('../src/ui/daidaoFx'); const K = require('../src/game/constants');
(async () => {
  ok(K.REALMS[FX.ST_REALM].name === 'Siêu Thoát', `chỉ số cảnh giới 28 = ${K.REALMS[FX.ST_REALM].name}`);
  const d = (b, a, kind = 'success') => ({ kind, before: { realm_index: b }, after: { realm_index: a } });
  ok(FX.isSieuThoat(d(27, 28)), 'bước vào Siêu Thoát → chiếu'); ok(!FX.isSieuThoat(d(28, 28)), 'tiểu cảnh giới bên trong → không chiếu'); ok(!FX.isSieuThoat(d(26, 27)), 'cảnh giới khác → không'); ok(!FX.isSieuThoat(d(27, 28, 'fail')), 'thất bại → không');
  ok(FX.which(d(27, 28)) === 'sieuthoat' && FX.which(d(25, 26)) === 'daidao' && FX.which(d(10, 11)) === null, 'which() chọn đúng bộ hiệu ứng');
  // tệp GIF
  ok(FX.ST_SCENES.length === 5 && FX.availableOf(FX.ST_SCENES).length === 5, '5 clip trong assets/sieuthoat');
  let tot = 0; for (const s of FX.ST_SCENES) { const b = fs.readFileSync(path.join(FX.ST_DIR, `${s.key}.gif`)); tot += b.length; ok(/^GIF8[79]a/.test(b.subarray(0, 6).toString('latin1')), `${s.key} là GIF`); ok(b.length < 3.2 * 1048576, `${s.key} < 3,2 MB (giới hạn tệp Discord ≥ 8 MB)`); }
  console.log(`   tổng dung lượng GIF Siêu Thoát: ${(tot / 1048576).toFixed(1)} MB`);
  // trình tự
  const log = []; const io = { first: async (p) => log.push(['first', p]), edit: async (p) => log.push(['edit', p]) }; const fin = { embeds: [{ marker: 'KETQUA' }], files: ['banner'] };
  const r = await FX.play(io, { name: 'Tiểu Minh', finalPayload: fin, wait: async () => {}, set: 'sieuthoat' });
  ok(r === true, 'chiếu đủ'); ok(log.length === 6 && log[0][0] === 'first' && log.slice(1).every((x) => x[0] === 'edit'), '5 clip + kết quả (1 tin nhắn sửa dần)');
  ok(log[5][1].embeds[0].marker === 'KETQUA' && log[5][1].attachments.length === 0, 'cảnh cuối = kết quả, gỡ GIF');
  const d0 = log[0][1].embeds[0].data; ok(/THIÊN ĐỊA MẤT TIẾNG/.test(d0.title) && d0.description.includes('Thiên địa mất tiếng, đại đạo nghịch chuyển') && d0.description.includes('Tiểu Minh'), 'clip 1: tuyên cáo đoạn 1 + tên người đột phá');
  ok(log[1][1].embeds[0].data.description.includes('Không cầu trường sinh') && log[2][1].embeds[0].data.description.includes('quá khứ không thể truy tìm') && log[3][1].embeds[0].data.description.includes('Duy chỉ có ta') && log[4][1].embeds[0].data.description.includes('vạn cổ không thể lưu danh'), 'clip 2–5 mang đúng đoạn tuyên cáo');
  ok(/Siêu Thoát · cảnh 1\/5/.test(d0.footer.text), 'chân trang ghi đúng bộ hiệu ứng');
  // lỗi giữa chừng → vẫn giao kết quả
  const log2 = []; let k = 0; const io2 = { first: async (p) => { log2.push(p); }, edit: async (p) => { k += 1; if (k === 2) throw new Error('hết hạn tương tác'); log2.push(p); } };
  await FX.play(io2, { finalPayload: fin, wait: async () => {}, set: 'sieuthoat' }); ok(log2.some((p) => p.embeds && p.embeds[0] && p.embeds[0].marker === 'KETQUA'), 'lỗi giữa chừng vẫn cố giao kết quả');
  // thiếu GIF → chỉ kết quả
  const keep = FX.ST_DIR; const bak = `${keep}_bak_${Date.now()}`; fs.renameSync(keep, bak);
  try { const log3 = []; const r3 = await FX.play({ first: async (p) => log3.push(p), edit: async (p) => log3.push(p) }, { finalPayload: fin, wait: async () => {}, set: 'sieuthoat' }); ok(r3 === false && log3.length === 1 && log3[0] === fin, 'thiếu GIF → chỉ hiện kết quả như cũ'); }
  finally { fs.renameSync(bak, keep); }
  // Đại Đạo không bị ảnh hưởng
  const logD = []; await FX.play({ first: async (p) => logD.push(p), edit: async (p) => logD.push(p) }, { finalPayload: fin, wait: async () => {} }); ok(logD.length === 13 && /Đại Đạo · cảnh 1\/12/.test(logD[0].embeds[0].data.footer.text), 'Đại Đạo vẫn 12 cảnh, chân trang cũ');
  // nối dây lệnh /dotpha
  for (const sc of FX.ST_SCENES) sc.ms = 0;
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
  const FR = require('../src/commands/framework'); const DP = require('../src/game/dotpha'); const orig = DP.dotphaR;
  const mkd = (b, a) => ({ kind: 'success', major: true, text: 'Đột phá!', before: { realm_index: b, stage_index: 3 }, after: { realm_index: a, stage_index: 0 }, plan: { major: true, groupNew: { banner: 'sieuthoat', color: 0xffffff, emoji: '♾️', omen: 'x', name: 'Siêu Thoát' } } });
  const runCmd = async (dd) => { DP.dotphaR = () => dd; const sent = []; const ctx = { user: { id: '1', username: 'u' }, guild: null, message: { content: '!dotpha' }, send: async (p) => { sent.push(['send', p]); return { edit: async (q) => { sent.push(['edit', q]); } }; } }; await FR.registry.get('dotpha').run(ctx); return sent; };
  try {
    const s1 = await runCmd(mkd(27, 28)); ok(s1.length === 6, `lệnh dotpha chiếu 5 clip + kết quả (${s1.length})`); ok(s1[0][0] === 'send' && s1.slice(1).every((x) => x[0] === 'edit'), 'một tin nhắn sửa dần');
    const s2 = await runCmd(mkd(26, 27)); ok(s2.length === 1, 'đột phá thường: 1 tin nhắn kết quả');
    const s3 = await runCmd(mkd(28, 28)); ok(s3.length === 1, 'tiểu cảnh giới trong Siêu Thoát: không chiếu lại');
  } finally { DP.dotphaR = orig; }
  const xs = FR.registry.get('xemsieuthoat'); ok(xs && xs.prefixOnly, 'lệnh xemsieuthoat là prefixOnly (không tăng slash)');
  ok(!FR.buildSlashJson().some((c) => c.name === 'xemsieuthoat'), 'xemsieuthoat không chiếm chỗ slash');
  console.log(`✅ ${n} kiểm tra hiệu ứng Siêu Thoát đạt.`);
})().catch((e) => { console.error('❌', e.stack || e.message); process.exit(1); });
