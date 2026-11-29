'use strict';
/**
 * Giao diện GIFCODE v22.6 — người chơi (lịch sử/thông tin) + Admin (tạo/sửa/xóa/thống kê/danh sách).
 * Form & nút Admin là TĨNH (`gcb226|…`, `gcf226|…`): sống sót qua restart; quyền Admin được kiểm tra LẠI ở mọi nút/form (customId có thể bị giả).
 */
const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
const GC = require('../game/gifcode');
const { registerStatic, registerStaticModal, showStaticModal, safeReply } = require('./kit');
const EPH = MessageFlags.Ephemeral;
const NO_ADMIN = '❌ Chỉ Admin được dùng chức năng này.';
const num = (n) => Number(n).toLocaleString('vi-VN');

// ------------------------------------------------------------------ người chơi
function historyPayload(uid) {
  const h = GC.historyOf(uid, 15);
  const e = new EmbedBuilder().setColor(0x3498db).setTitle('📜 LỊCH SỬ NHẬN GIFCODE');
  const lines = h.mine.map((x) => `• <t:${x.ts}:f> — **${x.code}**${x.n > 1 ? ` (lần ${x.n})` : ''}\n   ${GC.rewardLines(x.rewards).join(' · ') || '—'}`);
  const old = h.legacy.map((x) => `• **${x.code}**${x.label ? ` — ${x.label}` : ''} _(mã cũ)_`);
  if (!lines.length && !old.length) e.setDescription('Bạn chưa nhận GIFCODE nào. Nhập mã bằng `/nhapgifcode`.');
  else { if (lines.length) e.addFields({ name: '🎁 GIFCODE gần đây', value: lines.join('\n').slice(0, 1000) }); if (old.length) e.addFields({ name: '🗂️ Mã đã nhập (hệ cũ)', value: old.join('\n').slice(0, 1000) }); }
  return { embeds: [e], components: [], content: '' };
}
function infoPayload(uid, guildId, code) {
  const r = GC.infoFor(uid, guildId, code);
  if (code) {
    if (!r) return { content: `❌ Không có mã **${GC.normCode(code)}** (hoặc không dành cho bạn).`, embeds: [], components: [] };
    const g = r.one; const e = new EmbedBuilder().setColor(0x9b59b6).setTitle(`🎁 GIFCODE ${g.code}`).setDescription(g.description || '_Không có mô tả_');
    e.addFields({ name: 'Trạng thái', value: GC.STATUS_TEXT[r.status], inline: true }, { name: 'Lượt', value: g.max_uses ? `${g.used_count}/${g.max_uses}` : `${g.used_count} (không giới hạn)`, inline: true },
      { name: 'Của bạn', value: `${r.claimed}/${g.per_user} lần`, inline: true }, { name: 'Phần thưởng', value: GC.rewardLines(GC.rewardsOf(g)).join('\n') || '—' },
      { name: 'Điều kiện', value: `Cảnh giới ≥ **${GC.realmName(g.min_realm)}**${g.max_realm >= 0 ? ` và ≤ **${GC.realmName(g.max_realm)}**` : ''}\nPhạm vi: ${GC.scopeText(g)}\nHiệu lực: ${g.start_at ? GC.fmtTs(g.start_at) : 'ngay'} → ${g.end_at ? GC.fmtTs(g.end_at) : 'không hết hạn'}` });
    return { embeds: [e], components: [], content: '' };
  }
  const e = new EmbedBuilder().setColor(0x9b59b6).setTitle('🎁 GIFCODE ĐANG HOẠT ĐỘNG');
  if (!r.list.length) e.setDescription('Hiện chưa có GIFCODE nào đang mở. Theo dõi thông báo của server nhé!');
  else e.setDescription(r.list.map((x) => `**${x.shown}** — ${x.g.description || 'GIFCODE'}\n└ ${x.g.max_uses ? `còn ${Math.max(0, x.g.max_uses - x.g.used_count)} lượt` : 'không giới hạn lượt'} · ${x.g.end_at ? `hết hạn ${GC.fmtTs(x.g.end_at)}` : 'không hết hạn'}${x.claimed >= x.g.per_user ? ' · ✅ bạn đã nhận' : x.eligible ? '' : ' · 🔰 chưa đủ cảnh giới'}`).join('\n\n').slice(0, 3900))
    .setFooter({ text: 'Mã bị che (VD: DE****26) là mã không công khai. Xem chi tiết một mã: /thongtingifcode <mã>' });
  return { embeds: [e], components: [], content: '' };
}

