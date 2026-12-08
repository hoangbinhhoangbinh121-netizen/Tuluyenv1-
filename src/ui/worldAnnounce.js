'use strict';
/** Thông báo toàn thế giới cho đột phá đại cảnh giới — chỉ từ cảnh giới WORLD_ANNOUNCE_MIN_REALM (mặc định Hóa Thần) trở lên. */
// Nạp discord.js NGAY khi khởi động (nếu host dọn mất node_modules giữa chừng thì lần nạp "lười" lúc chạy sẽ lỗi `Cannot find module`).
const DJS = (() => { try { return require('discord.js'); } catch (_) { return null; } })();
const R = require('../game/realm');
const { getSectName } = require('../game/sectBase');
const W = require('./templates/worldEvent');
const { announceWorld, get } = require('./worldChannel');

const MIN_REALM = Number(process.env.WORLD_ANNOUNCE_MIN_REALM || 5);
async function announceBreakthrough(client, guildId, user, d) {
  if (!guildId || !get(guildId) || d.after.realm_index < MIN_REALM) return false;   // chỉ khi đã đặt kênh thế giới
  const player = `<@${user.id}>${(() => { try { const h = require('../game/fx19').hieuOf(user.id); return h ? ` 「${h}」` : ''; } catch (_) { return ''; } })()}`;
  const oldRealm = R.realmDisplay(d.before.realm_index, d.before.stage_index, true); const newRealm = R.realmDisplay(d.after.realm_index, d.after.stage_index, true);
  const sect = d.after.sect_id ? getSectName(d.after.sect_id) : 'Tán tu';
  const pl = d.plan;
  if (pl && pl.milestone) return announceMilestone(client, guildId, { player, oldRealm, newRealm, sect, pl, rep: d.report });   // cột mốc có thông báo nổi bật riêng
  const emb = W.breakthrough({ player, oldRealm, newRealm, sect, location: 'Thiên Địa' });
  return announceWorld(client, guildId, emb);
}

/** Tiên Vương · Tiên Tôn · Tiên Đế · Tiên Tổ · Đạo Tổ · Siêu Thoát — thông báo toàn server nổi bật (màu/ảnh theo nhóm, nêu chỉ số thật). */
async function announceMilestone(client, guildId, { player, oldRealm, newRealm, sect, pl, rep }) {
  const { createEmbed } = require('./components/baseEmbed');
  const { AttachmentBuilder } = (DJS || require('discord.js'));
  const BTT = require('./templates/breakthrough');
  const fmt = (n) => require('../util').fmtNum(n);
  const g = pl.groupNew;
  const lines = [
    `${g.emoji} ${g.omen}`, '',
    `👤 Đạo hữu: **${player}**`, `🌌 Cảnh giới: ${oldRealm} → **${newRealm}**`, `🏯 Tông môn: ${sect}`,
    ...(rep ? ['', `🔥 Lực Chiến **+${fmt(rep.gain.lc)}** · ❤️ HP **+${fmt(rep.gain.hp)}** · ⚔️ ATK **+${fmt(rep.gain.atk)}**`] : []),
    '', `Thiên địa chấn động — **${pl.milestone}** đã xuất thế, vạn tu cùng chứng kiến!`,
    ...(g.proclaim ? ['', require('../game/breakthrough227').proclaimText(g)] : []),
  ];
  const emb = createEmbed({ cat: 'thiendao', rawTitle: `✦✦ CỘT MỐC ${pl.milestone.toUpperCase()} — THIÊN ĐẠO GIÁM CHỨNG ✦✦`, color: g.color, description: lines.join('\n') });
  const bn = BTT.bannerFor({ plan: pl });
  if (bn && typeof emb.setImage === 'function') emb.setImage(`attachment://${bn.name}`);
  return announceWorld(client, guildId, emb, bn ? { files: [new AttachmentBuilder(bn.file, { name: bn.name })] } : {});
}
module.exports = { announceBreakthrough, announceMilestone };
