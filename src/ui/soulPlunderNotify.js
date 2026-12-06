'use strict';
/**
 * Vòng nền ĐOẠT XÁ NGƯỜI CHƠI (30 giây/lần): ① gửi tin nhắn riêng báo trước cho người bị nhắm (có nút Từ chối) ② thực thi các lần đã hết hạn báo trước
 * ③ báo kết quả cho hai bên. Gửi tin nhắn thất bại (đóng DM) KHÔNG làm hỏng việc: người bị nhắm vẫn từ chối được bằng `?doatxa tuchoi`/`?doatxa dong`.
 * Logic gameplay nằm ở game/soulPlunder.js; file này chỉ dựng tin nhắn + gửi.
 */
const PL = require('../game/soulPlunder');
const TPL = require('./templates/soul');
const { EmbedBuilder } = require('discord.js');

async function dm(client, userId, payload) { try { const u = await client.users.fetch(String(userId)); await u.send(payload); return true; } catch (_) { return false; } }
const embed = (title, desc, color) => ({ embeds: [new EmbedBuilder().setColor(color).setTitle(title).setDescription(String(desc).slice(0, 3900))] });

async function tick(client) {
  const rep = { notified: 0, executed: 0, results: 0 };
  for (const n of PL.dueNotices()) { await dm(client, n.victim_id, TPL.plunderNoticeView(n.victim_id, n)); PL.markNotified(n.plunder_id); rep.notified++; }
  const done = PL.runDue(); rep.executed = done.length;
  for (const r of PL.pendingResults()) {
    const a = r.attacker_id; const v = r.victim_id;
    if (r.status === 'done') {
      await dm(client, a, embed('🗡️ ĐOẠT XÁ THÀNH CÔNG', `Mục tiêu <@${v}> không từ chối kịp.\n${PL.describe(r.summary, 'attacker')}`, 0x27ae60));
      await dm(client, v, embed('💀 BẠN ĐÃ BỊ ĐOẠT XÁ', `<@${a}> đã đoạt xá bạn (bạn không từ chối kịp).\n${PL.describe(r.summary, 'victim')}\n🛡️ Bạn được bảo hộ ${Math.round(PL.P().immuneSec / 3600)} giờ. Có thể đóng Đoạt Xá bằng \`?doatxa dong\`.`, 0xc0392b));
    } else if (r.status === 'cancelled') {
      await dm(client, a, embed('⛔ ĐOẠT XÁ BỊ HUỶ', `${(r.summary && r.summary.cancelled) || 'điều kiện không còn hợp lệ'} — không ai mất gì.`, 0xe67e22));
    }
    PL.markResultNotified(r.plunder_id); rep.results++;
  }
  return rep;
}
module.exports = { tick };
