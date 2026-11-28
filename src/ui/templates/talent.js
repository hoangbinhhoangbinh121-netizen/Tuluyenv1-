'use strict';
/** Giao diện Thể Chất & Linh Căn (v13.6): hồ sơ · thức tỉnh · tiến hóa · cộng hưởng. Dữ liệu lấy từ game/talent.js + game/talentOps.js. */
const K = require('../../game/constants');
const T = require('../../game/talent');
const TO = require('../../game/talentOps');
const BAL = require('../../game/balance');
const { createEmbed } = require('../components/baseEmbed');
const { E } = require('../emojis');
const { num } = require('../format');
const { COLORS } = require('../theme/colors');

const HANH_KEY = { Kim: 'hanh_kim', Mộc: 'hanh_moc', Thủy: 'hanh_thuy', Hỏa: 'hanh_hoa', Thổ: 'hanh_tho' };
const hi = (n) => (HANH_KEY[n] ? `${E[HANH_KEY[n]]} ` : '');   // icon pixel ngũ hành (dị/đặc thù: không có)
const fx = (o) => T.fxLines(o).join('\n') || '—';
const track = (cur, total) => Array.from({ length: total }, (_, i) => (i < cur ? '🟩' : '⬜')).join('');
const fmt = (n) => num(n);
const f3 = (x) => (Math.round(x * 1000) / 1000).toString().replace('.', ',');
const items = (row) => `${TO.ITEM.bao_the_chat.icon} Thiên Bảo Thể Chất: **${num(row.bao_the_chat || 0)}**  ·  ${TO.ITEM.bao_linh_can.icon} Thiên Bảo Linh Căn: **${num(row.bao_linh_can || 0)}**\n${TO.ITEM.truyen_thua.icon} Truyền Thừa: **${num(row.truyen_thua || 0)}**  ·  ${E.linhthach || '💎'} Linh Thạch: **${num(row.linh_thach || 0)}**`;

function stepField(row, which) {
  const s = TO.nextStep(row, which);
  if (s.kind === 'done') return { name: '✅ Đã đạt đỉnh cao', value: which === 'tc' ? 'Thể Chất đã Biến Dị — không còn bước tiến hóa nào nữa.' : 'Linh Căn đã Tiến Hóa — không còn bước tiến hóa nào nữa.', inline: false };
  const rate = s.rate !== undefined ? `\nTỉ lệ thành công: **${Math.round(s.rate * 100)}%**` : '';
  return { name: `🎯 Bước kế tiếp — ${s.title}`, value: `${s.lines.map((l) => l.text).join('\n')}${rate}`, inline: false };
}
const clip = (t, n = 1000) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
/** Chia danh sách dòng thành các field ≤ 1000 ký tự (giới hạn Discord 1024). */
function chunkFields(name, lines, max = 1000) {
  const out = []; let cur = '';
  for (const l of lines) { if (cur && cur.length + l.length + 1 > max) { out.push(cur); cur = ''; } cur += `${cur ? '\n' : ''}${l}`; }
  if (cur) out.push(cur);
  return out.map((v, i) => ({ name: i ? `${name} (tiếp)` : name, value: clip(v), inline: false }));
}
/** Cộng hưởng: ĐANG HOẠT ĐỘNG (kèm hiệu ứng) + CHƯA HOẠT ĐỘNG (kèm điều kiện còn thiếu). */
function resonanceFields(row, { all = false } = {}) {
  const st = T.resonanceStatus(row);
  const act = st.filter((x) => x.active); const off = st.filter((x) => !x.active);
  const fields = [];
  fields.push({ name: `${E.conghuong} Cộng hưởng đang hoạt động (${act.length}/${st.length})`, value: clip(act.map((x) => `✨ **${x.r.name}** — ${x.r.desc}\n${fx(x.r.fx)}`).join('\n') || 'Chưa có cộng hưởng nào.'), inline: false });
  const offLines = off.map((x) => `🔒 **${x.r.name}** — thiếu: ${x.missing.join('; ')}`);
  const shown = all ? offLines : offLines.slice(0, 4);
  if (shown.length) fields.push(...chunkFields(`🔒 Chưa kích hoạt (${off.length})`, shown));
  if (!all && offLines.length > shown.length) fields.push({ name: '…', value: `Còn ${offLines.length - shown.length} cộng hưởng khác — xem \`danhmuc\`.`, inline: false });
  return fields;
}
function resonanceField(row) { return resonanceFields(row)[0]; }
const variantTag = (p) => { const v = T.variantById(p.tc.variantId); return v && !v.legacy ? ` _(${T.D225.RARITY[v.rarity].name} · ${v.role})_` : ''; };
/** Đạo Căn đã khai mở (kèm hiệu ứng thực tế). */
function daoField(row) {
  const p = T.profile(row); const b = T.bundle(row);
  if (!p.lc.dao.length) return [{ name: `🌌 Đạo Căn (0/${T.DAO_MAX})`, value: 'Chưa khai mở Đạo Căn nào. Dùng `/linhcan danhmuc` xem điều kiện, `/linhcan daocan` để khai mở.', inline: false }];
  const lines = p.lc.dao.map((id) => { const s = b.sources.find((x) => x.kind === 'Đạo Căn' && x.name === T.DAO_BY_ID[id].name); return `🌌 **${T.DAO_BY_ID[id].name}** — ${T.DAO_BY_ID[id].desc}\n${s ? fx(s.fx) : '—'}`; });
  return chunkFields(`🌌 Đạo Căn (${p.lc.dao.length}/${T.DAO_MAX})`, lines);
}
const tuText = (row) => {
  const base = BAL.talentBase(row); const eff = BAL.talentMult(row);
  return `Hệ số gốc **×${f3(base)}** (Linh Căn ${f3(T.mult(K.LINH_CAN, row.linh_can))} × Thể Chất ${f3(T.mult(K.THE_CHAT, row.the_chat))}) → tốc độ tu luyện hiệu dụng **×${f3(eff)}**\nĐộ tinh khiết nhân thêm ×${f3(T.tuluyenPurity(row))}, hiệu ứng thiên phú +${Math.round(T.bundle(row).tu * 100)}%.`;
};

