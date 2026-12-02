'use strict';
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const { defineCommand } = require('./framework');
const Cu = require('../game/cultivator');
const A = require('../game/actionsBasic');
const { doDotpha } = require('../game/dotpha');
const { E } = require('../game/emoji');
const { mainComponents } = require('../ui/menus');
const CHAR = require('../ui/templates/character');
const CULT = require('../ui/templates/cultivation');
const BT = require('../ui/templates/breakthrough');
const { tryUserLock } = require('../ui/kit');

const BUSY = '⚠️ Bạn đang thao tác quá nhanh, vui lòng chờ lượt trước xử lý xong rồi thử lại.';

defineCommand({
  name: 'batdau', description: 'Bắt đầu con đường tu tiên của bạn',
  async run(ctx) {
    if (Cu.getCultivator(ctx.user.id)) return ctx.send('Bạn đã bước lên con đường tu tiên rồi, dùng `/tutien` để xem menu.');
    const [linhCan, theChat] = Cu.createCultivator(ctx.user.id);
    const { createEmbed } = require('../ui/components/baseEmbed');
    const { statField } = require('../ui/components/statField');
    const emb = createEmbed({
      cat: 'thiendao', header: 'KHAI MỞ ĐẠO NGHIỆP', status: 'Con đường tu tiên bắt đầu',
      description: `<@${ctx.user.id}> đã bước chân vào con đường tu tiên.`,
      fields: [statField('linhcan', 'Linh căn', linhCan, { raw: true }), statField('thechat', 'Thể chất', theChat, { raw: true })],
      footer: 'Dùng /tutien để mở menu tu luyện.',
    });
    return ctx.send({ embeds: [emb] });
  },
});

defineCommand({
  name: 'tutien', description: 'Mở menu tu tiên', needsCultivator: true,
  async run(ctx) {
    const row = Cu.getCultivator(ctx.user.id);
    const user = ctx.guild?.members?.cache?.get(ctx.user.id) || ctx.user;
    // menu chính là nút TĨNH: sống qua restart; không đính kèm file nên không phụ thuộc quyền "Attach Files".
    return ctx.send({ embeds: [CHAR.build(user, row, 'tongquan')], components: mainComponents('tongquan') });
  },
});

