'use strict';
/** Sao lưu / khôi phục database + thu hồi linh thạch (chỉ ADMIN_CODE_APPROVER_IDS). */
const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const { defineCommand } = require('./framework');
const D = require('../db');
const { mergeOldDb, isSqlite } = require('../db/importOld');
const Cu = require('../game/cultivator');
const { E } = require('../game/emoji');
const { View } = require('../ui/kit');
const { fmtNum } = require('../util');

const backupDir = () => { const d = path.join(path.dirname(D.DB_PATH), 'db_backups'); fs.mkdirSync(d, { recursive: true }); return d; };
const stamp = () => { const n = new Date(); const p = (x) => String(x).padStart(2, '0'); return `${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}_${p(n.getHours())}${p(n.getMinutes())}${p(n.getSeconds())}`; };

/** Sao lưu NHẤT QUÁN (kể cả khi đang ở chế độ WAL) bằng VACUUM INTO — không cần dừng bot. */
function makeBackup(destPath) {
  const G = require('../db/diskguard');
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  if (!G.canBackup()) { G.pruneBackups(); if (!G.canBackup()) throw new Error(`Ổ đĩa sắp đầy, không đủ chỗ sao lưu (${G.report().text})`); }
  try { D.db().exec(`VACUUM INTO '${destPath.replace(/'/g, "''")}'`); }
  catch (e) { try { fs.unlinkSync(destPath); } catch (_) { /* file dở dang → xoá để khỏi chiếm chỗ */ } throw e; }
  return destPath;
}
function listBackups() {
  const dir = backupDir();
  return fs.readdirSync(dir).filter((f) => /^tutien_.*\.db$/.test(f)).map((f) => path.join(dir, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
}
function fmtEntry(p) {
  try {
    const st = fs.statSync(p); const d = new Date(st.mtimeMs); const pad = (x) => String(x).padStart(2, '0');
    const ts = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} — ngày ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    const kind = path.basename(p).includes('PRE_RESTORE') ? '🛡️ tự động (trước khi restore)' : '💾 thủ công (backupdb)';
    const size = st.size >= 1048576 ? `${(st.size / 1048576).toFixed(1)} MB` : `${(st.size / 1024).toFixed(1)} KB`;
    return `\`${path.basename(p)}\` — ${ts} — ${size} — ${kind}`;
  } catch (_) { return `\`${path.basename(p)}\` — (không đọc được thông tin file)`; }
}
/** Ghi đè DB bằng file khác. Đóng kết nối trước, xoá -wal/-shm, mở lại + migrate. */
function replaceDb(srcPath) {
  if (fs.existsSync(D.DB_PATH)) makeBackup(path.join(backupDir(), `tutien_PRE_RESTORE_${stamp()}.db`));
  D.closeDb();
  fs.copyFileSync(srcPath, D.DB_PATH);
  for (const ext of ['-wal', '-shm']) { try { fs.unlinkSync(D.DB_PATH + ext); } catch (_) { /* không có */ } }
  D.initDb();
}

defineCommand({
  name: 'backupdb', description: '[Admin] Sao lưu database hiện tại', admin: true,
  async run(ctx) {
    if (!fs.existsSync(D.DB_PATH)) return ctx.send('❌ Không tìm thấy file database.');
    let p;
    try { p = makeBackup(path.join(backupDir(), `tutien_${stamp()}.db`)); require('../db/diskguard').pruneBackups(); }
    catch (e) { return ctx.send(`❌ Không sao lưu được: ${e.message}`.slice(0, 1900)); }
    try { return await ctx.send({ content: `✅ Đã sao lưu database vào \`${p}\`.`, files: [new AttachmentBuilder(p)] }); }
    catch (_) { return ctx.send(`✅ Đã sao lưu database vào \`${p}\` (file quá lớn để đính kèm qua Discord).`); }
  },
});

defineCommand({
  name: 'dungluong', description: '[Admin] Xem dung lượng DB / bản sao lưu / ổ đĩa và dọn bản sao lưu thừa', admin: true, prefixOnly: true,   // nhường slot cho /chungtoc
  async run(ctx) {
    const G = require('../db/diskguard');
    const before = G.report();
    const freed = G.pruneBackups();
    const note = before.free != null && before.free < 100 * 1048576 ? '\n⚠️ Ổ đĩa gần đầy — hãy xoá bớt file trong tab Files của host hoặc nâng gói.' : '';
    return ctx.send(`${G.fullReport()}\n🧹 Đã dọn bản sao lưu thừa: giải phóng ${G.fmt(freed)}.${note}`.slice(0, 1990));
  },
});

defineCommand({
  name: 'socai', description: '[Admin] Xem Sổ Cái tiền tệ (Linh Thạch/Linh Tinh) của 1 người chơi — 15 dòng gần nhất', admin: true, prefixOnly: true,
  options: [{ name: 'thanh_vien', type: 'user', description: 'Người chơi' }, { name: 'id', type: 'string', description: 'Hoặc ID Discord' }],
  async run(ctx) {
    const raw = ctx.args.thanh_vien ? ctx.args.thanh_vien.id : String(ctx.args.id || '').replace(/[^\d]/g, ''); const LG = require('../game/ledger');
    if (!raw || !require('../game/cultivator').getCultivator(raw)) return ctx.send('❌ Cú pháp: `!socai @người` hoặc `!socai <ID>` (người này phải đã tu tiên).');
    const rows = LG.recent(raw, 15); const sm = LG.summary(raw); const f = (n) => Number(n).toLocaleString('vi-VN');
    return ctx.send([`📒 **Sổ Cái** <@${raw}> — ${f(sm.count)} dòng (Linh Thạch: +${f(sm.in)} / −${f(sm.out)}).`, '_Chỉ gồm các dòng tiền đã nối vào sổ: đổi tộc, NPC mua/bán, bán trang bị, giao dịch, admin._',
      ...(rows.length ? rows.map((r) => `\`#${r.entry_id}\` <t:${r.created_at}:d> ${r.delta > 0 ? '🟢 +' : '🔴 '}${f(r.delta)} ${r.currency === 'linh_tinh' ? 'LTinh' : 'LT'} → ${f(r.balance_after)} · ${r.reason}${r.ref ? ` (${r.ref})` : ''}`) : ['(chưa có dòng nào)'])].join('\n').slice(0, 1900));
  },
});

defineCommand({
  name: 'kernel', description: '[Admin] Combat Kernel: bật/tắt hiệu ứng + kỹ năng tộc cho Boss / Bí Cảnh / Chứng Đạo / Tông Chiến', admin: true, prefixOnly: true,
  options: [{ name: 'he_thong', type: 'string', description: 'boss | bicanh | chungdao | tongchien | all | foe | race | cd_<hệ thống> (bỏ trống = xem)' }, { name: 'gia_tri', type: 'string', description: 'kernel | legacy (với all: on|off · foe: 0–50 · race: on|off)' }],
  async run(ctx) {
    const ST = require('../game/settings'); const KN = require('../game/combatKernel'); const k = String(ctx.args.he_thong || '').trim().toLowerCase(); const v = String(ctx.args.gia_tri || '').trim().toLowerCase();
    const show = () => [`🧩 **Combat Kernel** (đổi: \`!kernel <hệ thống> kernel|legacy\`)`, ...KN.SYSTEMS.map((x) => `• ${KN.SYS_NAME[x]} (\`${x}\`): **${KN.mode(x)}**`),
      `• Cắt khẩn cấp \`all\`: **${ST.get('kernel_all', 'on')}** (off = mọi hệ thống về legacy)`, `• \`foe\` (Thiêu Đốt/độc lên kẻ địch PvE = % một đòn điển hình): **${KN.foePct()}**`, `• \`race\` (kỹ năng tộc tự phát): **${ST.get('kernel_race_auto', 'off')}** (off = người chơi bấm nút Kỹ Năng Tộc)`, `• Hồi chiêu kỹ năng tộc nhân (\`cd_<hệ thống>\`): ${KN.SYSTEMS.map((x) => `${x} ×${KN.cdMult(x)}`).join(' · ')}`].join('\n');
    if (!k) return ctx.send(show());
    if (KN.SYSTEMS.includes(k)) { if (!['kernel', 'legacy'].includes(v)) return ctx.send('❌ Giá trị: `kernel` hoặc `legacy`.'); ST.set(`kernel_${k}`, v); return ctx.send(`✅ ${KN.SYS_NAME[k]} = **${v}** (áp dụng ngay cho lượt đánh kế tiếp; trận đang dở giữ hiệu ứng đã có).`); }
    if (k === 'all') { if (!['on', 'off'].includes(v)) return ctx.send('❌ Giá trị: `on` hoặc `off`.'); ST.set('kernel_all', v); return ctx.send(`✅ kernel_all = **${v}**.`); }
    if (k.startsWith('cd_') && KN.SYSTEMS.includes(k.slice(3))) { if (!/^\d+$/.test(v) || Number(v) < 1 || Number(v) > 100) return ctx.send('❌ Giá trị: số nguyên 1–100.'); ST.set(`kernel_${k}`, v); return ctx.send(`✅ Hồi chiêu kỹ năng tộc ở ${KN.SYS_NAME[k.slice(3)]} = ×**${v}**.`); }
    if (k === 'race') { if (!['on', 'off'].includes(v)) return ctx.send('❌ Giá trị: `on` hoặc `off`.'); ST.set('kernel_race_auto', v); return ctx.send(`✅ kỹ năng tộc tự phát = **${v}** (mặc định off: người chơi tự bấm nút).`); }
    if (k === 'foe') { if (!/^\d+$/.test(v) || Number(v) > 50) return ctx.send('❌ Giá trị: số nguyên 0–50.'); ST.set('kernel_foe_dot_pct', v); return ctx.send(`✅ kernel_foe_dot_pct = **${v}**.`); }
    return ctx.send(`❌ Không hợp lệ.\n${show()}`);
  },
});

const PVP_KEYS = { pvp_hp_mode: ['real', 'norm'], pvp_hp_exp_pct: [5, 100], pvp_hp_lo_pct: [30, 100], pvp_hp_hi_pct: [100, 300], pvp_regen_permille: [0, 100], pvp_resume_window: [0, 86400], pvp_effects_mode: ['real', 'log'], pvp_killmove_cd: [0, 10] };
defineCommand({
  name: 'pvpset', description: '[Admin] Xem / đổi cấu hình PvP: HP thật, hồi phục, cửa sổ khôi phục trận, hiệu ứng, hồi chiêu Sát Chiêu', admin: true, prefixOnly: true,
  options: [{ name: 'khoa', type: 'string', description: 'Tên cấu hình (bỏ trống = xem tất cả)' }, { name: 'gia_tri', type: 'string', description: 'Giá trị mới' }],
  async run(ctx) {
    const ST = require('../game/settings'); const k = String(ctx.args.khoa || '').trim(); const v = String(ctx.args.gia_tri || '').trim();
    const show = () => Object.entries(PVP_KEYS).map(([key, r]) => `• \`${key}\` = **${ST.get(key, '(mặc định)')}** _(${typeof r[0] === 'string' ? r.join(' | ') : `${r[0]}–${r[1]}`})_`).join('\n');
    if (!k) return ctx.send(`⚙️ **Cấu hình PvP** (đổi: \`!pvpset <khoá> <giá trị>\`)\n${show()}`);
    const r = PVP_KEYS[k]; if (!r) return ctx.send(`❌ Khoá không hợp lệ. Có: ${Object.keys(PVP_KEYS).map((x) => `\`${x}\``).join(', ')}`);
    if (!v) return ctx.send(`❌ Thiếu giá trị. Hiện tại \`${k}\` = **${ST.get(k, '(mặc định)')}**.`);
    if (typeof r[0] === 'string' ? !r.includes(v) : !(/^\d+$/.test(v) && Number(v) >= r[0] && Number(v) <= r[1])) return ctx.send(`❌ Giá trị phải ${typeof r[0] === 'string' ? `là ${r.join(' hoặc ')}` : `từ ${r[0]} đến ${r[1]}`}.`);
    ST.set(k, v); return ctx.send(`✅ \`${k}\` = **${v}** (áp dụng cho trận mới).`);
  },
});

