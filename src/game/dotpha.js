'use strict';
/** do_dotpha + Cửu Lôi Kiếp — port 1:1 */
const K = require('./constants');
const BAL = require('./balance');
const CD = require('./cooldowns');
const R = require('./realm');
const Cu = require('./cultivator');
const T = require('./talent');
const TO = require('./talentOps');
const F = require('./format');
const { E } = require('./emoji');
const X17 = require('./fx17');
const BT = require('./breakthrough227');
const D = require('../db');
const { now, int, random, randUniform, fmtNum } = require('../util');

function resolveCuuLoiKiep(userId, row) {
  const phuCol = R.phuCol(row.world_tier);
  const phuAvailable = row[phuCol];
  let phuUsed = 0;
  const maxHp = Cu.effectiveMaxHp(row);
  let curHp = Cu.syncHpRegen(userId, row);
  const fx = T.bundle(row);   // Linh Căn Lôi / Thể Chất hộ thể giảm sát thương & tăng né Lôi Kiếp (đã chặn trần)
  const fx17 = X17.get(row);   // Đan Độ Kiếp (giảm sát thương kiếp, tiêu 1 lượt) · Ngưng Thần Đan (Ngộ Tính tạm thời) · trang bị
  if (X17.activeBuff(userId, 'do_kiep')) X17.consume(userId, 'do_kiep');
  const dodgeRate = Math.min(0.88, K.CUULOIKIEP_DODGE_BASE + (row.ngo_tinh + fx17.ngo) * 0.01) + fx.kiepDodge;
  const log = [];
  for (let i = 1; i <= K.CUULOIKIEP_SO_DAO; i++) {
    if (phuAvailable > phuUsed) {
      phuUsed++;
      log.push(`⚡ Đạo lôi ${i}/9: dùng 1 ${R.linhphuLabel(row)} đỡ trọn — an toàn.`);
      continue;
    }
    if (random() < dodgeRate) { log.push(`⚡ Đạo lôi ${i}/9: tự thân chống đỡ thành công, không hề hấn gì.`); continue; }
    const dmg = int(maxHp * randUniform(K.CUULOIKIEP_DMG_PCT_MIN, K.CUULOIKIEP_DMG_PCT_MAX) * Math.max(0.2, 1 - fx.kiepDmg - fx17.kiep - fx17.dr));
    curHp -= dmg;
    log.push(`💥 Đạo lôi ${i}/9: trúng đòn, mất ${fmtNum(dmg)} Sinh Mệnh (còn ${fmtNum(Math.max(curHp, 0))}/${fmtNum(maxHp)}).`);
    if (curHp <= 0) {
      log.push('☠️ Sinh Mệnh cạn kiệt giữa Cửu Lôi Kiếp — ĐỘT PHÁ THẤT BẠI!');
      Cu.updateCultivator(userId, { [phuCol]: row[phuCol] - phuUsed, cur_hp: 1 });
      return [false, log.join('\n'), phuUsed];
    }
  }
  Cu.updateCultivator(userId, { [phuCol]: row[phuCol] - phuUsed, cur_hp: Math.max(1, curHp) });
  return [true, log.join('\n'), phuUsed];
}