// ------------------------------------------------------------------ Admin
const codeEmbed = (g) => new EmbedBuilder().setColor(0xe67e22).setTitle(`🎁 ${g.code}`).setDescription(g.description || '_Không có mô tả_').addFields(
  { name: 'Trạng thái', value: GC.STATUS_TEXT[GC.statusOf(g)], inline: true }, { name: 'Lượt dùng', value: g.max_uses ? `${g.used_count}/${g.max_uses}` : `${g.used_count}/∞`, inline: true }, { name: 'Mỗi tài khoản', value: String(g.per_user), inline: true },
  { name: 'Phần thưởng', value: GC.rewardLines(GC.rewardsOf(g)).join('\n') || '—' },
  { name: 'Điều kiện', value: `Cảnh giới ≥ ${GC.realmName(g.min_realm)}${g.max_realm >= 0 ? ` · ≤ ${GC.realmName(g.max_realm)}` : ''}\nPhạm vi: ${GC.scopeText(g)}${g.only_users ? `\n🔐 Mã riêng cho: ${g.only_users.split(',').map((x) => `<@${x}>`).join(' ')}` : ''}\nHiệu lực: ${g.start_at ? GC.fmtTs(g.start_at) : 'ngay'} → ${g.end_at ? GC.fmtTs(g.end_at) : 'không hết hạn'}${g.public ? '\n📢 Công khai' : ''}` });
const btn = (id, label, style) => new ButtonBuilder().setCustomId(id.slice(0, 100)).setLabel(label).setStyle(style);

function createPrompt() {
  const e = new EmbedBuilder().setColor(0xe67e22).setTitle('🛠️ TẠO GIFCODE').setDescription('Bấm nút để mở biểu mẫu.\n\n**Phần thưởng** (mỗi dòng một món): `Linh Thạch x5000` · `Linh Tinh x10` · `Tên vật phẩm chính thức x2`\n**Cấu hình** (khóa=giá trị): `luot` (0=vô hạn) · `moi_tk` · `bat_dau` · `het_han` (2026-12-31 23:59 hoặc +30d; 0=không) · `canh_gioi` (số hoặc tên) · `canh_gioi_toi_da` · `pham_vi` (all/server/ID) · `cong_khai` (0/1) · `nguoi_choi` (ID Discord — mã RIÊNG; 0=ai cũng nhập được)');
  return { embeds: [e], components: [new ActionRowBuilder().addComponents(btn('gcb226|new', 'Tạo GIFCODE mới', ButtonStyle.Success))] };
}
function editPrompt(g) { return { embeds: [codeEmbed(g)], components: [new ActionRowBuilder().addComponents(btn(`gcb226|edit|${g.code_norm}`, 'Sửa mã này', ButtonStyle.Primary))] }; }
function revokePrompt(g) {
  return { embeds: [codeEmbed(g).setTitle(`🗑️ Thu hồi ${g.code}?`).setFooter({ text: 'Thu hồi = mã không còn nhập được; lịch sử nhận quà và tên mã được GIỮ LẠI.' })],
    components: [new ActionRowBuilder().addComponents(btn(`gcb226|rev|${g.code_norm}`, 'Xác nhận thu hồi', ButtonStyle.Danger), btn('gcb226|cancel', 'Hủy', ButtonStyle.Secondary))] };
}
function listPayload(all = false) {
  const rows = GC.listCodes({ includeRevoked: all }); const t = GC.totals();
  const e = new EmbedBuilder().setColor(0xe67e22).setTitle('📋 DANH SÁCH GIFCODE').setFooter({ text: `${t.codes} mã · ${t.active} đang hoạt động · ${num(t.used)} lượt đã dùng` });
  e.setDescription(rows.length ? rows.map((g) => `${GC.STATUS_TEXT[GC.statusOf(g)].split(' ')[0]} **${g.code}** — ${g.max_uses ? `${g.used_count}/${g.max_uses}` : `${g.used_count}/∞`} lượt${g.end_at ? ` · hạn <t:${g.end_at}:d>` : ''}${g.only_users ? ' · 🔐 riêng' : ''}`).join('\n').slice(0, 3900) : 'Chưa có GIFCODE nào do Admin tạo.');
  return { embeds: [e] };
}
function statsPayload(code) {
  if (!code) { const t = GC.totals(); return { embeds: [new EmbedBuilder().setColor(0xe67e22).setTitle('📊 THỐNG KÊ GIFCODE').setDescription(`Tổng **${t.codes}** mã · **${t.active}** đang hoạt động · **${num(t.used)}** lượt đã dùng.\nXem chi tiết: \`/thongkegifcode <mã>\``)] }; }
  const s = GC.statsOf(code); if (!s) return { content: `❌ Không có mã **${GC.normCode(code)}**.` };
  const e = codeEmbed(s.gc).setTitle(`📊 Thống kê ${s.gc.code}`);
  e.addFields({ name: 'Lượt nhận', value: `${s.claims} lượt · ${s.users} người`, inline: true }, { name: 'Gần nhất', value: s.recent.length ? s.recent.map((r) => `<@${r.user_id}> <t:${r.ts}:R>`).join('\n') : '—', inline: true });
  return { embeds: [e] };
}