defineCommand({
  name: 'phienban', description: '[Admin] Xem mã bản (ID), phiên bản, host của bot đang trả lời — để phát hiện 2 bản bot chạy cùng token', admin: true, prefixOnly: true,
  async run(ctx) {
    const I = require('../instance').info(); const dup = require('../errorlog').getDup();
    return ctx.send([`🆔 **Bản bot đang trả lời:** \`${I.id}\` · phiên bản **v${I.version}**`, `🖥️ Host \`${I.host}\` · PID ${I.pid} · Node ${I.node} · RAM ${I.rssMb} MB`, `🕒 Chạy liên tục từ <t:${I.bootAt}:R>`,
      dup.count ? `🚨 Đã gặp **${dup.count}** lần "đã có bản khác trả lời trước" (40060), lần cuối <t:${Math.trunc(dup.last / 1000)}:R>.` : '✅ Chưa thấy dấu hiệu bản khác cùng trả lời.',
      '👉 Gõ lệnh này **3–4 lần liên tiếp**: nếu ra **nhiều tin trả lời** hoặc **ID / phiên bản khác nhau** ⇒ đang có bản bot khác chạy cùng token. Cách dứt điểm: Developer Portal → Bot → **Reset Token**, rồi chỉ dán token mới vào MỘT nơi (VibeHost).'].join('\n'));
  },
});

