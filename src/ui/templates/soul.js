'use strict';
/**
 * Mẫu giao diện ĐOẠT XÁ · TRÙNG SINH · LỤC ĐẠO LUÂN HỒI. CHỈ dựng embed/nút từ dữ liệu đã tính (game/soulLifecycle.js) — KHÔNG chứa logic gameplay.
 * Nút tĩnh `soul|<hành động>|<uid>|<đối số>` (xử lý ở ui/soulViews.js, sống sót qua restart vì mọi trạng thái nằm trong DB).
 * Biểu tượng: Unicode (fallback) — không dùng emoji riêng cho từng NPC/thể chất.
 */
const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const CFG = require('../../data/soulConfig2284');
const K = require('../../game/constants');
const Inh = require('../../game/soulInheritance');
const Body = require('../../game/soulBody');

const COL = { soul: 0x7b5ea7, body: 0x2e86c1, warn: 0xe67e22, bad: 0xc0392b, good: 0x27ae60, rebirth: 0x8e44ad };
const rname = (i) => { try { return K.REALMS[i].name; } catch (_) { return `bậc ${i}`; } };
const bar = (cur, max, n = 10) => { const f = Math.round(n * Math.max(0, Math.min(1, max ? cur / max : 0))); return `${'█'.repeat(f)}${'░'.repeat(n - f)}`; };
const fmtDur = (s) => { s = Math.max(0, Math.ceil(s)); if (s >= 86400) return `${Math.floor(s / 86400)} ngày ${Math.floor((s % 86400) / 3600)}g`; if (s >= 3600) return `${Math.floor(s / 3600)}g${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}p`; if (s >= 60) return `${Math.ceil(s / 60)} phút`; return `${s} giây`; };
const btn = (id, label, emoji, style = ButtonStyle.Secondary, disabled = false) => { const b = new ButtonBuilder().setCustomId(String(id).slice(0, 100)).setLabel(String(label).slice(0, 80)).setStyle(style).setDisabled(!!disabled); if (emoji) b.setEmoji(emoji); return b; };
const row = (...c) => new ActionRowBuilder().addComponents(...c.filter(Boolean));
const P = ButtonStyle.Primary; const S = ButtonStyle.Success; const DG = ButtonStyle.Danger; const G = ButtonStyle.Secondary;
const clip = (s, n = 1024) => { s = String(s == null ? '' : s); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const EVT = { soul_created: 'Khai mở hồ sơ Linh Hồn', possession_start: 'Bắt đầu Đoạt Xá', possession_done: 'Dung Hợp thành công', possession_cancel: 'Huỷ Đoạt Xá', possession_expired: 'Đoạt Xá quá hạn', return_native: 'Trở về thân gốc', offer_create: 'Soạn lời mời hiến thân', offer_accept: 'Nhận bản chụp thân thể', offer_used: 'Bản chụp được dùng', rebirth_start: 'Bắt đầu Trùng Sinh', rebirth_done: 'Trùng Sinh hoàn tất', rebirth_cancel: 'Huỷ Trùng Sinh', rebirth_expired: 'Trùng Sinh quá hạn', quest_stage: 'Qua giai đoạn nhiệm vụ', adapt_done: 'Thích nghi xong', backlash: 'Phản phệ khi Dung Hợp', plunder_start: 'Bắt đầu Đoạt Xá người chơi', plunder_notice: 'Gửi báo trước (đoạt người chơi)', plunder_refuse: 'Từ chối bị đoạt', plunder_refused: 'Bị từ chối đoạt', plunder_win: 'Đoạt Xá người chơi thành công', plunder_victim: 'Bị đoạt xá', plunder_revert: 'Admin hoàn tác Đoạt Xá' };
const evtName = (t) => EVT[t] || t;
const day = (ts) => `<t:${Math.floor(ts)}:R>`;
const compatBlock = (c) => `**${c.score}/100** ${bar(c.score, 100)} ${c.ok ? (c.warn ? '⚠️ miễn cưỡng' : '✅ phù hợp') : '❌ bài xích'}\n${c.parts.map((p) => `• ${p.name}: ${p.got}/${p.max} — ${p.note}`).join('\n')}\n→ Trần cảnh giới hiệu lực: **${c.capName}**${c.overload ? ` (thấp hơn cảnh giới thật ${c.overload} bậc → suy giảm + không đột phá thêm)` : ''}`;
const moreInfo = (ov) => `${ov.isNative ? 'Thân thể gốc' : 'Thân thể mượn'} · ${ov.bodyBrief}`;

function profile(ov) {
  const p = ov.profile; const e = new EmbedBuilder().setColor(COL.soul).setTitle('🔮 HỒ SƠ LINH HỒN')
    .setDescription(`**Linh Hồn** \`${p.soul_id}\`\nLinh Hồn gắn với tài khoản của bạn — Đoạt Xá chỉ đổi **thân thể trong game**, không chiếm tài khoản/nhân vật ai, không chuyển tài sản.`)
    .addFields(
      { name: '🧬 Thân thể hiện tại', value: clip(`${moreInfo(ov)}${ov.capRealm != null ? `\nTrần cảnh giới hiệu lực: **${rname(ov.capRealm)}** · Tương thích **${ov.compat}/100**` : ''}`) },
      { name: '🌫️ Ổn định hồn', value: `${bar(ov.stability, CFG.STABILITY_MAX)} ${Math.floor(ov.stability)}/${CFG.STABILITY_MAX}`, inline: true },
      { name: '📈 Lịch sử', value: `Đoạt Xá: **${p.possession_count}** · Trùng Sinh: **${p.rebirth_count}**`, inline: true },
      { name: '🩹 Suy giảm thích nghi', value: ov.penalty > 0 ? `−${(ov.penalty * 100).toFixed(1)}% (giảm dần về 0)` : 'Không', inline: true },
      ...(ov.plunder ? [{ name: '🗡️ Đoạt Xá người chơi', value: clip(plunderLine(ov.plunder)), inline: false }] : []),
      ...(ov.lockLeft > 0 ? [{ name: '💥 Phản phệ', value: `Đoạt Xá bị khoá thêm **${fmtDur(ov.lockLeft)}**`, inline: false }] : []),
      { name: '🔓 Mở khoá', value: `Đoạt Xá: ${ov.unlocked ? '✅' : `🔒 ${rname(ov.unlockRealm)}`} · Trùng Sinh: ${ov.rebirthUnlocked ? '✅' : `🔒 ${rname(ov.rebirthRealm)}`}`, inline: false })
    .setFooter({ text: 'Dữ liệu lưu trong DB — không mất khi bot khởi động lại' });
  if (ov.quest) e.addFields({ name: '📜 Nhiệm vụ đang chạy', value: questLine(ov) });
  return e;
}
function plunderLine(pl) {
  const L = CFG.PLUNDER; const out = [`Trạng thái của bạn: ${pl.open ? '🔓 **MỞ** — người cùng/cao hơn bạn tối đa ' + L.maxLower + ' bậc có thể nhắm vào bạn (`?doatxa dong` để đóng)' : '🔒 **ĐÓNG** — không ai đoạt được bạn (`?doatxa mo` để mở)'}`];
  if (pl.immuneLeft > 0) out.push(`🛡️ Bảo hộ sau khi bị đoạt: còn ${fmtDur(pl.immuneLeft)}`);
  if (pl.cdLeft > 0) out.push(`⏳ Hồi sức sau khi đi đoạt: còn ${fmtDur(pl.cdLeft)}`);
  if (pl.incoming) out.push(`⚠️ **<@${pl.incoming.attacker_id}> đang nhắm vào bạn** — còn ${fmtDur(pl.incoming.expires_at - Math.floor(Date.now() / 1000))} để từ chối (\`?doatxa tuchoi\`)`);
  if (pl.outgoing) out.push(`📨 Bạn đã báo trước cho <@${pl.outgoing.victim_id}> — chờ họ từ chối hoặc hết hạn`);
  return out.join('\n');
}
function questLine(ov) {
  const q = ov.quest; const ev = ov.questEval; if (!q || !ev || !ev.def) return '—';
  const pm = q.progress && q.progress.mode === 'plunder'; const stageName = pm && ev.last ? 'Báo Trước & Đoạt' : ev.def.name;
  return `**${q.quest_type === 'rebirth' ? 'Trùng Sinh' : pm ? `Đoạt Xá người chơi → <@${q.progress.target_id}>` : 'Đoạt Xá'}** — giai đoạn ${ev.index + 1}/${ev.total}: **${stageName}**\n${ev.goals.length ? ev.goals.map((g) => `${g.done ? '✅' : '⏳'} ${g.text}`).join('\n') : ev.last ? (pm ? '🔥 Chờ bạn gửi báo trước' : '🔥 Chờ bạn xác nhận bước cuối') : '✅ Sẵn sàng'}\nHết hạn ${day(q.expires_at)}`;
}
function mainRows(uid, ov) {
  const busy = !!ov.quest; const r1 = [btn(`soul|ov|${uid}`, 'Làm mới', '🔄'), btn(`soul|cat|${uid}|0`, 'Tìm thân thể', '🧿', P, busy || !ov.unlocked), btn(`soul|rb|${uid}|view`, 'Trùng Sinh', '🪷', P, !ov.rebirthUnlocked && !busy)];
  const r2 = [];
  if (busy) { r2.push(btn(`soul|next|${uid}`, 'Tiếp tục nhiệm vụ', '▶️', S), btn(`soul|cancel|${uid}`, 'Huỷ nhiệm vụ', '🛑', DG)); }
  if (!ov.isNative && !busy) r2.push(btn(`soul|back|${uid}`, 'Về thân gốc', '🏠', G));
  if (ov.adapt && !busy) r2.push(btn(`soul|adapt|${uid}`, 'Hoàn tất Thích Nghi', '🌿', G));
  return [row(...r1), ...(r2.length ? [row(...r2)] : [])];
}
const profileView = (uid, ov) => ({ content: '', embeds: [profile(ov)], components: mainRows(uid, ov) });

// ---------------------------------------------------------------- Danh mục thân thể
const PER = 5;
function catalogView(uid, cat, page = 0) {
  const items = cat.items; const pages = Math.max(1, Math.ceil(items.length / PER)); page = Math.max(0, Math.min(pages - 1, page)); const cur = items.slice(page * PER, page * PER + PER);
  const e = new EmbedBuilder().setColor(COL.body).setTitle('🧿 TẦM THÂN — Thân Thể Có Thể Đoạt Xá')
    .setDescription(cur.length ? cur.map((x, i) => `**${page * PER + i + 1}. ${x.tpl.name}** _(${x.tpl.rarity})_\n${Body.briefOf(x.body.snapshot)}\n${x.compat.ok ? `Tương thích **${x.compat.score}/100**` : `❌ ${x.compat.tooSmall ? 'thân thể quá nhỏ' : `${x.compat.score}/100 — bài xích`}`}${x.why.length ? ` · 🔒 ${x.why.join('; ')}` : ''}`).join('\n\n') : 'Hiện chưa có thân thể nào hiện ra với cảnh giới của bạn.')
    .setFooter({ text: `Trang ${page + 1}/${pages} · Chỉ hiện thân thể đủ điều kiện xuất hiện · Chọn một thân thể để xem chi tiết` });
  const btns = cur.map((x, i) => btn(`soul|pv|${uid}|${x.body.body_id}`, `${page * PER + i + 1}`, null, x.compat.ok && !x.why.length ? P : G, false));
  const rows = []; if (btns.length) rows.push(row(...btns));
  rows.push(row(btn(`soul|cat|${uid}|${page - 1}`, 'Trước', '◀️', G, page <= 0), btn(`soul|ov|${uid}`, 'Hồ sơ', '🔮', G), btn(`soul|cat|${uid}|${page + 1}`, 'Sau', '▶️', G, page >= pages - 1)));
  return { content: '', embeds: [e], components: rows };
}
function previewView(uid, pv) {
  const t = pv.body.tpl; const snap = pv.body.snapshot; const canGo = pv.compat.ok && !pv.why.length;
  const e = new EmbedBuilder().setColor(canGo ? COL.good : COL.warn).setTitle(`🧿 ${t ? t.name : 'Thân thể hiến tặng'}`)
    .setDescription(`${t && t.note ? `_${t.note}_\n\n` : ''}${Body.briefOf(snap)}${snap.tags && snap.tags.length ? `\nThuộc tính: ${snap.tags.join(', ')}` : ''}`)
    .addFields({ name: '⚖️ Độ tương thích', value: clip(compatBlock(pv.compat)) },
      { name: '💠 Chi phí', value: `Hao Ổn Định hồn khi Dung Hợp: **${pv.cost}** · Thích nghi ${CFG.ADAPT_SEC / 3600} giờ (suy giảm giảm dần)`, inline: false },
      ...(pv.backlash && pv.backlash.chance > 0 ? [{ name: '💥 Rủi ro phản phệ', value: `Thân thể cao hơn Linh Hồn **${pv.backlash.gap}** bậc cảnh giới → **${Math.round(pv.backlash.chance * 100)}%** bị phản phệ khi Dung Hợp: thất bại, hạ **${CFG.BACKLASH.tcDrop} bậc Thể Chất**, khoá Đoạt Xá **${CFG.BACKLASH.lockSec / 3600} giờ**.`, inline: false }] : []),
      { name: '🔒 Giữ nguyên', value: Inh.KEPT.join(' · '), inline: false }, { name: '🧬 Lấy từ thân thể', value: Inh.FROM_BODY.join(' · '), inline: false },
      { name: '⚠️ Lưu ý', value: 'Tiến triển riêng của thân thể mượn **không mang theo** khi trở về. Tài sản không bao giờ chuyển giữa người chơi.', inline: false });
  if (pv.why.length) e.addFields({ name: '🔒 Chưa đủ điều kiện', value: pv.why.join('\n') });
  return { content: '', embeds: [e], components: [row(btn(`soul|go|${uid}|${pv.body.body_id}`, 'Bắt đầu Đoạt Xá', '🕯️', S, !canGo), btn(`soul|cat|${uid}|0`, 'Danh sách', '◀️', G), btn(`soul|ov|${uid}`, 'Hồ sơ', '🔮', G))] };
}
function questView(uid, ov, note = '') {
  const e = new EmbedBuilder().setColor(COL.soul).setTitle(ov.quest ? (ov.quest.quest_type === 'rebirth' ? '🪷 NHIỆM VỤ TRÙNG SINH' : ov.quest.progress && ov.quest.progress.mode === 'plunder' ? '🗡️ ĐOẠT XÁ NGƯỜI CHƠI' : '🕯️ NHIỆM VỤ ĐOẠT XÁ') : '📜 NHIỆM VỤ').setDescription(`${note ? `${note}\n\n` : ''}${ov.quest ? questLine(ov) : 'Bạn không có nhiệm vụ nào đang chạy.'}`);
  const rows = [];
  if (ov.quest) {
    const last = ov.questEval && ov.questEval.last; const type = ov.quest.quest_type;
    rows.push(row(btn(`soul|next|${uid}`, last ? 'Xem bước cuối' : 'Tiếp tục', '▶️', S), ...(last && type === 'possession' ? [ov.quest.progress && ov.quest.progress.mode === 'plunder' ? btn(`soul|plx|${uid}|1`, 'Gửi báo trước…', '📨', P) : btn(`soul|fuse|${uid}|1`, 'Dung Hợp…', '🌀', P)] : []), btn(`soul|cancel|${uid}`, 'Huỷ', '🛑', DG), btn(`soul|ov|${uid}`, 'Hồ sơ', '🔮', G)));
  } else rows.push(row(btn(`soul|ov|${uid}`, 'Hồ sơ', '🔮', G)));
  return { content: '', embeds: [e], components: rows };
}
function fusionConfirmView(uid, pv) {
  const e = new EmbedBuilder().setColor(COL.warn).setTitle('🌀 XÁC NHẬN DUNG HỢP').setDescription(`Bạn sắp nhập vào **${pv.body.tpl ? pv.body.tpl.name : 'thân thể hiến tặng'}**.\n\n${compatBlock(pv.compat)}\n\nHao Ổn Định hồn: **${pv.cost}**.${pv.backlash && pv.backlash.chance > 0 ? `\n💥 **Rủi ro phản phệ ${Math.round(pv.backlash.chance * 100)}%** (thân thể cao hơn bạn ${pv.backlash.gap} bậc): nếu trúng → thất bại, hạ ${CFG.BACKLASH.tcDrop} bậc Thể Chất, khoá Đoạt Xá ${CFG.BACKLASH.lockSec / 3600} giờ.` : ''}\nĐây là bước **không thể hoàn tác** (có thể trở về thân gốc sau, nhưng tiến triển riêng của thân thể này không mang theo).`);
  return { content: '', embeds: [e], components: [row(btn(`soul|fuse|${uid}|2`, 'Xác nhận Dung Hợp', '🌀', DG), btn(`soul|next|${uid}`, 'Quay lại', '◀️', G))] };
}
function plunderConfirmView(uid, targetId) {
  const L = CFG.PLUNDER; const e = new EmbedBuilder().setColor(COL.warn).setTitle('📨 GỬI BÁO TRƯỚC — ĐOẠT XÁ NGƯỜI CHƠI')
    .setDescription(`Mục tiêu: <@${targetId}> (đã tự mở Đoạt Xá).\n\n• Họ được **báo trước ${Math.round(L.noticeSec / 60)} phút** và có quyền **từ chối**. Từ chối ⇒ bạn **không nhận gì** (vẫn mất ${L.stabilityCost} Ổn Định hồn, hồi sức ${Math.round(L.attackerCdSec / 3600)} giờ, và ${Math.round(L.declineCdSec / 60)} phút không thử lại được với họ).\n• Không từ chối ⇒ họ mất **${Math.round(L.loseRate * 100)}%** tài nguyên (tiền, vật phẩm, đồ chưa mặc, công pháp/pháp bảo không đang dùng — không gồm Nguyên Bảo, cảnh giới); bạn nhận **${Math.round(L.gainRate * 100)}% phần họ mất**, phần còn lại hao hụt.\n• Mọi lần đoạt được ghi sổ; admin có thể hoàn tác.`);
  return { content: '', embeds: [e], components: [row(btn(`soul|plx|${uid}|2`, 'Gửi báo trước', '📨', DG), btn(`soul|next|${uid}`, 'Quay lại', '◀️', G))] };
}
/** Tin nhắn riêng gửi nạn nhân: có nút Từ chối (nút tĩnh, đúng người mới bấm được). */
function plunderNoticeView(victimId, n) {
  const e = new EmbedBuilder().setColor(COL.bad).setTitle('⚠️ CÓ NGƯỜI ĐANG ĐOẠT XÁ BẠN')
    .setDescription(`<@${n.attacker_id}> đã qua thí luyện và nhắm vào bạn (bạn đang **mở** Đoạt Xá).\n\nNếu bạn **không từ chối** ${day(n.expires_at)}, bạn sẽ mất **${Math.round(CFG.PLUNDER.loseRate * 100)}%** tài nguyên (không gồm Nguyên Bảo, cảnh giới, đồ đang mặc/khoá).\nBấm **Từ chối** (hoặc gõ \`?doatxa tuchoi\` / \`?doatxa dong\`) để chặn lần này.\nMã: \`${n.plunder_id}\``);
  return { content: `<@${victimId}>`, embeds: [e], components: [row(btn(`soul|plr|${victimId}|${n.plunder_id}`, 'Từ chối', '🛡️', DG))] };
}
const resultView = (uid, msg, ok = true) => ({ content: '', embeds: [new EmbedBuilder().setColor(ok ? COL.good : COL.bad).setDescription(clip(msg, 3900))], components: [row(btn(`soul|ov|${uid}`, 'Hồ sơ Linh Hồn', '🔮', G))] });

// ---------------------------------------------------------------- Hiến thân
function offerView(uid, v, kind = 'target') {
  const o = v.offer; const e = new EmbedBuilder().setColor(COL.body).setTitle('🤝 LỜI MỜI HIẾN THÂN')
    .setDescription(`<@${o.source_user_id}> muốn lập **bản chụp thân thể** cho <@${o.target_user_id}> (mã \`${o.offer_id}\`).\n**Bản chụp:** ${v.brief}\n_Bản chụp chỉ chứa chủng tộc/huyết mạch/thể chất/cảnh giới (đã giới hạn độ trung thực). Người hiến **không mất gì**, tài sản **không chuyển**._`)
    .addFields({ name: 'Trạng thái', value: `${o.status}${v.expired ? ' (đã hết hạn)' : ` · hết hạn ${day(o.expires_at)}`}`, inline: true });
  if (v.compat && kind === 'target') e.addFields({ name: '⚖️ Tương thích với bạn', value: clip(compatBlock(v.compat)) });
  const rows = [];
  if (kind === 'source' && o.status === 'pending_source') rows.push(row(btn(`soul|of|${uid}|${o.offer_id}|cfm`, 'Xác nhận gửi', '📨', S), btn(`soul|of|${uid}|${o.offer_id}|cx`, 'Huỷ', '🛑', DG)));
  else if (kind === 'source' && o.status === 'open') rows.push(row(btn(`soul|of|${uid}|${o.offer_id}|cx`, 'Rút lời mời', '🛑', DG)));
  else if (kind === 'target' && o.status === 'open') rows.push(row(btn(`soul|of|${uid}|${o.offer_id}|acc`, 'Chấp nhận', '🤝', S, !!v.expired), btn(`soul|of|${uid}|${o.offer_id}|dec`, 'Từ chối', '🚪', DG)));
  return { content: '', embeds: [e], components: rows };
}

// ---------------------------------------------------------------- Trùng Sinh / Lục Đạo
function rebirthView(uid, st, ov) {
  const e = new EmbedBuilder().setColor(COL.rebirth).setTitle('🪷 TRÙNG SINH — LỤC ĐẠO LUÂN HỒI')
    .setDescription('Kết thúc một chu kỳ nhân sinh, ghi **Di Sản** vào Linh Hồn và bắt đầu chu kỳ mới. **Không** xoá nhân vật, **không** tịch thu tài sản.\nChuỗi: Hồi Cố Nhân Sinh → Vấn Tâm → Nghiệp Quả → Lục Đạo Chuyển Sinh. Chưa xác nhận ở bước cuối thì **chưa đổi gì**.')
    .addFields({ name: '✅ Giữ lại', value: 'Cảnh giới · tu vi · chủng tộc · huyết mạch · Linh Thạch · vật phẩm · Pháp Bảo · Linh Thú · Tông Môn · công pháp · lịch sử · Di Sản', inline: false },
      { name: '🔄 Thiết lập lại', value: 'Thể Chất (chọn 1 trong các ứng viên hoặc giữ phẩm cấp) — tiến độ thể chất & biến dị về 0', inline: false },
      { name: '🎁 Di Sản', value: `Mỗi chu kỳ khắc 1 Di Sản (tối đa ${CFG.LEGACY_MAX_PERKS} cái có hiệu lực).\nCòn chọn được: ${st.perksLeft.length ? st.perksLeft.map((k) => `**${CFG.PERKS[k].name}** (\`${k}\`)`).join(' · ') : '_đã đủ_'}`, inline: false },
      { name: '📌 Điều kiện', value: st.eligible ? '✅ Đủ điều kiện' : st.lines.map((l) => `• ${l}`).join('\n') });
  if (ov && ov.quest && ov.quest.quest_type === 'rebirth') e.addFields({ name: '📜 Tiến trình', value: questLine(ov) });
  const rows = []; const act = ov && ov.quest && ov.quest.quest_type === 'rebirth';
  if (act) {
    const q = ov.quest; const r2 = [btn(`soul|next|${uid}`, 'Tiếp tục', '▶️', S)];
    if (q.quest_stage === 'van_tam') for (const k of st.perksLeft.slice(0, 4)) r2.push(btn(`soul|rb|${uid}|pk:${k}`, CFG.PERKS[k].name, '🪷', q.progress.perk === k ? P : G));
    rows.push(row(...r2.slice(0, 5)));
    if (q.quest_stage === 'luc_dao') rows.push(row(...(q.progress.candidates || []).slice(0, 5).map((c, i) => btn(`soul|rb|${uid}|ok:${i + 1}`, `${i + 1}. ${c.tc}${c.kind === 'keep' ? ' (giữ)' : ''}`, c.kind === 'keep' ? '♻️' : '🎲', P))));
    rows.push(row(btn(`soul|cancel|${uid}`, 'Huỷ Trùng Sinh', '🛑', DG), btn(`soul|ov|${uid}`, 'Hồ sơ', '🔮', G)));
  } else rows.push(row(btn(`soul|rb|${uid}|start`, 'Bắt đầu Trùng Sinh', '🪷', S, !st.eligible), btn(`soul|ov|${uid}`, 'Hồ sơ', '🔮', G)));
  return { content: '', embeds: [e], components: rows };
}
function recordView(rec) { const r = rec || {}; return `Chu kỳ ${r.cycle || '?'} · ${r.realm || '—'} (đỉnh ${rname(r.best_realm || 0)}) · ${r.the_chat || '—'}${r.variant ? ` ✦ ${r.variant}` : ''} · đột phá ${r.breakthroughs == null ? '—' : r.breakthroughs} · đoạt xá ${r.possessions || 0}`; }
function lucDaoView(uid, ov, st, legacy) {
  const q = ov.quest && ov.quest.quest_type === 'rebirth' ? ov.quest : null; const defs = CFG.QUEST.rebirth; const curIdx = q ? defs.findIndex((s) => s.stage === q.quest_stage) : -1;
  const path = defs.map((s, i) => `${curIdx > i ? '✅' : curIdx === i ? '🔥' : '▫️'} ${s.name}`).join('\n');
  const recs = legacy.filter((l) => l.legacy_type === 'record'); const perks = legacy.filter((l) => l.legacy_type === 'perk');
  const e = new EmbedBuilder().setColor(COL.rebirth).setTitle('☸️ LỤC ĐẠO LUÂN HỒI')
    .addFields({ name: '🛤️ Tiến trình Lục Đạo', value: q ? path : `${path.replace(/▫️/g, '▫️')}\n_Chưa bắt đầu_`, inline: false },
      { name: '⚖️ Nghiệp Quả', value: q && q.quest_stage === 'nghiep_qua' ? (require('../../game/soulLifecycle').nghiepBlockers(ov.row.user_id).map((l) => `• ${l}`).join('\n') || '✅ Không còn điều kiện nào thiếu') : 'Kiểm tra điều kiện còn thiếu ở giai đoạn Nghiệp Quả (không tịch thu tài sản).', inline: false },
      { name: '🎁 Di Sản', value: perks.length ? perks.map((l) => `**${(CFG.PERKS[l.data.perk] || { name: l.data.perk }).name}** (chu kỳ ${l.cycle})`).join('\n') : '_Chưa có_', inline: false },
      { name: '🔮 Trạng thái Linh Hồn', value: `${bar(ov.stability, CFG.STABILITY_MAX)} ${Math.floor(ov.stability)}/${CFG.STABILITY_MAX} · ${moreInfo(ov)}`, inline: false },
      { name: '📚 Lịch sử Trùng Sinh', value: recs.length ? clip(recs.slice(-5).map((l) => recordView(l.data)).join('\n'), 1000) : '_Chưa có chu kỳ nào_', inline: false });
  return { content: '', embeds: [e], components: [row(btn(`soul|rb|${uid}|view`, 'Trùng Sinh', '🪷', P), btn(`soul|ov|${uid}`, 'Hồ sơ', '🔮', G))] };
}
function historyEmbed(list, title = '📚 LỊCH SỬ LINH HỒN') {
  return new EmbedBuilder().setColor(COL.soul).setTitle(title).setDescription(list.length ? list.map((h) => `${day(h.created_at)} · **${evtName(h.event_type)}**${h.detail && h.detail.compat != null ? ` (tương thích ${h.detail.compat})` : ''}${h.detail && h.detail.cycle ? ` (chu kỳ ${h.detail.cycle})` : ''}`).join('\n') : '_Chưa có sự kiện nào._');
}
module.exports = { plunderConfirmView, plunderNoticeView, plunderLine, profileView, catalogView, previewView, questView, fusionConfirmView, resultView, offerView, rebirthView, lucDaoView, historyEmbed, fmtDur, recordView, evtName, compatBlock };
