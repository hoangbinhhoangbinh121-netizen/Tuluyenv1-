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
    const pl = BT.payload(d);   // kèm ảnh banner theo nhóm khi đại cảnh giới
    const DFX = require('../ui/daidaoFx');
    const fxSet = DFX.which(d);
    if (fxSet) { try { await DFX.playForCtx(ctx, pl, { set: fxSet }); } catch (_) { await ctx.send(pl); } }   // lần đầu bước vào Đại Đạo Chí Tôn (12 cảnh) hoặc Siêu Thoát (5 clip): chiếu GIF rồi hiện kết quả
    else await ctx.send(pl);
    if (d.kind === 'success' && d.major && ctx.guild) require('../ui/worldAnnounce').announceBreakthrough((ctx.interaction || ctx.message).client, ctx.guild.id, ctx.user, d).catch(() => {});
  },
});
// xem thử hiệu ứng Đại Đạo Chí Tôn Cảnh (không đổi dữ liệu nào) — chỉ gõ bằng tiền tố vì Discord giới hạn 100 lệnh slash.
defineCommand({
  name: 'xemdaidao', description: 'Xem thử hiệu ứng đột phá Đại Đạo Chí Tôn Cảnh (không thay đổi gì)', needsCultivator: false, prefixOnly: true,
  async run(ctx) {
    const DFX = require('../ui/daidaoFx'); const { createEmbed } = require('../ui/components/baseEmbed');
    const pl = { embeds: [createEmbed({ cat: 'dotpha', status: 'Xem thử', title: 'Hiệu Ứng Đại Đạo Chí Tôn Cảnh', description: 'Đây chỉ là bản xem thử — **không thay đổi cảnh giới hay dữ liệu nào**. Khi đột phá thật lần đầu lên Đại Đạo Chí Tôn, hiệu ứng này sẽ chiếu rồi hiện kết quả.' })] };
    if (!DFX.available().length) return ctx.send('🖼️ Chưa có file hiệu ứng (`assets/daidao/dd001.gif` … `dd012.gif`) trên máy chủ.');
    return DFX.playForCtx(ctx, pl);
  },
});
// xem thử hiệu ứng Siêu Thoát Cảnh (không đổi dữ liệu nào) — chỉ gõ bằng tiền tố vì Discord giới hạn 100 lệnh slash.
defineCommand({
  name: 'xemsieuthoat', description: 'Xem thử hiệu ứng đột phá Siêu Thoát Cảnh (không thay đổi gì)', needsCultivator: false, prefixOnly: true,
  async run(ctx) {
    const DFX = require('../ui/daidaoFx'); const { createEmbed } = require('../ui/components/baseEmbed');
    const pl = { embeds: [createEmbed({ cat: 'dotpha', status: 'Xem thử', title: 'Hiệu Ứng Siêu Thoát Cảnh', description: 'Đây chỉ là bản xem thử — **không thay đổi cảnh giới hay dữ liệu nào**. Khi đột phá thật, hiệu ứng tự chiếu một lần.', color: 0xffd700 })] };
    if (DFX.availableOf(DFX.ST_SCENES).length < 3) return ctx.send('🖼️ Chưa có file hiệu ứng (`assets/sieuthoat/st1.gif` … `st5.gif`) trên máy chủ.');
    return DFX.playForCtx(ctx, pl, { set: 'sieuthoat' });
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
// Xem đã bù cho ai, mỗi người được bao nhiêu (đọc bt227_comp). Người chơi xem của mình; Admin xem theo ID hoặc bảng toàn server.
defineCommand({
  name: 'xembu', description: 'Xem lịch sử bù chỉ số đột phá: ?xembu · Admin: ?xembu <ID> | all [trang]', needsCultivator: true, prefixOnly: true,
  options: [{ name: 'id', type: 'string', required: false, description: 'Admin: ID Discord hoặc "all" (kèm số trang)' }],
  async run(ctx) {
    const D = require('../db'); const { fmtNum } = require('../util'); const R = require('../game/realm'); const { isAdminApprover } = require('./framework');
    const raw = ctx.message ? ctx.message.content.split(/\s+/).slice(1).join(' ') : String((ctx.args && ctx.args.id) || '');
    const all = /(^|\s)(all|tatca)(\s|$)/i.test(raw); const other = (raw.match(/\d{15,}/g) || [])[0];
    const sg = (n) => `+${fmtNum(Math.round(Number(n) || 0))}`; const day = (t) => { const d = new Date(Number(t) * (Number(t) < 1e11 ? 1000 : 1) + 7 * 3600 * 1000); return d.toISOString().slice(0, 16).replace('T', ' '); };
    if ((all || (other && other !== ctx.user.id)) && !isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin được xem bù của người khác. Người chơi gõ `?xembu` để xem của mình.');
    if (all) {
      const per = 10; const pg = Math.max(1, Number((raw.replace(/\d{15,}/g, '').match(/(?:^|\s)(\d{1,4})(?:\s|$)/) || [])[1]) || 1);
      const tot = D.get('SELECT COUNT(DISTINCT user_id) AS u, COUNT(*) AS e, SUM(hp) AS hp, SUM(atk) AS atk, SUM(def) AS def, SUM(spd) AS spd FROM bt227_comp') || {};
      const rbT = D.get('SELECT COUNT(DISTINCT user_id) AS u, COUNT(*) AS e, SUM(hp) AS hp, SUM(atk) AS atk, SUM(def) AS def, SUM(spd) AS spd FROM bt227_rebuild') || {};
      if (!tot.e && !rbT.e) return ctx.send('📭 Chưa bù chỉ số đột phá cho ai (cả bảng bù theo nhật ký lẫn bảng dựng lại theo cảnh giới đều trống).');
      if (!tot.e) return ctx.send([`🏗️ **Dựng lại theo cảnh giới** — **${fmtNum(rbT.u)}** người · **${fmtNum(rbT.e)}** lần`, `Tổng đã cộng: ❤️ ${sg(rbT.hp)} · ⚔️ ${sg(rbT.atk)} · 🛡️ ${sg(rbT.def)} · ⚡ ${sg(rbT.spd)}`, '', ...D.all('SELECT user_id, COUNT(*) AS n, SUM(hp) AS hp, SUM(atk) AS atk, SUM(def) AS def, SUM(spd) AS spd, MAX(ts) AS last FROM bt227_rebuild GROUP BY user_id ORDER BY (SUM(hp) + SUM(atk) + SUM(def) + SUM(spd)) DESC LIMIT 10').map((r, i) => `**${i + 1}.** <@${r.user_id}> — ${r.n} lần · ❤️ ${sg(r.hp)} · ⚔️ ${sg(r.atk)} · 🛡️ ${sg(r.def)} · ⚡ ${sg(r.spd)} · _${day(r.last)}_`)].join('\n').slice(0, 1950));
      const pages = Math.max(1, Math.ceil(tot.u / per)); const p = Math.min(pg, pages);
      const rows = D.all('SELECT user_id, COUNT(*) AS n, SUM(hp) AS hp, SUM(atk) AS atk, SUM(def) AS def, SUM(spd) AS spd, MAX(ts) AS last FROM bt227_comp GROUP BY user_id ORDER BY (SUM(hp) + SUM(atk) + SUM(def) + SUM(spd)) DESC LIMIT ? OFFSET ?', per, (p - 1) * per);
      const L = [`🧾 **Đã bù chỉ số đột phá** — **${fmtNum(tot.u)}** người · **${fmtNum(tot.e)}** lần đột phá`, `Tổng đã bù: ❤️ ${sg(tot.hp)} · ⚔️ ${sg(tot.atk)} · 🛡️ ${sg(tot.def)} · ⚡ ${sg(tot.spd)}`, `Xếp theo tổng chỉ số được bù (trang ${p}/${pages})`, ''];
      rows.forEach((r, i) => L.push(`**${(p - 1) * per + i + 1}.** <@${r.user_id}> — ${r.n} lần · ❤️ ${sg(r.hp)} · ⚔️ ${sg(r.atk)} · 🛡️ ${sg(r.def)} · ⚡ ${sg(r.spd)} · _${day(r.last)}_`));
      if (p < pages) L.push('', `Trang tiếp: \`?xembu all ${p + 1}\``);
      if (rbT.e) L.push('', `🏗️ **Dựng lại theo cảnh giới:** ${fmtNum(rbT.u)} người · ${fmtNum(rbT.e)} lần — ❤️ ${sg(rbT.hp)} · ⚔️ ${sg(rbT.atk)} · 🛡️ ${sg(rbT.def)} · ⚡ ${sg(rbT.spd)} (xem từng người: \`?xembu <ID>\`)`);
      return ctx.send(L.join('\n').slice(0, 1950));
    }
    const uid = other || ctx.user.id;
    const sum = D.get('SELECT COUNT(*) AS n, SUM(hp) AS hp, SUM(atk) AS atk, SUM(def) AS def, SUM(spd) AS spd FROM bt227_comp WHERE user_id = ?', String(uid)) || {};
    const rb = D.get('SELECT COUNT(*) AS n, SUM(hp) AS hp, SUM(atk) AS atk, SUM(def) AS def, SUM(spd) AS spd, SUM(flat) AS flat FROM bt227_rebuild WHERE user_id = ?', String(uid)) || {};
    if (!sum.n && !rb.n) return ctx.send(`📭 <@${uid}> chưa được bù chỉ số lần nào. (Gõ \`?budotpha xem\` hoặc \`?dungla xem\` để xem có gì cần bù không.)`);
    const nm = (r, s2) => { try { return R.realmDisplay(r, s2, true); } catch (_) { return `${r}/${s2}`; } };
    const L = [`🧾 **Lịch sử bù chỉ số** — <@${uid}>`];
    if (sum.n) {
      const ev = D.all('SELECT c.*, l.from_realm AS fr, l.from_stage AS fs, l.to_realm AS tr, l.to_stage AS ts2 FROM bt227_comp c LEFT JOIN bt227_log l ON l.id = c.log_id WHERE c.user_id = ? ORDER BY c.ts DESC, c.log_id DESC LIMIT 8', String(uid));
      L.push(`**Bù theo nhật ký đột phá:** ${sum.n} lần, tổng ❤️ ${sg(sum.hp)} · ⚔️ ${sg(sum.atk)} · 🛡️ ${sg(sum.def)} · ⚡ ${sg(sum.spd)}`, `${Math.min(8, sum.n)} lần gần nhất:`);
      for (const e of ev) L.push(`• _${day(e.ts)}_ ${e.fr != null ? `${nm(e.fr, e.fs)} → ${nm(e.tr, e.ts2)}` : `lần #${e.log_id}`}: ❤️ ${sg(e.hp)} · ⚔️ ${sg(e.atk)} · 🛡️ ${sg(e.def)} · ⚡ ${sg(e.spd)}`);
    }
    if (rb.n) {
      const ev = D.all('SELECT * FROM bt227_rebuild WHERE user_id = ? ORDER BY id DESC LIMIT 5', String(uid));
      L.push(`${sum.n ? '\n' : ''}🏗️ **Dựng lại theo cảnh giới đã đi qua:** ${rb.n} lần, tổng ❤️ ${sg(rb.hp)} · ⚔️ ${sg(rb.atk)} · 🛡️ ${sg(rb.def)} · ⚡ ${sg(rb.spd)}${rb.flat ? ` · 🔥 Độ Kiếp ${sg(rb.flat)}` : ''}`);
      for (const e of ev) L.push(`• _${day(e.ts)}_ @${nm(e.realm, e.stage)}: ❤️ ${sg(e.hp)} · ⚔️ ${sg(e.atk)} · 🛡️ ${sg(e.def)} · ⚡ ${sg(e.spd)}`);
    }
    return ctx.send(L.join('\n').slice(0, 1950));
  },
});
defineCommand({
  name: 'dungla', description: 'Dựng lại chỉ số theo cảnh giới đã đi qua: ?dungla [xem] · Admin: ?dungla <ID…> | all [xem] | auto bat|tat', needsCultivator: true, prefixOnly: true,
  options: [{ name: 'id', type: 'string', required: false, description: 'Admin: ID Discord hoặc "all"; thêm "xem" để chỉ xem trước' }],
  async run(ctx) {
    const BT = require('../game/breakthrough227'); const AC = require('../game/autocap227'); const R = require('../game/realm'); const { fmtNum } = require('../util'); const { isAdminApprover } = require('./framework');
    const raw = ctx.message ? ctx.message.content.split(/\s+/).slice(1).join(' ') : String((ctx.args && ctx.args.id) || '');
    const dry = /(^|\s)(xem|preview|thu)(\s|$)/i.test(raw); const all = /(^|\s)(all|tatca)(\s|$)/i.test(raw); const ids = [...new Set(raw.match(/\d{15,}/g) || [])].slice(0, 10);
    if (/(^|\s)auto(\s|$)/i.test(raw)) {
      if (!isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin được đổi chế độ tự dựng lại.');
      const on = /(^|\s)(bat|on|bật)(\s|$)/i.test(raw); const off = /(^|\s)(tat|off|tắt)(\s|$)/i.test(raw); const S = require('../game/settings');
      if (off) S.set('autodungla', 'off'); else if (on) S.set('autodungla', 'on');
      return ctx.send(`🏗️ Tự động dựng lại chỉ số theo cảnh giới (khởi động · ngay sau đột phá +0): **${AC.dunglaAuto() ? 'BẬT' : 'TẮT'}**${AC.enabled() ? '' : ' _(đang tắt do `?capchiso auto tat` / AUTO_CAPCHISO=off)_'}. Đổi: \`?dungla auto bat|tat\`.`);
    }
    const sg = (n) => `+${fmtNum(n)}`;
    const one = (id) => {
      const r = BT.catchUp(id, ctx.user.id, dry); if (!r.ok) return `❌ ${id}: ${r.msg}`;
      let realm; try { realm = R.realmDisplay(r.row.realm_index, r.row.stage_index, true); } catch (_) { realm = `${r.row.realm_index}/${r.row.stage_index}`; }
      if (!r.plan.any) return `✅ <@${id}> (${realm}): chỉ số gốc đã đủ chuẩn cảnh giới — không cần dựng lại.`;
      const n = r.plan.need; const b = r.before; const a = r.after;
      return `${dry ? '🔎 (xem trước)' : '✅'} <@${id}> · **${realm}** — ${dry ? 'sẽ cộng' : 'đã cộng'} chỉ số gốc: ❤️ ${sg(n.hp)} · ⚔️ ${sg(n.atk)} · 🛡️ ${sg(n.def)} · ⚡ ${sg(n.spd)}${r.plan.flatNeed ? ` · 🔥 thưởng Độ Kiếp ${sg(r.plan.flatNeed)}` : ''}${dry ? '' : `\n   ↳ Lực Chiến ${fmtNum(b.lucChien)} → **${fmtNum(a.lucChien)}**`}`;
    };
    if (all || ids.length) {
      if (!isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin được dựng lại cho người khác. Người chơi gõ `?dungla` để dựng cho chính mình.');
      if (all) { const r = AC.sweep({ dry, adminId: ctx.user.id }); if (r.aborted) return ctx.send(r.error); return ctx.send(`🏗️ **Dựng lại chỉ số theo cảnh giới — toàn server**${dry ? ' _(chỉ xem trước)_' : ''}\n${dry ? '🔎 cần dựng lại' : '✅ đã dựng lại'}: **${dry ? r.need : r.fixed}** / ${r.total} người${r.backup ? `\n💾 Sao lưu: \`${r.backup}\`` : ''}\n_Chỉ NÂNG người đang thấp hơn chuẩn; chạy lại không cộng trùng. Xem chi tiết: \`?xembu all\`._`); }
      return ctx.send(ids.map(one).join('\n').slice(0, 1950));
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
    const logs = D.all('SELECT l.*, c.hp AS c_hp, c.atk AS c_atk, c.def AS c_def, c.spd AS c_spd, c.log_id AS c_id FROM bt227_log l LEFT JOIN bt227_comp c ON c.log_id = l.id WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 5', String(uid)); const nLog = (D.get('SELECT COUNT(*) AS c FROM bt227_log WHERE user_id = ?', String(uid)) || {}).c || 0;
    const nComp = (D.get('SELECT COUNT(*) AS c FROM bt227_comp WHERE user_id = ?', String(uid)) || {}).c || 0;
    const pend = BP.pending(uid).length; const pl = BP.plan(uid); let lc = 0; try { lc = SS.snapshot(row).lucChien; } catch (_) { /* bỏ qua */ }
    const L = [`🩺 **Chẩn đoán đột phá** — <@${uid}>`, `Phiên bản bot đang chạy: **${ver}** · Trần chỉ số gốc: **${fmtNum(cap)}** · Tự bù: **${AC.budotphaAuto() ? 'BẬT' : 'TẮT'}**`,
      `Chỉ số gốc: ${st.map(([n, c]) => `${n} ${fmtNum(row[c])} (${(Number(row[c]) / cap * 100).toFixed(1)}% trần)`).join(' · ')}`, `🔥 Lực Chiến: ${fmtNum(lc)}`,
      `Nhật ký đột phá (V22.7+): **${nLog}** lần · cần bù: **${pend}** · đã bù: **${nComp}**`];
    if (logs.length) L.push('5 lần đột phá gần nhất (mới → cũ):\n' + logs.map((e) => `${e.from_realm}/${e.from_stage}→${e.to_realm}/${e.to_stage} [HP ${fmtNum(e.hp_gain)} · ATK ${fmtNum(e.atk_gain)} · DEF ${fmtNum(e.def_gain)} · SPD ${fmtNum(e.spd_gain)}]${e.c_id != null ? ` ✔ đã bù (HP +${fmtNum(e.c_hp)} · ATK +${fmtNum(e.c_atk)} · DEF +${fmtNum(e.c_def)} · SPD +${fmtNum(e.c_spd)})` : (e.hp_gain === 0 || e.atk_gain === 0 || e.def_gain === 0 || e.spd_gain === 0 ? ' ⚠️ +0 chưa bù' : '')}`).join('\n'));
    try { const BTm = require('../game/breakthrough227'); const cp = BTm.catchUpPlan(row); const nRb = (D.get('SELECT COUNT(*) AS c FROM bt227_rebuild WHERE user_id = ?', String(uid)) || {}).c || 0;
      L.push(`Dựng lại theo cảnh giới: **${AC.dunglaAuto() ? 'BẬT' : 'TẮT'}** · đã dựng **${nRb}** lần · ${cp ? (cp.any ? `⚠️ chỉ số gốc đang THẤP hơn chuẩn (thiếu ❤️ ${fmtNum(cp.need.hp)} · ⚔️ ${fmtNum(cp.need.atk)} · 🛡️ ${fmtNum(cp.need.def)} · ⚡ ${fmtNum(cp.need.spd)}) → gõ \`?dungla\`` : '✔ chỉ số gốc đã đủ chuẩn cảnh giới') : 'cảnh giới ngoài bảng chuẩn'}`); } catch (_) { /* bỏ qua */ }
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