/** Lấy nguồn DB từ lệnh: đính kèm Discord (slash `file` hoặc tệp đính kèm tin nhắn) HOẶC link (slash `link` hoặc link trong tin nhắn tiền tố). */
function dbSourceOf(ctx) {
  const att = ctx.attachments && ctx.attachments[0];
  const text = ctx.message ? String(ctx.message.content || '') : '';
  const httpOnly = (v) => (typeof v === 'string' && /^https?:\/\//i.test(v.trim()) ? v.trim() : null);
  const link = httpOnly(ctx.args && ctx.args.link) || (/https?:\/\/\S+/.exec(text) || [])[0] || httpOnly(ctx.args && ctx.args.file);
  if (att && att.url && att.name) return { url: att.url, name: att.name };
  return link ? { link } : null;
}
const sizeMb = (n) => `${(n / 1048576).toFixed(1)} MB`;

defineCommand({
  name: 'restore_db', description: '[Admin] THAY HẲN database từ file .db/.gz/.zip hoặc link tải (bỏ trống = bản sao lưu mới nhất)', admin: true,
  options: [{ name: 'file', type: 'attachment', description: 'File .db / .gz / .zip (bỏ trống = bản sao lưu gần nhất)' }, { name: 'link', type: 'string', description: 'Hoặc link tải trực tiếp (Drive / Dropbox / GitHub / bất kỳ)' }],
  async run(ctx) {
    const F = require('../db/fetchDb'); const src = dbSourceOf(ctx);
    let desc; let tmp = null;
    try {
      if (src) {
        await ctx.send('⏳ Đang tải file về host…');
        const got = await F.obtain(src, backupDir()); tmp = got.path;
        replaceDb(tmp);
        desc = `${src.link ? 'link' : `file đính kèm \`${got.name}\``} (${got.via === 'sqlite' ? '.db' : `.${got.via} → .db`}, ${sizeMb(got.bytes)}${got.cultivators != null ? `, ${fmtNum(got.cultivators)} nhân vật` : ''})`;
      } else {
        const cands = listBackups().filter((p) => !p.includes('PRE_RESTORE'));
        if (!cands.length) return ctx.send('❌ Không có bản sao lưu nào và cũng không có file/link. Đính kèm file hoặc dán link, hoặc chạy `/backupdb` trước.');
        replaceDb(cands[0]);
        desc = `bản sao lưu gần nhất \`${path.basename(cands[0])}\``;
      }
    } catch (e) { return ctx.send(`❌ Không khôi phục được — DB hiện tại KHÔNG bị thay đổi: ${String(e.message).slice(0, 600)}`); }
    finally { if (tmp) { try { fs.unlinkSync(tmp); } catch (_) { /* initDb→pruneBackups đã xoá file tạm */ } } }
    return ctx.send(`✅ Đã khôi phục database từ ${desc}.\n🛡️ Bản trước khi thay: \`tutien_PRE_RESTORE_*.db\` (xem \`/listdb\`).\n⚠️ Nên khởi động lại bot ngay sau lệnh này để chắc chắn mọi lệnh đọc đúng dữ liệu mới.`);
  },
});