/** Hồ sơ Thể Chất. */
function theChat(row, note) {
  const p = T.profile(row); const b = T.bundle(row);
  const tal = T.THECHAT_TALENTS[p.tc.idx];
  const mine = b.sources.filter((s) => s.kind === 'Thiên phú' || s.kind === 'Biến dị');
  const fields = [
    { name: `${E.thechat || '🧬'} Phẩm cấp`, value: `**${row.the_chat}** (${T.TC_RANK(p.tc.idx)}) — hệ số ×${f3(T.mult(K.THE_CHAT, row.the_chat))}${p.tc.variant ? `\n✦ Biến dị: **${p.tc.variant}**${variantTag(p)}` : ''}`, inline: false },
    { name: `${E.thuctinh} Thức tỉnh`, value: `${track(p.tc.stage, 4)} **${T.STAGE_NAMES[p.tc.stage]}** (hiệu lực thiên phú ×${f3(T.STAGE_MULT[p.tc.stage])})\nTiến độ tích lũy: **${num(p.tc.prog)}** _(Đột Phá, Thiên Kiếp, Bí Cảnh, Boss)_`, inline: false },
    { name: `📖 Thiên phú — ${tal ? tal.name : '—'}`, value: tal ? tal.desc : '—', inline: false },
    { name: '⚙️ Hiệu ứng đang hoạt động', value: mine.map((s) => `**${s.name}**\n${fx(s.fx)}`).join('\n') || '—', inline: false },
    ...resonanceFields(row),
    stepField(row, 'tc'),
    { name: '🎒 Tài nguyên', value: items(row), inline: false },
  ];
  return createEmbed({
    cat: 'nhanvat', header: 'THỂ CHẤT', status: `${T.shortTheChat(row)}`, color: COLORS.INFO,
    description: `${note ? `${note}\n\n` : ''}${tuText(row)}\n_Hiệu ứng thể chất được chặn trần, không nhân dồn vô hạn._`,
    fields, footer: '/thechat thuctinh · tienhoa · doi',
  });
}