/** Lõi đột phá: trả chuỗi (không đổi cảnh giới) hoặc { text, report, plan, achs } khi THÀNH CÔNG. */
function runDotpha(userId) {
  const row = Cu.getCultivator(userId);
  if (Cu.ngusuyActive(row)) {
    const idx = Math.min(row.ngusuy_stage, K.NGUSUY_STAGES.length - 1);
    return `🌪️ Đang chịu **${K.NGUSUY_STAGES[idx].name}** (Thiên Nhân Ngũ Suy) — không thể Đột Phá lúc này. Hãy vượt qua từng giai đoạn trước (\`/thiennhanngusuy\`).`;
  }
  const t = now();
  const remainFail = CD.COOLDOWN_DOTPHA_FAIL - (t - row.last_dotpha_fail);
  if (remainFail > 0) {
    return `⏳ Vừa đột phá thất bại, cần dưỡng thương thêm **${F.fmtTime(remainFail)}** mới thử lại được.\n${E.phagioidan} Dùng nút **Dùng Đan Dược** để cắn Đan Dược Phá Giới, bỏ tối đa 5 phút mỗi viên.`;
  }
  const realmIdx = row.realm_index; const stageIdx = row.stage_index;
  const nxt = R.nextStage(realmIdx, stageIdx);
  // Siêu Thoát Viên Mãn là đỉnh cao nhất hiện tại — kiểm tra TRƯỚC điều kiện tu vi để báo đúng lý do.
  if (nxt === null) return `♾️ Bạn đã đạt đến **${R.realmDisplay(K.MAX_REALM_IDX, K.totalStageCount(K.MAX_REALM_IDX) - 1, true)}** — cảnh giới cao nhất hiện tại, không thể đột phá thêm!`;
  // Đoạt Xá: cảnh giới hiệu lực bị giới hạn bởi thân thể hiện tại — không đột phá vượt trần (chưa dùng tính năng = không chặn). Không tốn gì.
  try { const sb = require('./soul').breakthroughBlock(row, nxt); if (sb) return sb; } catch (e) { /* tính năng Linh Hồn lỗi/chưa có bảng: bỏ qua */ }
  // từ Chân Tiên trở lên (kể cả bước VÀO Chân Tiên) BẮT BUỘC đã vượt Thiên Nhân Ngũ Suy và Phi Thăng Tiên Giới — kiểm tra TRƯỚC tu vi để không tốn gì.
  if ((realmIdx >= K.TIEN_START_IDX || nxt[0] >= K.TIEN_START_IDX) && !require('./ascension').tienUnlocked(row)) return require('./ascension').tienGateMsg(row, `Đột phá lên **${R.realmDisplay(nxt[0], nxt[1], true)}**`);
  // Chuẩn Tiên Đế Viên Mãn → Tiên Đế BẮT BUỘC qua Chứng Đạo Đại Kiếp (12 đạo lôi) — không đột phá thường được nữa.
  if (realmIdx === require('./chungdao19').GATE_REALM && stageIdx === require('./chungdao19').GATE_STAGE) {
    return `👑 **${R.realmDisplay(realmIdx, stageIdx, true)}** là cửa ải cuối trước **Tiên Đế**: phải vượt **Chứng Đạo Đại Kiếp** (12 đạo Đế Kiếp) — dùng \`/chungdao\` để xem điều kiện và bắt đầu.`;
  }
  const required = R.tuViRequiredFor(row, realmIdx, stageIdx, row.world_tier);
  if (row.tu_vi < required) return `❌ Chưa đủ tu vi để đột phá (cần ${required}, hiện có ${row.tu_vi}).`;

  const fxd = X17.get(row);   // trang bị / Phá Cảnh Đan / Hộ Mạch Đan / Ngưng Thần Đan
  let rate = K.BASE_BREAKTHROUGH_RATE - realmIdx * 0.005 + (row.ngo_tinh + fxd.ngo) * 0.01 + row.khi_van * 0.005;
  const fxb = T.bundle(row);
  // Thể Chất/Linh Căn: +bt (tối đa +8%) và độ tinh khiết ±2% — vẫn chặn trần 97%
  rate = Math.max(0.15, Math.min(0.97, rate + fxb.bt + fxd.bt + ((T.profile(row).lc.purity - 50) / 50) * 0.02));
  const keep = Math.min(0.98, 0.85 + fxb.failKeep + fxd.failKeep);
  const lockT = t - CD.COOLDOWN_DOTPHA_FAIL * fxd.lockCut;     // Hộ Mạch Đan / Hộ Tâm Kính: rút ngắn thời gian khoá khi hỏng
  if (X17.activeBuff(userId, 'pha_canh')) X17.consume(userId, 'pha_canh');     // giữ lại tu vi khi thất bại (mặc định 85%, tối đa 95%)
  if (realmIdx === K.DOKIEP_REALM_IDX) rate = Math.max(0.15, Math.min(0.75, rate - 0.10));

  if (random() < rate) {
    const [newRealm, newStage] = nxt;
    if (row.world_tier === 0 && newRealm > K.HOATHAN_REALM_IDX) {
      Cu.updateCultivator(userId, { tu_vi: row.tu_vi - required, realm_index: K.HOATHAN_REALM_IDX, stage_index: K.HOATHAN_VIENMAN_STAGE });
      return `🌀 ĐỘT PHÁ THÀNH CÔNG nhưng bị **ÁP CHẾ** đè trở lại **${R.realmDisplay(K.HOATHAN_REALM_IDX, K.HOATHAN_VIENMAN_STAGE)}**!\nCảnh giới trên Hóa Thần Viên Mãn chỉ dành cho người đã **Phi Thăng** thật sự — dùng \`/dieukienphithang\` để xem điều kiện rồi \`/phithang\` khi đã đủ.`;
    }
    // chỉ số cộng khi đột phá do MỘT nơi tính (game/breakthrough227.js): tiểu = % chỉ số hiện có (sàn tuyệt đối) × thể chất × thế giới;
    // đại cảnh giới = tiểu (đúng 1 lần) + nền tảng đại cảnh giới mới + thưởng Lực Chiến theo nhóm — KHÔNG cộng chồng stageGain.
    const pl = BT.plan(row, [realmIdx, stageIdx], [newRealm, newStage], 'dotpha');
    const isMajor = newRealm > realmIdx;
    let kiepLog = ''; let flatLc = 0; let dropNote = '';
    if (isMajor) {
      const [passed, log, phuUsed] = resolveCuuLoiKiep(userId, row);
      kiepLog = `\n${E.thienkiep} **CỬU LÔI KIẾP** (${phuUsed}/9 đạo dùng ${R.linhphuLabel(row)}):\n${log}`;
      if (!passed) {
        Cu.updateCultivator(userId, { tu_vi: int(row.tu_vi * keep), last_dotpha_fail: now() - CD.COOLDOWN_DOTPHA_FAIL * fxd.lockCut });
        if (X17.activeBuff(userId, 'ho_mach')) X17.consume(userId, 'ho_mach');
        try { require('./btstats227').recordFail(userId, true); } catch (_) { /* thống kê không được làm hỏng đột phá */ }
        return `${kiepLog}\n💥 KHÔNG VƯỢT QUA ĐƯỢC CỬU LÔI KIẾP — đột phá **${K.REALMS[newRealm].name}** thất bại, trọng thương phải dưỡng thương **${F.fmtTime(CD.COOLDOWN_DOTPHA_FAIL)}** (dùng ${E.phagioidan} Đan Dược Phá Giới ở nút **Dùng Đan Dược** để bỏ bớt, tối đa 5 phút/viên).`;
      }
    }
    let achs = [];
    let report = null;
    D.transaction(() => {
      if (isMajor && newRealm === K.DOKIEP_REALM_IDX) {
        Cu.updateCultivator(userId, { ruong_bonus_lucchien: (row.ruong_bonus_lucchien || 0) + K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS });
        flatLc = K.DOKIEP_BREAKTHROUGH_LUC_CHIEN_BONUS;
      }
      const upd = { tu_vi: row.tu_vi - required, realm_index: newRealm, stage_index: newStage, ...BT.patchFor(row, pl) };
      if (isMajor) {
        // _cp_scale(row) * (hp + hp_gain) + ruong_bonus_hp — tính trực tiếp, như bản Python
        const scale = Cu.hpScale({ ...row, hp: upd.hp });
        upd.cur_hp = int(upd.hp * scale) + int(row.ruong_bonus_hp || 0);
        upd.last_hp_regen = now();
      }
      Object.assign(upd, TO.progFields(row, { tc: isMajor ? 5 : 1 }));   // tiến độ tích lũy Thể Chất (+1 / +5 khi đại cảnh giới)
      Cu.updateCultivator(userId, upd);
      if (isMajor) dropNote = TO.rollDrops(userId, 'majorBreak', TO.lootMultOf(row));
      report = BT.report(row, Cu.getCultivator(userId), pl);     // số liệu THẬT trước/sau (stat21.snapshot)
      try { achs = require('./btstats227').record(userId, isMajor ? 'major' : 'minor', [realmIdx, stageIdx], [newRealm, newStage], row.world_tier, report, pl.pct); } catch (e) { console.error('⚠️ không ghi được thống kê đột phá:', e.message); }
    });
    const heal = isMajor ? '\n💚 Vượt qua Cửu Đại Lôi Kiếp — Sinh Mệnh được hồi ĐẦY hoàn toàn!' : '';
    let fixNote = '';
    if (['hp', 'atk', 'def', 'spd'].some((k) => report.gain[k] === 0)) {   // có chỉ số +0 → tự bù ngay (nếu còn chỗ dưới trần), im lặng khi không cần
      const AC = require('./autocap227'); const cp = AC.compensateNow(userId); const rb = AC.rebuildNow(userId);
      if (cp) { const t = cp.plan.total; fixNote = `\n🛠️ **Tự bù chỉ số** cho lần đột phá bị +0: ❤️ +${fmtNum(t.hp)} · ⚔️ +${fmtNum(t.atk)} · 🛡️ +${fmtNum(t.def)} · ⚡ +${fmtNum(t.spd)}`; }
      if (rb) { const n = rb.plan.need; fixNote += `\n🏗️ **Dựng lại theo cảnh giới** (chỉ số gốc thấp hơn chuẩn): ❤️ +${fmtNum(n.hp)} · ⚔️ +${fmtNum(n.atk)} · 🛡️ +${fmtNum(n.def)} · ⚡ +${fmtNum(n.spd)}`; }
    }
    const text = `${BT.successText(report, { achs, flatLc })}${fixNote}${dropNote}${kiepLog}${heal}`;
    return { text, report, plan: pl, achs };
  }
  Cu.updateCultivator(userId, { tu_vi: int(row.tu_vi * keep), ngo_tinh: row.ngo_tinh + 1, last_dotpha_fail: lockT });
  try { require('./btstats227').recordFail(userId, false); } catch (_) { /* thống kê không được làm hỏng đột phá */ }
  if (X17.activeBuff(userId, 'ho_mach')) X17.consume(userId, 'ho_mach');
  return `💢 Đột phá thất bại, tổn thất tu vi nhưng nhận thêm 1 Độ Lĩnh Ngộ (tỉ lệ lần sau tăng).\n⏳ Bị khóa Đột Phá **20 phút** để dưỡng thương — dùng ${E.phagioidan} Đan Dược Phá Giới (nút **Dùng Đan Dược**) để bỏ bớt thời gian chờ, mỗi viên bỏ tối đa 5 phút.`;
}