defineCommand({
  name: 'nhapdb', description: '[Admin] GHÉP dữ liệu từ file .db/.gz/.zip hoặc link tải vào bot (không cần khởi động lại)', admin: true,
  options: [
    { name: 'file', type: 'attachment', description: 'File .db / .gz / .zip của bản cũ (hoặc dùng link)' },
    { name: 'link', type: 'string', description: 'Link tải trực tiếp (Drive / Dropbox / GitHub / bất kỳ)' },
    { name: 'chedo', type: 'string', description: 'ghep = dữ liệu cũ đè lên (mặc định) · bosung = chỉ thêm phần còn thiếu',
      choices: [{ name: 'ghep — dữ liệu cũ đè lên, giữ phần mới', value: 'ghep' }, { name: 'bosung — chỉ thêm phần chưa có', value: 'bosung' }] },
  ],
  async run(ctx) {
    const F = require('../db/fetchDb'); const src = dbSourceOf(ctx);
    if (!src) return ctx.send('❌ Hãy đính kèm file `.db` / `.gz` / `.zip` hoặc dán link tải trực tiếp. Ví dụ: `!nhapdb https://… bosung`.');
    const mode = (ctx.args.chedo === 'bosung' || (ctx.message && /(^|\s)bosung(\s|$)/i.test(ctx.message.content))) ? 'bosung' : 'ghep';
    await ctx.send('⏳ Đang tải file về host…');
    let got; try { got = await F.obtain(src, backupDir()); } catch (e) { return ctx.send(`❌ ${String(e.message).slice(0, 600)}\nKHÔNG thay đổi gì.`); }
    const tmp = got.path; const att = { name: got.name };
    let rep; const t0 = Date.now();
    try {
      await ctx.send(`✅ Tải xong (${sizeMb(got.bytes)}${got.via !== 'sqlite' ? `, giải nén ${got.via}` : ''}${got.cultivators != null ? `, ${fmtNum(got.cultivators)} nhân vật`: ''}). Đang sao lưu & ghép dữ liệu…`);
      if (fs.existsSync(D.DB_PATH)) makeBackup(path.join(backupDir(), `tutien_PRE_IMPORT_${stamp()}.db`));
      rep = mergeOldDb(tmp, mode);
    } catch (e) {
      return ctx.send(`❌ Nhập thất bại, dữ liệu hiện tại KHÔNG bị thay đổi: ${e.message}`);
    } finally { try { fs.unlinkSync(tmp); } catch (_) { /* bỏ qua */ } }
    const top = rep.tables.filter((t) => t.rows).sort((a, b) => b.rows - a.rows).slice(0, 12).map((t) => `• \`${t.name}\`: ${fmtNum(t.rows)} dòng`);
    const n = D.get('SELECT COUNT(*) c FROM cultivators').c;
    const lines = [`✅ Đã nhập dữ liệu cũ (${mode === 'bosung' ? 'chỉ bổ sung' : 'ghép, dữ liệu cũ đè lên'}) từ \`${att.name}\` (${((Date.now() - t0) / 1000).toFixed(1)}s).`,
      `Tổng ${fmtNum(rep.rows)} dòng từ ${rep.tables.length} bảng · hiện có ${fmtNum(n)} nhân vật.`, ...top];
    if (rep.failed.length) lines.push(`⚠️ Bảng lỗi (đã bỏ qua): ${rep.failed.join('; ').slice(0, 400)}`);
    if (rep.skipped.length) lines.push(`ℹ️ Bảng không còn dùng: ${rep.skipped.join(', ').slice(0, 200)}`);
    lines.push('🛡️ Bản sao lưu trước khi nhập: `tutien_PRE_IMPORT_*.db` (xem `/listdb`, khôi phục bằng `/usedb`).');
    return ctx.send(lines.join('\n').slice(0, 1990));
  },
});

defineCommand({
  name: 'xuatdb', description: '[Admin] Xuất database hiện tại thành file .db.gz (nén) để mang sang bot/host khác', admin: true, prefixOnly: true,
  async run(ctx) {
    const F = require('../db/fetchDb'); const dir = backupDir(); const raw = path.join(dir, `_export_${stamp()}.db`); const gz = path.join(dir, `tutien_xuat_${stamp()}.db.gz`);
    let size;
    try { makeBackup(raw); size = await F.gzipTo(raw, gz); }
    catch (e) { try { fs.unlinkSync(gz); } catch (_) { /* không có */ } return ctx.send(`❌ Không xuất được: ${String(e.message).slice(0, 600)}`); }
    finally { try { fs.unlinkSync(raw); } catch (_) { /* không có */ } }
    const head = `✅ Đã xuất database (nén): \`${path.basename(gz)}\` — **${sizeMb(size)}**. Nạp lại bằng \`!nhapdb\` / \`/restore_db\` (đính kèm file hoặc link) — bot tự giải nén.`;
    if (size <= 9.5 * 1048576) { try { return await ctx.send({ content: head, files: [new AttachmentBuilder(gz)] }); } catch (_) { /* quá giới hạn của server → báo đường dẫn */ } }
    return ctx.send(`${head}\n📁 File quá lớn để đính kèm qua Discord — lấy từ thư mục \`db_backups\` của host (trình quản lý file), hoặc tự đưa lên Drive/GitHub rồi dùng link.`);
  },
});

defineCommand({
  name: 'listdb', description: '[Admin] Xem danh sách các bản sao lưu database đã lưu', admin: true,
  async run(ctx) {
    const b = listBackups();
    if (!b.length) return ctx.send('ℹ️ Chưa có bản sao lưu nào. Dùng `/backupdb` để tạo bản đầu tiên.');
    const lines = ['🗂️ **Danh sách bản sao lưu database** (mới nhất trước tiên):', ...b.map((p, i) => `**${i + 1}.** ${fmtEntry(p)}`),
      '\nDùng `/usedb <số thứ tự>` để chọn khôi phục (sẽ hỏi xác nhận trước khi ghi đè).'];
    return ctx.send(lines.join('\n').slice(0, 1990));
  },
});

defineCommand({
  name: 'usedb', description: '[Admin] Khôi phục database từ 1 bản sao lưu trong /listdb', admin: true,
  options: [{ name: 'so_thu_tu', type: 'int', required: true, description: 'Số thứ tự trong /listdb (1 = mới nhất)' }],
  async run(ctx) {
    const b = listBackups(); const n = ctx.args.so_thu_tu;
    if (!n || n < 1 || n > b.length) return ctx.send(`❌ Số thứ tự không hợp lệ. Hiện có ${b.length} bản sao lưu — dùng \`/listdb\` để xem lại.`);
    const chosen = b[n - 1];
    const emb = new EmbedBuilder().setTitle('⚠️ Xác nhận khôi phục database').setColor(0xe67e22).setDescription(
      `Bạn sắp GHI ĐÈ database hiện tại bằng bản sao lưu:\n${fmtEntry(chosen)}\n\nBản đang chạy sẽ được tự động sao lưu trước khi ghi đè, nhưng mọi thay đổi từ SAU thời điểm bản sao lưu này sẽ MẤT.\n\nBạn có chắc chắn muốn tiếp tục?`);
    const v = new View({ ownerId: ctx.user.id, timeout: 60 });
    let done = false;
    const finish = async (i, text) => { done = true; v.disableAll(); await i.update({ content: text, embeds: [], components: v.components() }); v.stop(); };
    v.button({ key: 'ok', label: 'Xác nhận', emoji: E.xacnhan, style: 'danger' }, async (i) => {
      if (done) return;
      if (!fs.existsSync(chosen)) return finish(i, `❌ File \`${path.basename(chosen)}\` không còn tồn tại. Đã huỷ.`);
      try { replaceDb(chosen); } catch (e) { return finish(i, `❌ Lỗi khi khôi phục: ${e.message}`); }
      return finish(i, `✅ Đã khôi phục database từ \`${path.basename(chosen)}\`.\n⚠️ Nên khởi động lại bot ngay sau lệnh này.`);
    });
    v.button({ key: 'no', label: 'Không', emoji: E.tuchoi, style: 'secondary' }, (i) => (done ? null : finish(i, 'Đã huỷ, không có gì thay đổi.')));
    return ctx.send({ embeds: [emb], components: v.components() });
  },
});

