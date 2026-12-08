'use strict';
/** Mẫu Đột phá (spec §3.3 + §3.2): thành công · thất bại · tẩu hỏa nhập ma · bị áp chế · chưa đủ điều kiện. */
const R = require('../../game/realm');
const { createEmbed } = require('../components/baseEmbed');
const { COLORS } = require('../theme/colors');
const N = require('../notifications');
const { E } = require('../emojis');
const { safe } = require('../format');
const path = require('path');
const fs = require('fs');
const { AttachmentBuilder } = require('discord.js');

const BANNER_DIR = path.join(__dirname, '..', '..', '..', 'assets', 'breakthrough');


/** ảnh banner theo nhóm cảnh giới (chỉ khi đột phá ĐẠI cảnh giới). Thiếu file → bỏ qua ảnh, không ảnh hưởng kết quả. */
function bannerFor(d) {
  try {
    if (!(d && d.plan && d.plan.major)) return null;
    for (const ext of ['gif', 'png']) {   // có bản động (.gif) thì ưu tiên, không thì dùng ảnh tĩnh (.png)
      const f = path.join(BANNER_DIR, `bt_${d.plan.groupNew.banner}.${ext}`);
      if (fs.existsSync(f)) return { file: f, name: `bt_${d.plan.groupNew.banner}.${ext}` };
    }
    return null;
  } catch (_) { return null; }
}
/** Payload gửi cho người chơi: { embeds, files? }. */
function payload(d) {
  const out = { embeds: [result(d)] }; const bn = d.kind === 'success' ? bannerFor(d) : null;
  if (bn) out.files = [new AttachmentBuilder(bn.file, { name: bn.name })];
  return out;
}

/** d: kết quả từ dotpha.dotphaR */
function result(d) {
  const from = R.realmDisplay(d.before.realm_index, d.before.stage_index);
  const to = R.realmDisplay(d.after.realm_index, d.after.stage_index);
  const body = String(safe(d.text, ''));
  switch (d.kind) {
    case 'success': {
      // nhóm cảnh giới quyết định màu + ảnh; thông báo thành công RIÊNG cho đại cảnh giới / cột mốc.
      const pl = d.plan; const grp = pl && pl.major ? pl.groupNew : null;
      const ms = pl && pl.milestone;
      const emb = createEmbed({
        cat: 'dotpha', status: ms ? `Cột mốc ${ms}` : d.major ? 'Đột phá đại cảnh giới' : 'Đột phá thành công', title: ms ? `✦ ${ms.toUpperCase()} — Thiên Địa Chấn Động ✦` : d.major ? 'Đại Cảnh Giới Đột Phá' : 'Cảnh Giới Đột Phá',
        color: grp ? grp.color : COLORS.SUCCESS, description: body,
        fields: d.report ? [] : [{ name: 'Cảnh giới hiện tại', value: `**${from}**`, inline: true }, { name: 'Cảnh giới tiếp theo', value: `**${to}**`, inline: true }],
      });
      const bn = bannerFor(d);
      if (bn && typeof emb.setImage === 'function') emb.setImage(`attachment://${bn.name}`);
      return emb;
    }
    case 'fail':
      return createEmbed({
        cat: 'dotpha', status: d.kiepFail ? 'Tẩu hỏa nhập ma' : 'Đột phá thất bại', title: d.kiepFail ? 'Thiên Kiếp Giáng Xuống' : 'Bình Cảnh Chưa Phá', color: COLORS.DANGER, description: body,
        fields: [{ name: 'Cảnh giới hiện tại', value: `**${from}**`, inline: true }],
      });
    case 'suppressed':
      return createEmbed({ cat: 'dotpha', status: 'Bị thiên địa áp chế', title: 'Đột Phá Bị Áp Chế', color: COLORS.WARNING, description: body });
    case 'cooldown': return N.cooldown(body.replace(/^⏳\s*/, ''));
    default: return createEmbed({ cat: 'dotpha', status: 'Chưa thể đột phá', title: 'Điều Kiện Chưa Đủ', color: COLORS.INFO, description: body.replace(/^(?:❌|♾️|🌪️)\s*/u, '') });
  }
}

/** Danh sách điều kiện (✓/✕) hiển thị ở tab Cảnh giới của nhân vật. */
function checklist(row) {
  const required = R.tuViRequiredFor(row);
  const nxt = R.nextStage(row.realm_index, row.stage_index);
  const line = (ok, text) => `${ok ? E.xacnhan : E.tuchoi} ${text}`;
  return [
    line(row.tu_vi >= required, 'Tu vi đạt yêu cầu'),
    line(!!nxt, nxt ? 'Còn cảnh giới phía trên' : 'Đã đạt cảnh giới cao nhất hiện tại (Siêu Thoát Viên Mãn)'),
    line(!(row.last_dotpha_fail && (Date.now() / 1000 - row.last_dotpha_fail) < 600), 'Không còn bị khóa dưỡng thương'),
  ].join('\n');
}
module.exports = { result, checklist, payload, bannerFor };
