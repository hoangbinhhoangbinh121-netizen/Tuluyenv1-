'use strict';
/**
 * Giao diện Rương Tự Chọn Chứng Đạo v22.6 — chọn 1 gói → xác nhận → trao (logic ở game/chest226.js).
 * Nút/menu TĨNH `rc226|<uid>|<act>|<arg>` (sống sót qua restart; trạng thái lựa chọn nằm trong customId, rương chỉ bị trừ ở bước xác nhận cuối).
 */
const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, MessageFlags } = require('discord.js');
const CH = require('../game/chest226');
const { registerStatic, safeReply } = require('./kit');
const EPH = MessageFlags.Ephemeral;

const cid = (uid, act, arg = '') => `rc226|${uid}|${act}${arg ? `|${arg}` : ''}`;
const btn = (id, label, style) => new ButtonBuilder().setCustomId(id.slice(0, 100)).setLabel(label).setStyle(style);
const packLine = (p) => `${p.emoji} **${p.name}** — ${CH.packText(p)}\n_${p.desc}_`;

/** Màn chọn gói. */
function mainView(uid, note = '') {
  const n = CH.have(uid);
  const e = new EmbedBuilder().setColor(0xf1c40f).setTitle('📦 RƯƠNG TỰ CHỌN CHỨNG ĐẠO');
  if (n < 1) return { embeds: [e.setDescription(`${note ? `${note}\n\n` : ''}Bạn **không có** Rương Tự Chọn Chứng Đạo.\nNhận rương qua **GIFCODE** (vd: nhập \`DEDAO2026\` bằng \`/nhapgifcode\`).`)], components: [], content: '' };
  e.setDescription(`${note ? `${note}\n\n` : ''}Bạn có **${n}** rương. Mỗi lần mở chỉ được chọn **ĐÚNG 1 gói**:\n\n${CH.PACKS.map(packLine).join('\n\n')}`.slice(0, 4000)).setFooter({ text: 'Chọn gói ở menu bên dưới → xác nhận. Rương chỉ bị trừ khi bạn xác nhận.' });
  const sel = new StringSelectMenuBuilder().setCustomId(cid(uid, 'sel')).setPlaceholder('Chọn 1 gói nguyên liệu…')
    .addOptions(CH.PACKS.map((p) => ({ label: p.name, value: p.key, description: p.desc.slice(0, 100), emoji: { name: p.emoji } })));
  return { embeds: [e], components: [new ActionRowBuilder().addComponents(sel)], content: '' };
}
/** Màn xác nhận. */
function confirmView(uid, key) {
  const p = CH.packOf(key); if (!p) return mainView(uid, '❌ Gói không hợp lệ.');
  const e = new EmbedBuilder().setColor(0xe67e22).setTitle('✅ XÁC NHẬN CHỌN GÓI')
    .setDescription(`Bạn chọn: ${packLine(p)}\n\nXác nhận sẽ **tiêu 1 Rương Tự Chọn Chứng Đạo** và nhận gói trên. Không thể đổi gói sau khi xác nhận.`);
  return { embeds: [e], components: [new ActionRowBuilder().addComponents(btn(cid(uid, 'ok', key), 'Xác nhận nhận thưởng', ButtonStyle.Success), btn(cid(uid, 'back'), 'Chọn lại', ButtonStyle.Secondary), btn(cid(uid, 'no'), 'Hủy', ButtonStyle.Danger))], content: '' };
}
function doneView(res) {
  const e = new EmbedBuilder().setColor(0x2ecc71).setTitle('🎉 ĐÃ NHẬN GÓI NGUYÊN LIỆU').setDescription(`${res.pack.emoji} **${res.pack.name}** — ${CH.packText(res.pack)}\n\nVật phẩm đã vào **Kho Đồ**.`);
  return { embeds: [e], components: [], content: '' };
}

const done = new Map();   // messageId → ts: chống bấm xác nhận đúp trên CÙNG một thông báo (mỗi lần xác nhận chỉ trừ 1 rương)
const lock = new Set();
registerStatic('rc226', async (i, parts) => {
  const [uid, act, arg] = parts;
  if (String(i.user.id) !== String(uid)) return safeReply(i, { content: '❌ Đây không phải rương của bạn.', flags: EPH });
  const upd = (v) => i.update(v);
  switch (act) {
    case 'sel': return upd(confirmView(uid, (i.values && i.values[0]) || ''));
    case 'back': return upd(mainView(uid));
    case 'no': return upd({ embeds: [new EmbedBuilder().setColor(0x95a5a6).setDescription('Đã hủy — rương vẫn còn nguyên.')], components: [], content: '' });
    case 'ok': {
      const mid = i.message && i.message.id; const lk = `${uid}`;
      if ((mid && done.has(mid)) || lock.has(lk)) return safeReply(i, { content: '⏳ Yêu cầu này đã được xử lý.', flags: EPH });
      lock.add(lk);
      try {
        const res = CH.open(uid, arg);
        if (!res.ok) return upd(mainView(uid, `❌ ${res.error}`));
        if (mid) { done.set(mid, Date.now()); if (done.size > 500) for (const [k, t] of done) if (Date.now() - t > 3600e3) done.delete(k); }
        return upd(doneView(res));
      } finally { lock.delete(lk); }
    }
    default: return safeReply(i, { content: '⌛ Nút này không còn hiệu lực.', flags: EPH });
  }
});

/** Mở giao diện: i = interaction (trả lời ẩn) hoặc send() (lệnh tiền tố). */
const open = (i, uid) => i.reply({ ...mainView(uid), flags: EPH });
module.exports = { mainView, confirmView, doneView, open };