defineCommand({
  name: 'thuhoilinhthach', description: '[Admin] Thu hồi bớt Linh Thạch của 1 thành viên về đúng 1 mốc cố định', admin: true,
  options: [{ name: 'thanh_vien', type: 'user', required: true, description: 'Thành viên' }, { name: 'giu_lai', type: 'int', required: true, description: 'Số Linh Thạch giữ lại' }],
  async run(ctx) {
    const u = ctx.args.thanh_vien; const keep = ctx.args.giu_lai;
    const row = u && Cu.getCultivator(u.id);
    if (!row) return ctx.send(`❌ <@${u?.id}> chưa bắt đầu tu tiên.`);
    if (!(keep >= 0)) return ctx.send('❌ Số Linh Thạch giữ lại phải >= 0.');
    Cu.updateCultivator(u.id, { linh_thach: keep });
    return ctx.send(`✅ Đã thu hồi ${E.linhthach} Linh Thạch của <@${u.id}>: **${fmtNum(row.linh_thach)}** → **${fmtNum(keep)}** (vật phẩm giữ nguyên).`);
  },
});

defineCommand({
  name: 'phatcongphap', description: '[Admin] Sự Kiện Đặc Biệt: cấp 1 Công Pháp (mã 1001–1055, mặc định 1039 Càn Khôn Trấn Giới Kinh) cho 1 thành viên', admin: true,
  options: [{ name: 'thanh_vien', type: 'user', required: true, description: 'Thành viên nhận' }, { name: 'ma', type: 'int', description: 'Mã công pháp 1001–1055 (bỏ trống = 1039)' }],
  async run(ctx) {
    const u = ctx.args.thanh_vien; const tier = ctx.args.ma || 1039;
    if (!u || !Cu.getCultivator(u.id)) return ctx.send(`❌ <@${u?.id}> chưa bắt đầu tu tiên.`);
    const CP16 = require('../game/congphapV16');
    if (!CP16.isNew(tier)) return ctx.send('❌ Mã công pháp phải nằm trong 1001–1055.');
    return ctx.send(`${CP16.grantEvent(u.id, tier)} (người nhận: <@${u.id}>)`);
  },
});

defineCommand({
  name: 'loigannhat', description: '[Admin] Xem các lỗi gần nhất của bot (kèm mã lỗi người chơi báo)', admin: true,
  options: [{ name: 'ma_loi', type: 'string', description: 'Mã lỗi cần xem chi tiết (bỏ trống = danh sách)' }],
  async run(ctx) {
    const { getRecent } = require('../errorlog');
    const list = getRecent();
    const st = require('../errorlog').getStale();   // lượt bấm hết hạn (10062) — không tính là lỗi code
    const staleNote = st.count ? `\n⏱️ Có **${st.count}** lượt bấm bị hết hạn (bot trả lời >3s, lần cuối <t:${Math.trunc(st.last / 1000)}:R>) — do host/mạng chậm hoặc vòng lặp bị chặn; xem console để biết "🐢 Vòng lặp bị chặn".` : '';
    const nt = require('../errorlog').getNet();   // lỗi mạng/DNS tạm thời — không phải lỗi code
    const dupN = require('../errorlog').getDup(); const dupNote = dupN.count ? `\n🚨 **${dupN.count}** lần "đã có bản bot khác trả lời trước" (40060) — nghi đang chạy 2 bản bot cùng token, gõ \`!phienban\` nhiều lần để kiểm tra.` : '';
    const upNote = dupNote + `\n🕒 Bot chạy liên tục từ <t:${require('../ui/kit').BOOT_AT}:R> (khởi động lại = mọi menu/biểu mẫu cũ báo "không còn").`;
    const netNote = upNote + (nt.count ? `\n🌐 Có **${nt.count}** lần mạng/DNS chập chờn (${nt.lastCode}, lần cuối <t:${Math.trunc(nt.last / 1000)}:R>) — do host/mạng, không phải lỗi game; bot tự thử lại khi gửi tin. Nếu liên tục: kiểm tra mạng của host (VibeHost) hoặc khởi động lại.` : '');
    if (!list.length) return ctx.send(`✅ Chưa ghi nhận lỗi nào kể từ lần khởi động gần nhất.${staleNote}${netNote}`);
    const code = (ctx.args.ma_loi || '').trim().toLowerCase();
    if (code) {
      const e = list.find((x) => x.code === code);
      return ctx.send(e ? `**[${e.code}]** ${e.where}\n\`\`\`\n${e.msg.slice(0, 1700)}\n\`\`\`` : '❌ Không có lỗi mang mã này (chỉ giữ 20 lỗi gần nhất).');
    }
    return ctx.send(`🧾 **${list.length} lỗi gần nhất** (mới nhất trước):\n` + list.slice(0, 10).map((e) => `• \`${e.code}\` — ${e.where} — <t:${Math.trunc(e.at / 1000)}:R>`).join('\n') + staleNote + netNote + '\nDùng `/loigannhat ma_loi:<mã>` để xem chi tiết. File đầy đủ: `logs/error.log`.');
  },
});

module.exports = { makeBackup, listBackups };

