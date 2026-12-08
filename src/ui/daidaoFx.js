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
const fileOf = (k, dir = DIR) => path.join(dir, `${k}.gif`);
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
const availableOf = (scenes) => scenes.filter((s) => fs.existsSync(fileOf(s.key, s.dir)));
const available = () => availableOf(SCENES);

// ---- Siêu Thoát Cảnh: 5 clip GIF (assets/sieuthoat/st1…st5.gif, ~7,8 MB tổng; cắt từ bản dài 51 giây của người dùng, mỗi clip ≤ 2,7 MB để lọt giới hạn tệp của Discord)
const ST_DIR = path.join(__dirname, '..', '..', 'assets', 'sieuthoat');
const ST_REALM = 28;
const PC = (require('../data/growth227').GROUPS.find((g) => g.key === 'sieuthoat') || {}).proclaim || { lines: [], tagline: '' };
const quote = (i) => `*“${PC.lines[i] || ''}”*`;
const ST_SCENES = [
  { key: 'st1', dir: ST_DIR, color: 0x5b3fa0, title: '🌌 THIÊN ĐỊA MẤT TIẾNG', ms: 12100, text: (n) => `${quote(0)}\n\n— **${n}**` },
  { key: 'st2', dir: ST_DIR, color: 0x8e6bd8, title: '🔮 KHÔNG CẦU, KHÔNG TRANH, KHÔNG CHỨNG NHẬN', ms: 7100, text: () => quote(1) },
  { key: 'st3', dir: ST_DIR, color: 0xf1c40f, title: '🌀 NGOÀI NHÂN QUẢ, VƯỢT THỜI KHÔNG', ms: 14800, text: () => quote(2) },
  { key: 'st4', dir: ST_DIR, color: 0xd4af37, title: '♾️ KHÔNG CÒN Ở TRONG GIỚI HẠN', ms: 11900, text: () => quote(3) },
  { key: 'st5', dir: ST_DIR, color: 0xffd700, title: '✨ SIÊU THOÁT CẢNH', ms: 5600, text: () => `**“${PC.tagline}”**` },
];
const SETS = {
  daidao: { scenes: SCENES, label: 'Đại Đạo' },
  sieuthoat: { scenes: ST_SCENES, label: 'Siêu Thoát' },
};
/** đột phá VỪA bước vào Đại Đạo Chí Tôn (không phải tiểu cảnh giới bên trong, không phải thất bại)? */
const isDaiDao0 = (d) => !!(d && d.kind === 'success' && d.after && d.after.realm_index === REALM_IDX && d.before && d.before.realm_index < REALM_IDX);

const isDaiDao = isDaiDao0;
/** đột phá VỪA bước vào Siêu Thoát Cảnh (realm 28) lần đầu? */
const isSieuThoat = (d) => !!(d && d.kind === 'success' && d.after && d.after.realm_index === ST_REALM && d.before && d.before.realm_index < ST_REALM);
/** Bộ hiệu ứng áp cho kết quả đột phá này: 'daidao' | 'sieuthoat' | null. */
const which = (d) => (isDaiDao0(d) ? 'daidao' : isSieuThoat(d) ? 'sieuthoat' : null);

function scenePayload(sc, n, i, total, label = 'Đại Đạo') {
  const f = fileOf(sc.key, sc.dir); const has = fs.existsSync(f);
  const e = new EmbedBuilder().setColor(sc.color).setTitle(sc.title).setDescription(sc.text(n)).setFooter({ text: `Đột phá ${label} · cảnh ${i}/${total}` });
  const out = { embeds: [e], attachments: [] };
  if (has) { e.setImage(`attachment://${sc.key}.gif`); out.files = [new AttachmentBuilder(f, { name: `${sc.key}.gif` })]; }
  return out;
}
/**
 * io = { first(payload), edit(payload) }; finalPayload = payload kết quả đột phá ({embeds, files?}). Trả true nếu chiếu đủ.
 * Cảnh cuối luôn là kết quả; mọi lỗi (hết hạn tương tác, rate limit) → vẫn cố giao kết quả.
 */
async function play(io, { name = 'Đạo hữu', finalPayload, wait = sleep, set = 'daidao' } = {}) {
  const cfg = SETS[set] || SETS.daidao; const scenes = availableOf(cfg.scenes); let started = false; let ok = true;
  const fin = { ...finalPayload, attachments: [], ...(finalPayload.files ? {} : { files: [] }) };
  if (scenes.length < Math.ceil(cfg.scenes.length / 2)) { try { await io.first(finalPayload); } catch (_) { /* người dùng vẫn có dữ liệu trong DB */ } return false; }
  try {
    for (let i = 0; i < scenes.length; i += 1) {
      const p = scenePayload(scenes[i], name, i + 1, scenes.length, cfg.label);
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
function playForCtx(ctx, finalPayload, { wait = sleep, set = 'daidao' } = {}) {
  const name = (ctx.user && (ctx.user.displayName || ctx.user.username)) || 'Đạo hữu';
  if (ctx.interaction) { const i = ctx.interaction; return play({ first: (p) => (i.deferred || i.replied ? i.editReply(p) : i.reply(p)), edit: (p) => i.editReply(p) }, { name, finalPayload, wait }); }
  let msg = null;
  return play({ first: async (p) => { msg = await ctx.send(p); }, edit: (p) => (msg && msg.edit ? msg.edit(p) : ctx.send(p)) }, { name, finalPayload, wait, set });
}
/** Nút trong menu nhân vật (kết quả ephemeral dạng followUp). */
function playForFollowUp(i, finalPayload, { wait = sleep, set = 'daidao' } = {}) {
  const name = (i.user && (i.user.displayName || i.user.username)) || 'Đạo hữu'; let mid = null;
  const eph = (p) => ({ ...p, flags: MessageFlags.Ephemeral });
  return play({ first: async (p) => { const m = await i.followUp(eph(p)); mid = m && m.id; }, edit: (p) => (mid ? i.webhook.editMessage(mid, p) : i.followUp(eph(p))) }, { name, finalPayload, wait, set });
}
module.exports = { play, playForCtx, playForFollowUp, isDaiDao, isSieuThoat, which, SCENES, ST_SCENES, SETS, DIR, ST_DIR, REALM_IDX, ST_REALM, available, availableOf };
