'use strict';
/** v22.7 — Giao diện thống kê đột phá: số lần, cảnh giới cao nhất từng đạt, thành tựu, lịch sử, hệ số nhóm. */
const { createEmbed } = require('./components/baseEmbed');
const { COLORS } = require('./theme/colors');
const BT = require('../game/breakthrough227');
const BS = require('../game/btstats227');
const R = require('../game/realm');
const { fmtNum } = require('../util');

const kindName = { minor: 'Tiểu', major: 'Đại', chungdao: 'Chứng Đạo' };

/** Dòng gọn "Đột phá kế tiếp dự kiến" (không ghi gì vào DB; tiểu cảnh giới → số chỉ số GỐC cộng thêm). */
function previewLine(row) {
  const nxt = R.nextStage(row.realm_index, row.stage_index); if (!nxt) return 'Đã đạt cảnh giới cao nhất hiện tại.';
  const pl = BT.plan(row, [row.realm_index, row.stage_index], nxt, row.realm_index === require('../game/chungdao19').GATE_REALM && nxt[0] > row.realm_index ? 'chungdao' : 'dotpha');
  const t = pl.total;
  return `${pl.major ? '👑 Đại cảnh giới' : 'Tiểu cảnh giới'} (${pl.group.name}): ❤️ +${fmtNum(t.hp)} · ⚔️ +${fmtNum(t.atk)} · 🛡️ +${fmtNum(t.def)} · ⚡ +${fmtNum(t.spd)} (chỉ số gốc, chưa nhân công pháp/thể chất)${pl.major ? `\n🔥 Thưởng Lực Chiến đại cảnh giới: +${Math.round(pl.pct * 100)}%` : ''}`;
}

/** Cảnh giới cao nhất từng đạt: lấy max(đã lưu, hiện tại) — người cũ chưa có bản ghi vẫn hiển thị đúng. */
function bestOf(row) {
  const s = BS.get(row.user_id); const cur = [row.realm_index, row.stage_index];
  const sv = [s.best_realm, s.best_stage];
  return (cur[0] * 1000 + cur[1]) >= (sv[0] * 1000 + sv[1]) ? cur : sv;
}

function statsEmbed(user, row) {
  const s = BS.get(row.user_id); const best = bestOf(row);
  const ach = BS.achOf(row.user_id); const hist = BS.history(row.user_id, 8);
  const grp = BT.groupOf(row.realm_index);
  const fields = [
    { name: '📊 Số lần đột phá', value: `Tiểu: **${fmtNum(s.minor_ok)}** · Đại: **${fmtNum(s.major_ok)}** · Chứng Đạo: **${fmtNum(s.chungdao_ok)}**\nThất bại: **${fmtNum(s.fail_cnt)}** (trong đó tẩu hỏa nhập ma: ${fmtNum(s.kiep_fail)})`, inline: false },
    { name: '🏔️ Cảnh giới cao nhất từng đạt', value: `**${R.realmDisplay(best[0], best[1], true)}**${s.best_at ? ` · <t:${s.best_at}:R>` : ''}`, inline: false },
    { name: '📈 Tổng chỉ số nhận từ đột phá (gồm công pháp/thể chất)', value: `❤️ ${fmtNum(s.hp_total)} · ⚔️ ${fmtNum(s.atk_total)} · 🛡️ ${fmtNum(s.def_total)} · ⚡ ${fmtNum(s.spd_total)} · 🔥 Lực Chiến ${fmtNum(s.lc_total)}`, inline: false },
    { name: `${grp.emoji} Hệ số nhóm ${grp.name}`, value: `Tiểu cảnh giới: +${(grp.tieuPct * 100).toFixed(1)}% chỉ số gốc/tầng · Đại cảnh giới: thưởng Lực Chiến +${Math.round(BT.majorPct(Math.min(row.realm_index + 1, 28)) * 100)}%`, inline: false },
    { name: '⏭️ Đột phá kế tiếp (dự kiến)', value: previewLine(row), inline: false },
    { name: `🏅 Thành tựu đột phá (${ach.length}/${BS.ACH.length})`, value: ach.length ? ach.slice(-12).map((a) => `• **${BS.ACH_BY_KEY[a.key].name}**`).join('\n') : 'Chưa có — hãy đột phá!', inline: false },
    { name: '🕘 Lịch sử gần đây', value: hist.length ? hist.map((h) => `\`${kindName[h.kind] || h.kind}\` ${R.realmDisplay(h.from_realm, h.from_stage, true)} → **${R.realmDisplay(h.to_realm, h.to_stage, true)}** · 🔥+${fmtNum(h.lc_gain)} <t:${h.ts}:R>`).join('\n') : 'Chưa có bản ghi.', inline: false },
  ];
  return createEmbed({ cat: 'dotpha', status: 'Thống kê đột phá', title: `Thống Kê Đột Phá — ${user && (user.displayName || user.username) || ''}`.trim(), color: grp.color || COLORS.INFO, fields });
}
module.exports = { statsEmbed, previewLine, bestOf };