registerStatic('gcb226', async (i, parts) => {
  if (!GC.isAdmin(i.user.id)) return safeReply(i, { content: NO_ADMIN, flags: EPH });
  const [act, arg] = parts;
  if (act === 'new') return showStaticModal(i, { customId: 'gcf226|new', title: 'Tạo GIFCODE', fields: [
    { id: 'code', label: 'Tên mã (chữ không dấu/số)', placeholder: 'VD: DEDAO2026', maxLength: 32 },
    { id: 'rewards', label: 'Phần thưởng (mỗi dòng một món)', paragraph: true, maxLength: 1000, value: 'Linh Thạch x5000', placeholder: 'Linh Thạch x5000\nĐan Dược Phá Giới x1' },
    { id: 'config', label: 'Cấu hình (khóa=giá trị)', paragraph: true, maxLength: 600, value: 'luot=100\nmoi_tk=1\nbat_dau=0\nhet_han=+30d\ncanh_gioi=0\npham_vi=all\ncong_khai=0\nnguoi_choi=0' },
    { id: 'desc', label: 'Mô tả', required: false, paragraph: true, maxLength: 300 },
    { id: 'notice', label: 'Thông báo khi nhận quà', required: false, paragraph: true, maxLength: 300 }] });
  if (act === 'edit') {
    const g = GC.byNorm(arg); if (!g || g.deleted) return safeReply(i, { content: '❌ Mã không còn tồn tại.', flags: EPH });
    return showStaticModal(i, { customId: `gcf226|edit|${g.code_norm}`, title: `Sửa ${g.code}`.slice(0, 45), fields: [
      { id: 'rewards', label: 'Phần thưởng (mỗi dòng một món)', paragraph: true, maxLength: 1000, value: GC.rewardsToText(GC.rewardsOf(g)) },
      { id: 'config', label: 'Cấu hình (khóa=giá trị)', paragraph: true, maxLength: 600, value: GC.configToText(g) },
      { id: 'desc', label: 'Mô tả', required: false, paragraph: true, maxLength: 300, value: g.description },
      { id: 'notice', label: 'Thông báo khi nhận quà', required: false, paragraph: true, maxLength: 300, value: g.notice }] });
  }
  if (act === 'rev') { const r = GC.revokeCode(arg); return i.update(r.ok ? { content: `🗑️ Đã thu hồi mã **${r.gc.code}** (lịch sử giữ nguyên).`, embeds: [], components: [] } : { content: `❌ ${r.error}`, embeds: [], components: [] }); }
  if (act === 'cancel') return i.update({ content: 'Đã hủy.', embeds: [], components: [] });
  return safeReply(i, { content: '⌛ Nút này không còn hiệu lực.', flags: EPH });
});
registerStaticModal('gcf226', async (i, parts, get) => {
  if (!GC.isAdmin(i.user.id)) return safeReply(i, { content: NO_ADMIN, flags: EPH });
  const [act, arg] = parts; const opt = (id) => { try { return get(id); } catch (_) { return ''; } };
  let r;
  if (act === 'new') r = GC.createCode({ code: get('code'), rewardsText: get('rewards'), configText: get('config'), description: opt('desc'), notice: opt('notice'), adminId: i.user.id, guildId: i.guildId || '' });
  else if (act === 'edit') r = GC.editCode(arg, { rewardsText: get('rewards'), configText: get('config'), description: opt('desc'), notice: opt('notice'), guildId: i.guildId || '' });
  else return safeReply(i, { content: '⌛ Biểu mẫu không hợp lệ.', flags: EPH });
  if (!r.ok) return safeReply(i, { content: `❌ ${r.error}`, flags: EPH });
  return safeReply(i, { content: `✅ Đã ${act === 'new' ? 'tạo' : 'cập nhật'} GIFCODE **${r.gc.code}**.`, embeds: [codeEmbed(r.gc)], flags: EPH });
});
module.exports = { historyPayload, infoPayload, createPrompt, editPrompt, revokePrompt, listPayload, statsPayload, codeEmbed };