/** Hồ sơ Linh Căn. */
function linhCan(row, note) {
  const p = T.profile(row); const b = T.bundle(row);
  const trait = T.ELEMENT_TRAITS[p.lc.primary];
  const ev = T.evolvedOf(p.lc); const pot = T.EVOLUTIONS[p.lc.primary];
  const sTrait = b.sources.find((s) => s.kind === 'Thuộc tính'); const sEvo = b.sources.find((s) => s.kind === 'Tiến hóa');
  const KHAC_OF = Object.entries(T.KHAC).find(([, v]) => v === p.lc.primary);
  const adv = T.KHAC[p.lc.primary];
  const fields = [
    { name: `${E.linhcan || '🌿'} Phẩm cấp`, value: `**${row.linh_can}** (${T.LC_RANK(p.lc.idx)}) — hệ số ×${f3(T.mult(K.LINH_CAN, row.linh_can))}`, inline: false },
    { name: '🌈 Hành (thuộc tính)', value: `${p.lc.roots.map((r, i) => `${hi(r)}${i === 0 ? '**' : ''}${r}${i === 0 ? '**' : ''}`).join(' · ')}\n_${T.ELEMENT_KIND(p.lc.primary)}${p.lc.roots.length > 1 ? ` — ${p.lc.roots.length} hành nên mỗi hành bị loãng ×${f3(p.lc.dilution)}` : ''}_`, inline: true },
    { name: `${E.tinhkhiet} Độ tinh khiết`, value: `**${p.lc.purity}%**\n_tu luyện ×${f3(T.tuluyenPurity(row))}, hấp thu ×${f3(T.purityAbsorb(p.lc.purity))}_`, inline: true },
    { name: `${E.thuctinh} Thức tỉnh`, value: `${track(p.lc.awaken, 3)} **${T.LC_AWAKEN_NAMES[p.lc.awaken]}** (hiệu lực thuộc tính ×${f3(T.LC_AWAKEN_MULT[p.lc.awaken])})\nTiến độ tích lũy: **${num(p.lc.prog)}** _(Tu Luyện, Bế Quan, Bí Cảnh, Boss)_`, inline: false },
    { name: `${hi(p.lc.primary) || '🔥 '}Thuộc tính ${p.lc.primary}`, value: `${trait ? trait.desc : '—'}\n${sTrait ? fx(sTrait.fx) : '—'}`, inline: false },
    ev
      ? { name: `${E.tienhoa} Tiến hóa — ${ev[1].name}`, value: `${ev[1].mech}\n${sEvo ? fx(sEvo.fx) : fx(ev[1].fx)}`, inline: false }
      : { name: `${E.tienhoa} Tiềm năng tiến hóa`, value: `**${pot ? pot.name : '—'}** — ${pot ? pot.mech : ''}\n_Cần Thức Tỉnh Lần III và độ tinh khiết ≥ ${T.LC_EVOLVE.purity}%._`, inline: false },
    { name: '⚔️ Tương khắc', value: `Khắc **${adv || '—'}** (+4% sức mạnh khi đấu pháp, +5% sát thương Boss hành đó) · bị **${KHAC_OF ? KHAC_OF[0] : '—'}** khắc.\nBoss hiện tại đối ứng theo nguyên tố từng cấp.`, inline: false },
    ...daoField(row),
    ...resonanceFields(row),
    stepField(row, 'lc'),
    { name: '🎒 Tài nguyên', value: items(row), inline: false },
  ];
  return createEmbed({
    cat: 'nhanvat', header: 'LINH CĂN', status: `${T.shortLinhCan(row)}`, color: COLORS.CULTIVATION,
    description: `${note ? `${note}\n\n` : ''}${tuText(row)}\n_Công pháp hợp hành linh căn sẽ phát huy tốt hơn (×${f3(T.cpAffinity(row, require('../../game/cultivator').equippedCongphapTiers(row)))})._`,
    fields, footer: '/linhcan thuctinh · tienhoa · doi',
  });
}