// ẩn / xoá một người khỏi bảng xếp hạng + công tắc bật/tắt
defineCommand({
  name: 'bxh', description: '[Admin] Ẩn hoặc xoá một người khỏi bảng xếp hạng; bật/tắt tính năng ẩn (an | xoa | hien | ds | bat | tat)', anyAdmin: true, prefixOnly: true,
  options: [{ name: 'hanh_dong', type: 'string', description: 'an | xoa | hien | ds | bat | tat (bỏ trống = hướng dẫn)' }, { name: 'thanh_vien', type: 'user', description: 'Người chơi (@ hoặc ID)' }],
  async run(ctx) {
    const LB = require('../game/lbHide'); const a = String(ctx.args.hanh_dong || '').trim().toLowerCase();
    const help = () => ['🏆 **Ẩn / xoá khỏi bảng xếp hạng** — chỉ admin', `Tính năng đang: **${LB.enabled() ? 'BẬT' : 'TẮT'}** · đang ẩn/xoá: **${LB.list().length}** người`,
      '`!bxh an @người [lý do]` — **ẩn**: không hiện ở bảng, dữ liệu giữ nguyên.', '`!bxh xoa @người [lý do]` — **xoá**: ẩn + gỡ điểm xếp hạng đã lưu (thành tích Siêu Thoát, sát thương Boss đã kết thúc); có bản sao để khôi phục.',
      '`!bxh hien @người` — hiện lại + khôi phục điểm đã gỡ · `!bxh ds` — danh sách', '`!bxh tat` / `!bxh bat` — tắt/bật cả tính năng (tắt = mọi người hiện lại, dữ liệu ẩn/xoá vẫn giữ).',
      '_Áp dụng: Thiên Kiêu Bảng, sát thương Boss, bảng thành tích Siêu Thoát, bảng Chuỗi Đồng Tu. Không áp: bảng Tông Môn/Tông Chiến, Đại Phú Đường._'].join('\n');
    if (!a) return ctx.send(help());
    if (a === 'bat' || a === 'tat') { LB.setEnabled(a === 'bat'); return ctx.send(`✅ Tính năng ẩn/xoá khỏi bảng xếp hạng: **${a === 'bat' ? 'BẬT' : 'TẮT'}**.`); }
    if (a === 'ds') { const rows = LB.list(); return ctx.send(rows.length ? [`📋 **Đang ẩn/xoá** (${rows.length}) — tính năng ${LB.enabled() ? 'BẬT' : 'TẮT'}`, ...rows.map((r) => `• <@${r.user_id}> \`${r.user_id}\` — **${r.mode === 'xoa' ? 'xoá' : 'ẩn'}** · <t:${r.ts}:d>${r.reason ? ` · ${r.reason}` : ''}`)].join('\n').slice(0, 1900) : 'Chưa ẩn/xoá ai.'); }
    if (!['an', 'xoa', 'hien'].includes(a)) return ctx.send(`❌ Hành động không hợp lệ.\n${help()}`);
    const uid = ctx.args.thanh_vien ? String(ctx.args.thanh_vien.id) : '';
    if (!uid) return ctx.send('❌ Cần người chơi: `!bxh ' + a + ' @người` hoặc `!bxh ' + a + ' <ID>`.');
    if (a === 'hien') { const r = LB.unset(uid, ctx.user.id); return ctx.send(r.ok ? `✅ <@${uid}> đã hiện lại trên bảng xếp hạng${r.restored ? ` (khôi phục ${r.restored} dòng điểm đã gỡ)` : ''}.` : `ℹ️ ${r.error}`); }
    const reason = String((ctx.message && ctx.message.content) || '').trim().split(/\s+/).slice(3).join(' ');
    const r = LB.set(uid, a, ctx.user.id, reason); if (!r.ok) return ctx.send(`❌ ${r.error}`);
    return ctx.send(a === 'an' ? `🙈 Đã **ẩn** <@${uid}> khỏi bảng xếp hạng${r.restored ? ` (trả lại ${r.restored} dòng điểm đã gỡ trước đó)` : ''}.${LB.enabled() ? '' : ' ⚠️ Tính năng đang TẮT — `!bxh bat` để có hiệu lực.'}`
      : `🗑️ Đã **xoá** <@${uid}> khỏi bảng xếp hạng (gỡ ${r.purged} dòng điểm lưu riêng, có bản sao khôi phục).${LB.enabled() ? '' : ' ⚠️ Tính năng đang TẮT — `!bxh bat` để có hiệu lực.'}`);
  },
});