const locked = (fn) => async (ctx) => {
  const unlock = tryUserLock(ctx.user.id);
  if (!unlock) return ctx.send({ embeds: [require('../ui/notifications').warning(BUSY, { footer: 'E008 · Dữ liệu đang được xử lý' })] });
  try { return await ctx.send(fn(ctx.user.id)); } finally { unlock(); }
};
const cultRun = (kind, run) => locked((id) => { const r = run(id); return { embeds: [r.ok ? CULT.result(r) : CULT.cooldown(kind, r.remain)] }; });
defineCommand({ name: 'tuluyen', description: 'Tu luyện nhanh nhận tu vi', needsCultivator: true, run: cultRun('tuluyen', A.tuluyenR) });
defineCommand({ name: 'dongquan', description: 'Bế quan tu luyện lượng lớn tu vi', needsCultivator: true, run: cultRun('dongquan', A.dongquanR) });
defineCommand({
  name: 'dotpha', description: 'Đột phá cảnh giới', needsCultivator: true,
  async run(ctx) {
    const d = require('../game/dotpha').dotphaR(ctx.user.id);
    await ctx.send(BT.payload(d));   // kèm ảnh banner theo nhóm khi đại cảnh giới
    if (d.kind === 'success' && d.major && ctx.guild) require('../ui/worldAnnounce').announceBreakthrough((ctx.interaction || ctx.message).client, ctx.guild.id, ctx.user, d).catch(() => {});
  },
});
// thống kê đột phá (số lần · cảnh giới cao nhất · thành tựu · lịch sử) — chỉ gõ bằng tiền tố vì Discord giới hạn 100 lệnh slash.
defineCommand({
  name: 'thongkedotpha', description: 'Xem thống kê đột phá, cảnh giới cao nhất và thành tựu', needsCultivator: true, prefixOnly: true,
  run: (ctx) => ctx.send({ embeds: [require('../ui/btViews227').statsEmbed(ctx.user, require('../game/cultivator').getCultivator(ctx.user.id))] }),
});
// Bù chỉ số cho các lần đột phá đã bị +0 (trần chỉ số cũ). Người chơi tự bù cho mình; Admin bù theo ID hoặc toàn server. Chỉ gõ bằng tiền tố (Discord giới hạn 100 lệnh slash).
defineCommand({
  name: 'budotpha', description: 'Bù chỉ số cho các lần đột phá bị +0: ?budotpha [xem] · Admin: ?budotpha <ID…> | all [xem]', needsCultivator: true, prefixOnly: true,
  options: [{ name: 'id', type: 'string', required: false, description: 'Admin: ID Discord hoặc "all"; thêm "xem" để chỉ xem trước' }],
  async run(ctx) {
    const BP = require('../game/budotpha227'); const AC = require('../game/autocap227'); const { fmtNum } = require('../util'); const { isAdminApprover } = require('./framework');
    const raw = ctx.message ? ctx.message.content.split(/\s+/).slice(1).join(' ') : String((ctx.args && ctx.args.id) || '');
    const dry = /(^|\s)(xem|preview|thu)(\s|$)/i.test(raw); const all = /(^|\s)(all|tatca)(\s|$)/i.test(raw); const ids = [...new Set(raw.match(/\d{15,}/g) || [])].slice(0, 10);
    if (/(^|\s)auto(\s|$)/i.test(raw)) {
      if (!isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin được đổi chế độ tự bù.');
      const on = /(^|\s)(bat|on|bật)(\s|$)/i.test(raw); const off = /(^|\s)(tat|off|tắt)(\s|$)/i.test(raw); const S = require('../game/settings');
      if (off) S.set('autobudotpha', 'off'); else if (on) S.set('autobudotpha', 'on');
      return ctx.send(`🛠️ Tự động quét & bù đột phá +0 (khởi động · mỗi 10 phút · ngay sau đột phá): **${AC.budotphaAuto() ? 'BẬT' : 'TẮT'}**. Đổi: \`?budotpha auto bat|tat\`.`);
    }
    const sg = (n) => `+${fmtNum(n)}`;
    const one = (id) => {
      const r = BP.apply(id, ctx.user.id, dry); if (!r.ok) return `❌ ${id}: ${r.msg}`;
      if (!r.plan.any) return `✅ <@${id}>: không có lần đột phá nào thiếu chỉ số — không cần bù.`;
      const t = r.plan.total; const lc = r.after.lucChien - r.before.lucChien;
      return `${dry ? '🔎 (xem trước)' : '✅'} <@${id}> — bù **${r.plan.count}** lần đột phá: ❤️ HP ${sg(t.hp)} · ⚔️ ATK ${sg(t.atk)} · 🛡️ DEF ${sg(t.def)} · ⚡ SPD ${sg(t.spd)}${dry ? '' : ` · 🔥 Lực Chiến ${sg(lc)}`}`;
    };
    if (all || ids.length) {
      if (!isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin được bù cho người khác. Người chơi gõ `?budotpha` để bù cho chính mình.');
      if (all) { const r = AC.sweepBudotpha({ dry, adminId: ctx.user.id }); if (r.aborted) return ctx.send(r.error); return ctx.send(`🛠️ **Bù chỉ số đột phá toàn server**${dry ? ' _(chỉ xem trước)_' : ''}\n${dry ? '🔎 cần bù' : '✅ đã bù'}: **${dry ? r.need : r.fixed}** người${r.backup ? `\n💾 Sao lưu: \`${r.backup}\`` : ''}\n_Mỗi lần đột phá chỉ được bù một lần; chạy lại không cộng trùng._`); }
      return ctx.send(ids.map(one).join('\n'));
    }
    return ctx.send(one(ctx.user.id));
  },
});
defineCommand({
  name: 'chandoandotpha', description: 'Chẩn đoán vì sao đột phá không tăng chỉ số: ?chandoandotpha · Admin: ?chandoandotpha <ID>', needsCultivator: true, prefixOnly: true,
  options: [{ name: 'id', type: 'string', required: false, description: 'Admin: ID Discord cần chẩn đoán' }],
  async run(ctx) {
    const BP = require('../game/budotpha227'); const AC = require('../game/autocap227'); const G = require('../data/growth227'); const Cu = require('../game/cultivator'); const SS = require('../game/stat21'); const D = require('../db'); const { fmtNum } = require('../util'); const { isAdminApprover } = require('./framework');
    const raw = ctx.message ? ctx.message.content.split(/\s+/).slice(1).join(' ') : String((ctx.args && ctx.args.id) || '');
    const other = (raw.match(/\d{15,}/g) || [])[0]; if (other && other !== ctx.user.id && !isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin được chẩn đoán người khác.');
    const uid = other || ctx.user.id; const row = Cu.getCultivator(uid); if (!row) return ctx.send('❌ Không tìm thấy nhân vật.');
    let ver = '?'; try { ver = require('../../package.json').version; } catch (_) { /* bỏ qua */ }
    const cap = G.STAT_CAP; const st = [['❤️ HP', 'hp'], ['⚔️ ATK', 'atk'], ['🛡️ DEF', 'def_'], ['⚡ SPD', 'spd']];
    const over = st.filter(([, c]) => Number(row[c]) >= cap);
    const logs = D.all('SELECT * FROM bt227_log WHERE user_id = ? ORDER BY id DESC LIMIT 5', String(uid)); const nLog = (D.get('SELECT COUNT(*) AS c FROM bt227_log WHERE user_id = ?', String(uid)) || {}).c || 0;
    const nComp = (D.get('SELECT COUNT(*) AS c FROM bt227_comp WHERE user_id = ?', String(uid)) || {}).c || 0;
    const pend = BP.pending(uid).length; const pl = BP.plan(uid); let lc = 0; try { lc = SS.snapshot(row).lucChien; } catch (_) { /* bỏ qua */ }
    const L = [`🩺 **Chẩn đoán đột phá** — <@${uid}>`, `Phiên bản bot đang chạy: **${ver}** · Trần chỉ số gốc: **${fmtNum(cap)}** · Tự bù: **${AC.budotphaAuto() ? 'BẬT' : 'TẮT'}**`,
      `Chỉ số gốc: ${st.map(([n, c]) => `${n} ${fmtNum(row[c])} (${(Number(row[c]) / cap * 100).toFixed(1)}% trần)`).join(' · ')}`, `🔥 Lực Chiến: ${fmtNum(lc)}`,
      `Nhật ký đột phá (V22.7+): **${nLog}** lần · cần bù: **${pend}** · đã bù: **${nComp}**`];
    if (logs.length) L.push('5 lần gần nhất: ' + logs.map((e) => `${e.from_realm}/${e.from_stage}→${e.to_realm}/${e.to_stage} [HP ${fmtNum(e.hp_gain)} · ATK ${fmtNum(e.atk_gain)} · DEF ${fmtNum(e.def_gain)} · SPD ${fmtNum(e.spd_gain)}]`).join(' | '));
    L.push('**Kết luận:**');
    if (over.length) L.push(`• ⚠️ ${over.map(([n]) => n).join(', ')} đã **chạm/vượt trần ${fmtNum(cap)}** → đột phá KHÔNG cộng được chỉ số đó (chỉ số gốc quá lớn, bị chặn để không tràn số). Cần Admin quyết định hướng xử lý.`);
    if (!AC.budotphaAuto()) L.push('• Công tắc tự bù đang **TẮT** (`?budotpha auto bat`).');
    if (!nLog) L.push('• Chưa có nhật ký đột phá nào (bot < 22.7.0 hoặc chưa đột phá lần nào từ V22.7.0) → `?budotpha` không có gì để bù. Dùng Admin `?capchiso <ID>` để kéo chỉ số về chuẩn cảnh giới.');
    if (pl && pl.any) L.push(`• Còn **${pl.count}** lần đột phá thiếu chỉ số, sẽ bù: ❤️ +${fmtNum(pl.total.hp)} · ⚔️ +${fmtNum(pl.total.atk)} · 🛡️ +${fmtNum(pl.total.def)} · ⚡ +${fmtNum(pl.total.spd)} → gõ \`?budotpha\`.`);
    else if (pend && !over.length) L.push('• Có lần đột phá +0 nhưng công thức hiện tại tính ra không còn phần nào để bù.');
    if (nComp && !(pl && pl.any)) L.push(`• Đã bù ${nComp} lần trước đó; không còn gì để bù thêm.`);
    if (L[L.length - 1] === '**Kết luận:**') L.push('• Không thấy vấn đề: chưa chạm trần, không có lần +0 nào chưa bù. Nếu vẫn thấy chỉ số không đổi, hãy gửi nguyên tin nhắn này cho người hỗ trợ.');
    return ctx.send(L.join('\n').slice(0, 1900));
  },
});
defineCommand({ name: 'canngo', description: 'Cảm ngộ đạo pháp', needsCultivator: true, run: (ctx) => ctx.send({ embeds: [CULT.simple(A.doCanngo(ctx.user.id), 'CẢM NGỘ')] }) });
defineCommand({ name: 'linhmach', description: 'Hấp thụ linh khí từ linh mạch', needsCultivator: true, run: (ctx) => ctx.send({ embeds: [CULT.simple(A.doLinhmach(ctx.user.id), 'LINH MẠCH')] }) });
defineCommand({ name: 'hoihp', description: 'Xem tiến trình hồi Sinh Mệnh theo thời gian', needsCultivator: true, run: (ctx) => ctx.send({ embeds: [CULT.simple(A.doHoiHp(ctx.user.id), 'HỒI PHỤC')] }) });