/** Tương thích: trả CHUỖI như trước v22.7 (mọi chỗ cũ gọi doDotpha vẫn chạy). */
function doDotpha(userId) { const r = runDotpha(userId); return typeof r === 'string' ? r : r.text; }

/** Đột phá có cấu trúc: gọi doDotpha rồi so sánh trước/sau để UI v7 chọn đúng mẫu (thành công/thất bại/tẩu hỏa nhập ma...). */
function dotphaR(userId) {
  const before = Cu.getCultivator(userId);
  const res = runDotpha(userId); const text = typeof res === 'string' ? res : res.text;
  const after = Cu.getCultivator(userId);
  const changed = after.realm_index !== before.realm_index || after.stage_index !== before.stage_index;
  let kind;
  if (changed) kind = 'success';
  else if (/^⏳/.test(text)) kind = 'cooldown';
  else if (/ÁP CHẾ/.test(text)) kind = 'suppressed';
  else if (/THẤT BẠI|KHÔNG VƯỢT QUA|^💢/.test(text)) kind = 'fail';
  else kind = 'blocked';
  return { kind, text, before, after, report: typeof res === 'string' ? null : res.report, plan: typeof res === 'string' ? null : res.plan, achs: typeof res === 'string' ? [] : res.achs, major: after.realm_index > before.realm_index, kiepFail: kind === 'fail' && /CỬU LÔI KIẾP/.test(text) };
}

module.exports = { doDotpha, dotphaR, resolveCuuLoiKiep };
