'use strict';
/**
 * Mẫu giao diện ĐẠO HỮU NPC 🤖. CHỈ dựng embed/nút từ dữ liệu đã tính (game/daohuuNpc.js) — KHÔNG chứa logic.
 * Nút tĩnh `npc|<hành động>|<uid>|<số NPC>|<đối số>` (xử lý ở ui/npcViews.js, sống sót qua restart: mọi trạng thái nằm trong DB).
 */
const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const { CFG } = require('../../data/npcConfig');

const COL = 0x16a085;
const clip = (s, n = 1024) => { s = String(s == null ? '' : s); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const bar = (cur, max, n = 10) => { const f = Math.round(n * Math.max(0, Math.min(1, max ? cur / max : 0))); return `${'█'.repeat(f)}${'░'.repeat(n - f)}`; };
const fmt = (n) => Number(n).toLocaleString('vi-VN');
const btn = (id, label, style = ButtonStyle.Secondary, disabled = false) => new ButtonBuilder().setCustomId(String(id).slice(0, 100)).setLabel(String(label).slice(0, 80)).setStyle(style).setDisabled(!!disabled);
const row = (...c) => new ActionRowBuilder().addComponents(...c.filter(Boolean));
const cd = (s) => (s > 0 ? ` ⏳${s >= 3600 ? `${Math.floor(s / 3600)}g${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}` : `${Math.ceil(s / 60)}p`}` : '');

/** Danh sách đạo hữu + menu chọn. */
function listView(uid, list) {
  const e = new EmbedBuilder().setColor(COL).setTitle(`${CFG.LABEL} ĐẠO HỮU — Người tu luyện cùng bạn`)
    .setDescription('Các đạo hữu này do bot điều khiển, tu luyện và đột phá như người chơi thật (có **trần cảnh giới**, không tranh top với bạn). Chọn một vị để **tu luyện cùng · luận đạo · thử sức · kết bạn · mua bán**.');
  if (!list.length) { e.addFields({ name: 'Chưa có ai', value: 'Admin chưa mở tính năng hoặc chưa tạo đạo hữu (`?npc bat`).' }); return { embeds: [e], components: [] }; }
  const lines = list.map((x) => `\`${String(x.number).padStart(2, ' ')}\` ${x.friend ? '🤝' : CFG.LABEL} **${x.npc.name}** · ${x.npc.title} — ${require('../../game/daohuuNpc').realmText(x.row)} · ${CFG.BOND_NAMES[x.level]}`);
  const chunks = []; let cur = '';
  for (const l of lines) { if ((cur + l).length > 1000) { chunks.push(cur); cur = ''; } cur += `${l}\n`; }
  if (cur) chunks.push(cur);
  chunks.forEach((c, i) => e.addFields({ name: i ? '​' : `Đạo hữu (${list.length})`, value: c }));
  e.setFooter({ text: '?daohuu <số> xem chi tiết · ?daohuu tucung|luandao|thusuc <số> · ?huongdandaohuu' });
  const menu = new StringSelectMenuBuilder().setCustomId(`npc|sel|${uid}`).setPlaceholder('Chọn đạo hữu để gặp…')
    .addOptions(list.slice(0, 25).map((x) => ({ label: `${x.number}. ${x.npc.name}`.slice(0, 100), description: `${x.npc.title} · ${CFG.BOND_NAMES[x.level]}`.slice(0, 100), value: String(x.number) })));
  return { embeds: [e], components: [new ActionRowBuilder().addComponents(menu)] };
}

/** Chi tiết một đạo hữu + nút tương tác. */
function detailView(uid, d, note = '') {
  const n = d.npc.idx + 1; const id = (act, arg = '') => `npc|${act}|${uid}|${n}|${arg}`;
  const lvMax = d.level >= CFG.BOND_STEPS.length - 1;
  const e = new EmbedBuilder().setColor(COL).setTitle(`${d.friend ? '🤝' : CFG.LABEL} ${d.npc.name} — ${d.npc.title}`)
    .setDescription(`_${d.greet}_`)
    .addFields(
      { name: '🌌 Cảnh giới', value: `**${d.realm}**\n⚔️ Lực chiến ${fmt(d.power)}`, inline: true },
      { name: '💞 Đạo tình', value: `**${d.levelName}**${d.friend ? ' · 🤝 đạo hữu' : ''}\n${bar(d.bond - d.lo, (d.hi === undefined || lvMax ? d.bond - d.lo || 1 : d.hi - d.lo))} ${d.bond}${lvMax ? '' : `/${d.hi}`}\nThưởng ×${d.mult.toFixed(2)}`, inline: true },
      { name: '📅 Hôm nay', value: `Thưởng tu vi ${d.day.reward}/${d.day.rewardCap}\nThử sức ${d.day.thusuc}/${d.day.thusucCap}\nMua bán ${d.day.shop}/${d.day.shopCap} món`, inline: true },
      { name: '⏳ Hồi chiêu', value: `Tu luyện cùng: ${d.cd.tucung > 0 ? `**${Math.ceil(d.cd.tucung / 60)} phút**` : 'sẵn sàng'}\nLuận đạo: ${d.cd.luandao > 0 ? `**${Math.ceil(d.cd.luandao / 60)} phút**` : 'sẵn sàng'}\nThử sức: ${d.cd.thusuc > 0 ? `**${Math.ceil(d.cd.thusuc / 60)} phút**` : 'sẵn sàng'}` },
    );
  if (note) e.addFields({ name: '​', value: clip(note) });
  e.setFooter({ text: `Bạn bè ${d.friends}/${CFG.FRIEND_MAX} · đạo hữu NPC là nhân vật do bot điều khiển` });
  const rows = [
    row(btn(id('tc'), `🧘 Tu luyện cùng${cd(d.cd.tucung)}`, ButtonStyle.Success), btn(id('ld'), `🗣️ Luận đạo${cd(d.cd.luandao)}`, ButtonStyle.Primary), btn(id('ts'), `⚔️ Thử sức${cd(d.cd.thusuc)}`, ButtonStyle.Danger)),
    row(btn(id('chat'), '💬 Trò chuyện'), btn(id('sh'), '🛒 Mua bán'), d.friend ? btn(id('hb'), '💔 Huỷ bạn') : btn(id('kb'), '🤝 Kết bạn', ButtonStyle.Success), btn(id('ls'), '📜 Danh sách')),
  ];
  return { embeds: [e], components: rows };
}

/** Cửa hàng nhỏ của đạo hữu. */
function shopView(uid, sv, note = '') {
  const n = sv.npc.idx + 1; const id = (act, arg = '') => `npc|${act}|${uid}|${n}|${arg}`;
  const e = new EmbedBuilder().setColor(0xf39c12).setTitle(`🛒 ${sv.npc.name} — Hàng sở trường`).setDescription(`_${sv.talk}_\nHạn mức hôm nay: **${sv.used}/${sv.cap}** món (mua + bán).`);
  e.addFields({ name: 'Mặt hàng (đổi mỗi tuần)', value: clip(sv.items.map((x, i) => `**${i + 1}.** ${x.emoji ? `${x.emoji} ` : ''}${x.name} — mua **${fmt(x.buy)}** · bán **${fmt(x.sell)}** Linh Thạch · bạn có ${x.have}`).join('\n')) });
  if (note) e.addFields({ name: '​', value: clip(note) });
  e.setFooter({ text: `Cấp đạo tình càng cao, giá thu mua càng tốt · ?daohuu mua ${n} <món> <số>` });
  const short = (s) => String(s).slice(0, 14);
  const rows = [row(...sv.items.map((x, i) => btn(id('by', i), `Mua ${short(x.name)}`, ButtonStyle.Success))), row(...sv.items.map((x, i) => btn(id('sl', i), `Bán ${short(x.name)}`, ButtonStyle.Secondary, x.have < 1))), row(btn(id('v'), '⬅️ Quay lại'))];
  return { embeds: [e], components: rows };
}
const resultView = (text) => ({ content: clip(text, 1900), embeds: [], components: [] });

module.exports = { listView, detailView, shopView, resultView };