// tăng tu vi (Tu Luyện / Bế Quan / Bế Quan Treo) RIÊNG cho 1 người, hoặc cho tất cả
defineCommand({
  name: 'tangexp', description: '[Admin] Tăng tốc tu vi riêng cho 1 người (người khác giữ nguyên) hoặc cho tất cả (dat | xoa | ds | tat | bat | all)', anyAdmin: true, prefixOnly: true,
  options: [{ name: 'a', type: 'string', description: 'dat | xoa | ds | tat | bat | all | @người' }, { name: 'b', type: 'string', description: '@người/ID hoặc hệ số' }, { name: 'c', type: 'string', description: 'hệ số hoặc số phút' }, { name: 'd', type: 'string', description: 'số phút (0 = vĩnh viễn)' }],
  async run(ctx) {
    const PB = require('../game/playerBoost'); const ST = require('../game/settings'); const N = (x) => String(Math.round(x * 100) / 100);
    const uidOf = (t) => { const m = /\d{15,}/.exec(String(t || '')); return m ? m[0] : ''; };
    const sp = ST.speedInfo();
    const help = () => ['⚡ **Tăng tu vi riêng / toàn server** — chỉ admin', `Hệ số riêng: **${PB.enabled() ? 'BẬT' : 'TẮT'}** · đang có **${PB.list().length}** người · Toàn server: **${sp.active ? `×${N(sp.mult)}` : 'bình thường (×1)'}**`,
      '`!tangexp dat @người <hệ số> [phút]` — chỉ người đó nhận tu vi ×hệ số (0,1–100); phút bỏ trống hoặc 0 = vĩnh viễn. (viết tắt: `!tangexp @người 5 60`)',
      '`!tangexp yeucau @người 10 [phút]` — **hạ yêu cầu đột phá** riêng người đó: người khác cần 100 tu vi thì người này chỉ cần 10 (chia cho số nhập, 0,1–1000).', '`!tangexp yeucau @người x2 [phút]` — **tăng yêu cầu**: người này cần **gấp đôi** tu vi để đột phá (`x3` = gấp ba…). `!tangexp yeucau xoa @người` để bỏ.', '`!tangexp xoa @người` — bỏ hệ số tu vi riêng · `!tangexp ds` — danh sách (cả hệ số lẫn yêu cầu đột phá)', '`!tangexp tat` / `!tangexp bat` — tắt/bật mọi hệ số riêng (dữ liệu giữ nguyên)',
      '`!tangexp all <hệ số> [phút]` — tăng cho TẤT CẢ mọi người (`!tangexp all 1` = về bình thường). Cùng cơ chế với `/tangtoctuluyen`.',
      '_Hệ số tu vi áp: Tu Luyện, Bế Quan, Bế Quan Treo. Yêu cầu đột phá áp: điều kiện đột phá + mọi chỗ hiển thị tu vi cần. Hệ số riêng nhân CHỒNG với hệ số toàn server. Không áp: tu vi từ Boss/Bí Cảnh/Chứng Đạo, EXP Nghề._'].join('\n');
    let a = String(ctx.args.a || '').trim().toLowerCase(); let rest = [ctx.args.b, ctx.args.c, ctx.args.d];
    if (!a) return ctx.send(help());
    if (uidOf(a)) { rest = [ctx.args.a, ctx.args.b, ctx.args.c]; a = 'dat'; }               // !tangexp @người 5 60
    const by = ctx.user.id;
    if (a === 'bat' || a === 'tat') { PB.setEnabled(a === 'bat'); return ctx.send(`✅ Hệ số tu vi riêng: **${a === 'bat' ? 'BẬT' : 'TẮT'}**.`); }
    if (a === 'yeucau') {
      const sub = String(rest[0] || '').trim().toLowerCase();
      if (sub === 'xoa') { const u = uidOf(rest[1]); if (!u) return ctx.send('❌ Cần người chơi: `!tangexp yeucau xoa @người`'); const r = PB.clearNeed(u, by); return ctx.send(r.ok ? `✅ <@${u}> cần tu vi đột phá **bình thường** trở lại.` : `ℹ️ ${r.error}`); }
      const u = uidOf(rest[0]); const tok = String(rest[1] === undefined ? '' : rest[1]).trim().toLowerCase().replace(',', '.');
      const times = /^[x*]/.test(tok);                                   // `x2` = cần GẤP 2 lần (khó hơn) ⇒ số chia = 1/2
      const num = tok === '' ? NaN : Number(times ? tok.slice(1) : tok); const d = times ? (Number.isFinite(num) && num > 0 ? 1 / num : NaN) : num;
      if (!u || !Number.isFinite(d)) return ctx.send('❌ Cú pháp: `!tangexp yeucau @người <số chia> [phút]` — `10` = dễ hơn (người khác cần 100, người này cần 10); `x2` = KHÓ hơn (người này cần gấp đôi)');
      const r = PB.setNeed(u, d, rest[2], by); if (!r.ok) return ctx.send(`❌ ${r.error}`);
      const when = r.until ? `đến <t:${r.until}:R>` : '(vĩnh viễn)'; const off = PB.enabled() ? '' : ' ⚠️ Hệ số riêng đang TẮT — `!tangexp bat`.';
      if (r.div < 1) return ctx.send(`🔒 <@${u}> cần **gấp ${N(1 / r.div)} lần** tu vi để đột phá (người khác cần 100 thì người này cần ${N(100 / r.div)}) ${when} — **chỉ người này**.${off}`);
      return ctx.send(`🔓 <@${u}> chỉ cần **1/${N(r.div)}** tu vi để đột phá (người khác cần ${N(r.div)} thì người này cần 1) ${when} — **chỉ người này**.${off}`);
    }
    if (a === 'ds') { const rows = PB.list(); const nrows = PB.listNeed(); return ctx.send(rows.length || nrows.length ? [`📋 **Hệ số tu vi riêng** (${rows.length}) · **hạ yêu cầu đột phá** (${nrows.length}) — tính năng ${PB.enabled() ? 'BẬT' : 'TẮT'}`, ...nrows.map((r) => `• <@${r.user_id}> \`${r.user_id}\` — đột phá cần ${r.div < 1 ? `**gấp ${N(1 / r.div)} lần**` : `**1/${N(r.div)}**`} · ${r.until ? `đến <t:${r.until}:R>${r.active ? '' : ' (đã hết)'}` : 'vĩnh viễn'}${!PB.enabled() ? ' (đang tắt)' : ''}`), ...rows.map((r) => `• <@${r.user_id}> \`${r.user_id}\` — **×${N(r.mult)}** · ${r.until ? `đến <t:${r.until}:R>${r.active ? '' : ' (đã hết)'}` : 'vĩnh viễn'}${!PB.enabled() ? ' (đang tắt)' : ''}`)].join('\n').slice(0, 1900) : 'Chưa đặt hệ số riêng cho ai.'); }
    if (a === 'all') {
      const m = rest[0] === undefined || String(rest[0]).trim() === '' ? NaN : Number(String(rest[0]).replace(',', '.')); const mins = Math.max(0, Math.floor(Number(rest[1]) || 0));
      if (!Number.isFinite(m)) return ctx.send('❌ Cú pháp: `!tangexp all <hệ số> [phút]`');
      const i = ST.setSpeed(m, mins); try { require('../game/admin17').log(by, 'tangexp_all', '', `x${i.mult}${mins ? ` ${mins}p` : ''}`); } catch (_) { /* nhật ký phụ */ }
      return ctx.send(i.active ? `⚡ Tu vi **TẤT CẢ mọi người** ×**${N(i.mult)}** ${i.until ? `đến <t:${i.until}:R>` : '(không hết hạn)'}.` : '✅ Toàn server về **bình thường (×1)**.');
    }
    if (a === 'xoa') { const u = uidOf(rest[0]); if (!u) return ctx.send('❌ Cần người chơi: `!tangexp xoa @người`'); const r = PB.clear(u, by); return ctx.send(r.ok ? `✅ Đã bỏ hệ số riêng của <@${u}> (về bình thường).` : `ℹ️ ${r.error}`); }
    if (a === 'dat') {
      const u = uidOf(rest[0]); const m = rest[1] === undefined || String(rest[1]).trim() === '' ? NaN : Number(String(rest[1]).replace(',', '.')); if (!u || !Number.isFinite(m)) return ctx.send('❌ Cú pháp: `!tangexp dat @người <hệ số> [phút]`');
      const r = PB.set(u, m, rest[2], by); if (!r.ok) return ctx.send(`❌ ${r.error}`);
      return ctx.send(`⚡ <@${u}> nhận tu vi ×**${N(r.mult)}** ${r.until ? `đến <t:${r.until}:R>` : '(vĩnh viễn)'} — **chỉ người này**, mọi người khác giữ nguyên.${PB.enabled() ? '' : ' ⚠️ Hệ số riêng đang TẮT — `!tangexp bat`.'}${r.mult < 1 ? ' (hệ số < 1 = làm chậm)' : ''}`);
    }
    return ctx.send(`❌ Hành động không hợp lệ.\n${help()}`);
  },
});