const resolveTarget = (which, raw) => {
  const q = String(raw || '').trim().toLowerCase(); if (!q) return null;
  const list = which === 'tc' ? T.VARIANTS.filter((v) => !v.legacy) : T.DAO_CAN;
  return list.find((x) => x.id.toLowerCase() === q || x.name.toLowerCase() === q) || null;
};
/** Danh mục: 20 Biến Dị Thể Chất (which='tc') hoặc 20 Đạo Căn (which='lc') kèm trạng thái + cộng hưởng. */
function catalog(which, row) {
  const p = T.profile(row); const fields = [];
  if (which === 'tc') {
    const list = T.VARIANTS.filter((v) => !v.legacy);
    const lines = list.map((v) => { const c = T.checkCond(row, v.cond); const have = p.tc.variantId === v.id;
      const tag = have ? '✅ Đang có' : c.ok ? '🔓 Đủ điều kiện' : `🔒 thiếu: ${c.lines.filter((l) => !l.ok).map((l) => l.text.replace(/^❌ /, '').replace(/\*\*/g, '').split(' (hiện')[0]).slice(0, 2).join('; ')}`;
      return `${T.D225.RARITY[v.rarity].icon} **${v.name}** _(${v.role})_ — ${tag}`; });
    fields.push(...chunkFields('🧬 20 Thể Chất Biến Dị', lines));
    fields.push({ name: 'ℹ️ Cách nhận', value: `Thức tỉnh Thể Chất đến **Viên Mãn**, rồi \`/thechat tienhoa\` (có thể điền \`muc_tieu\` để định hướng ×${require('../../game/talentOps').TARGET_WEIGHT} xác suất). Người đã có Biến Dị cổ điển có thể **chuyển hóa** sang biến dị mới (chi phí ×${require('../../game/talentOps').UPGRADE_MULT}). Xem điều kiện chi tiết: \`/thechat chitiet muc_tieu:<tên>\`.`, inline: false });
  } else {
    const lines = T.DAO_CAN.map((d) => { const c = T.checkDao(row, d.id);
      const tag = c.owned ? '✅ Đã khai mở' : c.ok ? '🔓 Đủ điều kiện' : `🔒 thiếu: ${c.lines.filter((l) => !l.ok).map((l) => l.text.replace(/^❌ /, '').replace(/\*\*/g, '').split(' (hiện')[0]).slice(0, 2).join('; ')}`;
      return `${T.D225.DAO_ICON[d.grade]} **${d.name}** — ${tag}`; });
    fields.push(...chunkFields(`🌌 20 Đạo Căn (đang có ${p.lc.dao.length}/${T.DAO_MAX})`, lines));
    fields.push({ name: 'ℹ️ Cách nhận', value: 'Đạo Căn là **nhánh tiến hóa thêm** của Linh Căn (không đổi phẩm cấp/hành gốc). Dùng `/linhcan daocan muc_tieu:<tên>`; xem điều kiện & hiệu ứng: `/linhcan chitiet muc_tieu:<tên>`. Thất bại: mất Linh Thạch + nửa Thiên Bảo, giữ Truyền Thừa, tăng vận may.', inline: false });
  }
  fields.push(...resonanceFields(row, { all: true }));
  return createEmbed({ cat: 'nhanvat', header: which === 'tc' ? 'DANH MỤC BIẾN DỊ' : 'DANH MỤC ĐẠO CĂN', status: which === 'tc' ? T.shortTheChat(row) : T.shortLinhCan(row), color: which === 'tc' ? COLORS.INFO : COLORS.CULTIVATION, description: '✅ đang có · 🔓 đủ điều kiện · 🔒 còn thiếu điều kiện. Hiệu ứng luôn bị chặn trần chung (CAPS).', fields });
}
/** Chi tiết 1 Biến Dị / Đạo Căn: mô tả, hiệu ứng, điều kiện (đạt/thiếu), chi phí, tỉ lệ. */
function detail(which, row, target) {
  const TO = require('../../game/talentOps'); const p = T.profile(row);
  if (!target) return createEmbed({ cat: 'nhanvat', header: which === 'tc' ? 'THỂ CHẤT' : 'LINH CĂN', status: 'Không tìm thấy', color: COLORS.SYSTEM, description: 'Không có mục tiêu này. Dùng `danhmuc` để xem danh sách.' });
  const fields = [{ name: '⚙️ Hiệu ứng thực tế', value: fx(target.fx), inline: false }];
  if (which === 'tc') {
    const c = T.checkCond(row, target.cond); const pool = T.eligibleVariants(row); const tot = pool.reduce((a, v) => a + v.weight, 0);
    fields.push({ name: '📋 Điều kiện mở khóa', value: clip(c.lines.map((l) => l.text).join('\n')), inline: false });
    fields.push({ name: '🎲 Độ hiếm', value: `${T.D225.RARITY[target.rarity].icon} **${T.D225.RARITY[target.rarity].name}** — trọng số ${target.weight} (người chơi hiện đủ điều kiện: ${c.ok ? `${Math.round((target.weight / tot) * 1000) / 10}% khi không định hướng` : 'chưa đủ điều kiện nên chưa thể ra'}).`, inline: false });
    const cost = TO.evolveCost(!!(p.tc.variantId && T.variantById(p.tc.variantId).legacy));
    fields.push({ name: '💰 Chi phí Biến Dị', value: `${fmt(cost.thach)} Linh Thạch · ${cost.bao} Thiên Bảo Thể Chất · ${cost.truyen} Truyền Thừa (thất bại: mất Linh Thạch + nửa Thiên Bảo, giữ Truyền Thừa). Đòi hỏi Thể Chất **Viên Mãn**.`, inline: false });
    return createEmbed({ cat: 'nhanvat', header: 'BIẾN DỊ THỂ CHẤT', status: target.name, color: COLORS.INFO, description: `**${target.role}** — ${target.desc}`, fields });
  }
  const chk = T.checkDao(row, target.id); const c = T.DAO_COST[target.grade];
  fields.push({ name: '📋 Điều kiện khai mở', value: clip(chk.lines.map((l) => l.text).join('\n')), inline: false });
  fields.push({ name: '💰 Chi phí', value: `${fmt(c.thach)} Linh Thạch · ${c.bao} Thiên Bảo Linh Căn · ${c.truyen} Truyền Thừa · tỉ lệ gốc **${Math.round(c.rate * 100)}%** (+${Math.round(c.pityStep * 100)}%/lần thất bại, tối đa ${Math.round(c.pityCap * 100)}%). Hiệu ứng nhân theo độ tinh khiết (×${f3(T.purityScale(p.lc.purity))}).`, inline: false });
  if (target.conflict.length) fields.push({ name: '⚠️ Xung đột', value: target.conflict.map((x) => T.DAO_BY_ID[x].name).join(', '), inline: false });
  const used = T.RESONANCES.filter((r) => r.parts && (r.parts.dao || []).includes(target.id));
  if (used.length) fields.push({ name: `${E.conghuong} Thành phần cộng hưởng`, value: used.map((r) => `**${r.name}** — ${r.cond}`).join('\n'), inline: false });
  return createEmbed({ cat: 'nhanvat', header: 'ĐẠO CĂN', status: target.name, color: COLORS.CULTIVATION, description: `${T.D225.DAO_ICON[target.grade]} Hạng ${target.grade} — ${target.desc}`, fields });
}

/** Kết quả một thao tác (thức tỉnh / tiến hóa / đổi) kèm hồ sơ mới. */
function result(which, r, row) {
  const color = r.ok && r.success !== false ? COLORS.SUCCESS : (r.ok ? COLORS.DANGER : COLORS.SYSTEM);
  const head = createEmbed({ cat: 'nhanvat', header: which === 'tc' ? 'THỂ CHẤT' : 'LINH CĂN', status: r.ok ? (r.success === false ? 'Thất bại' : 'Thành công') : 'Chưa thực hiện được', color, description: r.msg });
  if (!r.ok) return [head];
  const fresh = r.row || row;
  return [head, which === 'tc' ? theChat(fresh) : linhCan(fresh)];
}

module.exports = { theChat, linhCan, result, catalog, detail, resolveTarget };
