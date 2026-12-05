'use strict';
/**
 * HIỆU ỨNG ĐỘT PHÁ ĐẠI ĐẠO CHÍ TÔN CẢNH — chiếu 12 cảnh động (assets/daidao/dd001…dd012.gif) rồi hiện kết quả đột phá.
 * Chạy SAU khi đột phá đã commit (game/dotpha.dotphaR) nên hoàn toàn là phần trình diễn: lỗi gửi ảnh / hết hạn tương tác KHÔNG ảnh hưởng dữ liệu,
 * kết quả chữ luôn được giao. Thiếu file GIF (chưa chép assets/daidao) → bỏ qua cảnh thiếu; thiếu hơn nửa → không chiếu, chỉ hiện kết quả như cũ.
 * Chỉ kích hoạt khi LẦN ĐẦU bước vào Đại Đạo Chí Tôn (realm_index 26), không chiếu cho các tiểu cảnh giới bên trong.
 */
const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder, AttachmentBuilder, MessageFlags } = require('discord.js');

const DIR = path.join(__dirname, '..', '..', 'assets', 'daidao');
const REALM_IDX = 26;   // Đại Đạo Chí Tôn (constants.REALMS)
const fileOf = (k) => path.join(DIR, `${k}.gif`);
const SCENES = [
  { key: 'dd001', color: 0x5b3fa0, title: '🌌 TINH HÀ XOAY CHUYỂN', ms: 3500, text: (n) => `Tinh hà đảo ngược, mây vàng từ chín tầng trời hội tụ. **${n}** cảm nhận Đại Đạo đang gọi tên mình — **Thiên Môn** hiện thế giữa hư không…` },
  { key: 'dd002', color: 0xf1c40f, title: '🏯 THIÊN MÔN KHAI MỞ', ms: 3500, text: () => 'Cánh **Thiên Môn** chậm rãi mở ra, ánh sáng vàng xuyên qua khe cửa, tỏa khắp bốn phương.' },
  { key: 'dd003', color: 0xf5cba7, title: '🪜 CỬU THẬP CỬU BẬC ĐẠO GIAI', ms: 3500, text: () => '**Chín mươi chín bậc** đạo giai hình thành — mười một tầng, mỗi tầng chín bậc, ánh sáng chạy từ dưới lên đỉnh.' },
  { key: 'dd004', color: 0xe6b800, title: '🚶 TỪNG BƯỚC LÊN ĐỈNH ĐẠO', ms: 3500, text: (n) => `**${n}** cất bước leo từng bậc, dấu chân hóa vòng sáng, ánh mắt hướng về đỉnh cuối cùng.` },
  { key: 'dd005', color: 0x8e6bd8, title: '☯️ ĐẠO VĂN VÂY QUANH', ms: 3200, text: () => 'Vòng **phù văn cổ** xoay quanh thân, từng nét Đạo khắc vào Linh Hồn.' },
  { key: 'dd006', color: 0x4a3f8f, title: '⛈️ KIẾP VÂN HỘI TỤ', ms: 3500, text: () => 'Mây kiếp cuồn cuộn, trời xoáy thành vòng, lôi điện hội tụ trên đỉnh đầu — Thiên Đạo khảo nghiệm lần cuối.' },
  { key: 'dd007', color: 0x9b59b6, title: '⚡ BA ĐỢT THIÊN LÔI', ms: 3500, text: () => '**Ba đợt thiên lôi** — nhỏ, vừa, rồi lớn — lần lượt giáng xuống. Đạo thể bất động.' },
  { key: 'dd008', color: 0xf7dc6f, title: '🌟 THẦN QUANG QUÁN ĐỈNH', ms: 3200, text: () => 'Kiếp tan. Cột **thần quang** quán đỉnh, phù văn xoáy ngược lên chín tầng trời.' },
  { key: 'dd009', color: 0xf4d03f, title: '🪷 KIM LIÊN NỞ RỘ', ms: 3500, text: () => '**Kim liên** nở dưới chân, từng gợn sóng ánh sáng lan ra khắp cõi.' },
  { key: 'dd010', color: 0xffd700, title: '🏛️ CHỨNG ĐẠO', ms: 3500, text: (n) => `Chín mươi chín bậc rực sáng, Thiên Môn mở rộng — **${n}** đứng giữa ánh vàng, **chứng đạo**.` },
  { key: 'dd011', color: 0xd4af37, title: '☸️ ĐẠI ĐẠO CHÍ TÔN CẢNH', ms: 4000, text: () => '**Đạo Luân** khổng lồ hiện ra, xích vàng khắc cổ văn tan vỡ. Đại Đạo xác nhận.' },
  { key: 'dd012', color: 0xffc300, title: '👑 BẬC THỨ CHÍN MƯƠI CHÍN', ms: 5000, text: (n) => `**${n}** bước lên bậc cuối cùng. Thiên Môn mở ra — **ĐẠI ĐẠO CHỨNG THÀNH**.` },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const available = () => SCENES.filter((s) => fs.existsSync(fileOf(s.key)));
/** đột phá VỪA bước vào Đại Đạo Chí Tôn (không phải tiểu cảnh giới bên trong, không phải thất bại)? */
const isDaiDao = (d) => !!(d && d.kind === 'success' && d.after && d.after.realm_index === REALM_IDX && d.before && d.before.realm_index < REALM_IDX);

function scenePayload(sc, n, i, total) {
  const f = fileOf(sc.key); const has = fs.existsSync(f);
  const e = new EmbedBuilder().setColor(sc.color).setTitle(sc.title).setDescription(sc.text(n)).setFooter({ text: `Đột phá Đại Đạo · cảnh ${i}/${total}` });
  const out = { embeds: [e], attachments: [] };
  if (has) { e.setImage(`attachment://${sc.key}.gif`); out.files = [new AttachmentBuilder(f, { name: `${sc.key}.gif` })]; }
  return out;
}
/**
 * io = { first(payload), edit(payload) }; finalPayload = payload kết quả đột phá ({embeds, files?}). Trả true nếu chiếu đủ.
 * Cảnh cuối luôn là kết quả; mọi lỗi (hết hạn tương tác, rate limit) → vẫn cố giao kết quả.
 */
async function play(io, { name = 'Đạo hữu', finalPayload, wait = sleep } = {}) {
  const scenes = available(); let started = false; let ok = true;
  const fin = { ...finalPayload, attachments: [], ...(finalPayload.files ? {} : { files: [] }) };
  if (scenes.length < Math.ceil(SCENES.length / 2)) { try { await io.first(finalPayload); } catch (_) { /* người dùng vẫn có dữ liệu trong DB */ } return false; }
  try {
    for (let i = 0; i < scenes.length; i += 1) {
      const p = scenePayload(scenes[i], name, i + 1, scenes.length);
      if (!started) { await io.first(p); started = true; } else await io.edit(p);
      await wait(scenes[i].ms);
    }
  } catch (_) { ok = false; }
  try { if (started) await io.edit(fin); else await io.first(finalPayload); }
  catch (_) {
    try { const plain = { embeds: finalPayload.embeds, attachments: [], files: [] }; if (started) await io.edit(plain); else await io.first(plain); } catch (_2) { /* hết cách */ }
    ok = false;
  }
  return ok;
}
/** ctx của lệnh (slash hoặc tiền tố). */
function playForCtx(ctx, finalPayload, { wait = sleep } = {}) {
  const name = (ctx.user && (ctx.user.displayName || ctx.user.username)) || 'Đạo hữu';
  if (ctx.interaction) { const i = ctx.interaction; return play({ first: (p) => (i.deferred || i.replied ? i.editReply(p) : i.reply(p)), edit: (p) => i.editReply(p) }, { name, finalPayload, wait }); }
  let msg = null;
  return play({ first: async (p) => { msg = await ctx.send(p); }, edit: (p) => (msg && msg.edit ? msg.edit(p) : ctx.send(p)) }, { name, finalPayload, wait });
}
/** Nút trong menu nhân vật (kết quả ephemeral dạng followUp). */
function playForFollowUp(i, finalPayload, { wait = sleep } = {}) {
  const name = (i.user && (i.user.displayName || i.user.username)) || 'Đạo hữu'; let mid = null;
  const eph = (p) => ({ ...p, flags: MessageFlags.Ephemeral });
  return play({ first: async (p) => { const m = await i.followUp(eph(p)); mid = m && m.id; }, edit: (p) => (mid ? i.webhook.editMessage(mid, p) : i.followUp(eph(p))) }, { name, finalPayload, wait });
}
module.exports = { play, playForCtx, playForFollowUp, isDaiDao, SCENES, DIR, REALM_IDX, available };