// [Admin] bù chỉ số theo chuẩn cảnh giới — gõ ID (có thể nhiều ID), chỉ NÂNG chỉ số đang thấp hơn chuẩn của cảnh giới + tầng hiện tại.
defineCommand({
  name: 'capchiso', description: '[Admin] Bù chỉ số gốc cho đủ chuẩn cảnh giới: ?capchiso <ID…> [xem] | all [xem] | auto bat|tat', admin: true, prefixOnly: true,
  options: [{ name: 'id', type: 'string', required: true, description: 'ID Discord (nhiều ID cách nhau bằng dấu cách); thêm "xem" để chỉ xem trước' }],
  async run(ctx) {
    const BT = require('../game/breakthrough227'); const { fmtNum } = require('../util'); const R = require('../game/realm');
    const rawText = ctx.message ? ctx.message.content.split(/\s+/).slice(1).join(' ') : String(ctx.args.id || '');
    const dry = /(^|\s)(xem|preview|thu)(\s|$)/i.test(rawText);
    const AC = require('../game/autocap227');
    if (/(^|\s)auto(\s|$)/i.test(rawText)) {   // bật/tắt tự bù khi khởi động
      const S = require('../game/settings'); const off = /(^|\s)(tat|off)(\s|$)/i.test(rawText); const on = /(^|\s)(bat|on)(\s|$)/i.test(rawText);
      if (off) S.set('autocapchiso', 'off'); else if (on) S.set('autocapchiso', 'on');
      return ctx.send(`⚖️ Tự động bù chỉ số khi khởi động: **${AC.enabled() ? 'BẬT' : 'TẮT'}**. Đổi: \`?capchiso auto bat|tat\`.`);
    }
    if (/(^|\s)(all|tatca)(\s|$)/i.test(rawText)) {   // quét toàn bộ người chơi
      const r = AC.sweep({ dry, adminId: ctx.user.id });
      if (r.aborted) return ctx.send(r.error);
      return ctx.send(`🛠️ **Bù chỉ số toàn server**${dry ? ' _(chỉ xem trước — chưa ghi)_' : ''}\n${dry ? '🔎' : '✅'} ${r.total} người chơi · ${dry ? 'cần bù' : 'đã bù'}: **${dry ? r.need : r.fixed}**${r.backup ? `\n💾 Sao lưu: \`${r.backup}\`` : ''}\n_Chỉ nâng, không hạ. Chạy lại không cộng trùng._`);
    }
    const ids = [...new Set((rawText.match(/\d{15,}/g) || []))].slice(0, 10);
    if (!ids.length) return ctx.send('❌ Cú pháp: `?capchiso <ID> [ID…] [xem]` · `?capchiso all [xem]` (toàn server) · `?capchiso auto bat|tat` — ID Discord ≥ 15 chữ số (tối đa 10 người/lần). Thêm `xem` để chỉ xem trước, không ghi.');
    const adminId = ctx.user.id; const out = [`🛠️ **Bù chỉ số theo chuẩn cảnh giới**${dry ? ' _(chỉ xem trước — chưa ghi)_' : ''}`];
    for (const id of ids) {
      const r = BT.catchUp(id, adminId, dry);
      if (!r.ok) { out.push(`❌ \`${id}\`: ${r.msg}`); continue; }
      const realm = R.realmDisplay(r.row.realm_index, r.row.stage_index, true);
      if (!r.plan.any) { out.push(`✅ <@${id}> (${realm}): đã đủ chuẩn — không đổi gì.`); continue; }
      const n = r.plan.need; const b = r.before; const a = r.after;
      out.push(`${dry ? '🔎' : '✅'} <@${id}> · **${realm}** — chỉ số gốc ${dry ? 'sẽ cộng' : 'đã cộng'}: ❤️ +${fmtNum(n.hp)} · ⚔️ +${fmtNum(n.atk)} · 🛡️ +${fmtNum(n.def)} · ⚡ +${fmtNum(n.spd)}${r.plan.flatNeed ? ` · 🔥 thưởng Độ Kiếp +${fmtNum(r.plan.flatNeed)}` : ''}`);
      if (!dry) out.push(`   ↳ Chỉ số thực: ❤️ ${fmtNum(b.maxHp)} → **${fmtNum(a.maxHp)}** · ⚔️ ${fmtNum(b.atk)} → **${fmtNum(a.atk)}** · 🛡️ ${fmtNum(b.def)} → **${fmtNum(a.def)}** · ⚡ ${fmtNum(b.spd)} → **${fmtNum(a.spd)}** · 🔥 Lực Chiến ${fmtNum(b.lucChien)} → **${fmtNum(a.lucChien)}**`);
    }
    out.push('_Chỉ nâng chỉ số đang thấp hơn chuẩn (thể chất thường, không công pháp/trang bị); người đã cao hơn chuẩn giữ nguyên. Ghi vào nhật ký admin._');
    return ctx.send(out.join('\n').slice(0, 1990));
  },
});
