'use strict';
/**
 * Xử lý nút TĨNH `soul|<act>|<uid>|<arg>` của Đoạt Xá · Trùng Sinh. KHÔNG chứa logic: chỉ gọi game/soulLifecycle.js rồi dựng lại giao diện.
 * Mọi nút chỉ chủ phiên bấm được. Trạng thái nằm trong DB nên bấm lại sau khi bot khởi động lại vẫn đúng; bấm trùng → hàm lõi tự chống (chỉ 1 lần thắng).
 */
const { MessageFlags } = require('discord.js');
const { registerStatic, safeReply } = require('./kit');
const L = require('../game/soulLifecycle');
const Soul = require('../game/soul');
const TPL = require('./templates/soul');

const EPH = MessageFlags.Ephemeral;
const deny = (i, msg) => safeReply(i, { content: msg, flags: EPH });
const upd = (i, v) => (i.deferred || i.replied ? i.editReply(v) : i.update(v));

function questScreen(uid, note = '') {
  const ov = L.overview(uid); if (!ov.ok) return TPL.resultView(uid, ov.msg, false);
  const v = ov.quest && ov.quest.quest_type === 'rebirth' ? TPL.rebirthView(uid, L.rebirthStatus(uid), ov) : TPL.questView(uid, ov, note);
  if (note && v.content === '') v.content = ov.quest && ov.quest.quest_type === 'rebirth' ? note : '';
  return v;
}
const profileScreen = (uid) => { const ov = L.overview(uid); return ov.ok ? TPL.profileView(uid, ov) : TPL.resultView(uid, ov.msg, false); };

async function handle(i, parts) {
  const [act, uid, a, b] = parts;
  if (String(i.user.id) !== String(uid)) return deny(i, '❌ Đây không phải bảng Linh Hồn của bạn — gõ `?doatxa` để mở bảng riêng.');
  if (act !== 'ov' && require('../game/maintenance').isOn()) return deny(i, '🛠️ Bot đang bảo trì — chưa thể thao tác Linh Hồn lúc này (dữ liệu không mất).');
  if (act === 'ov') return upd(i, profileScreen(uid));
  if (act === 'cat') { const c = L.catalog(uid); if (!c.ok) return deny(i, c.msg); return upd(i, TPL.catalogView(uid, c, Number(a) || 0)); }
  if (act === 'pv') { const pv = L.previewBody(uid, a); if (!pv.ok) return deny(i, pv.msg); return upd(i, TPL.previewView(uid, pv)); }
  if (act === 'go') { const r = L.startPossession(uid, a); if (!r.ok) return deny(i, r.msg); return upd(i, questScreen(uid, r.msg)); }
  if (act === 'next') {
    const r = L.continueQuest(uid); if (!r.ok && !r.eval && !r.quest) return deny(i, r.msg);
    return upd(i, questScreen(uid, r.msg));
  }
  if (act === 'fuse') {
    const q = require('../game/soulQuest').activeOf(uid, 'possession'); if (!q) return deny(i, '❌ Không có nhiệm vụ Đoạt Xá đang chạy.');
    if (a === '1') { const pv = L.previewBody(uid, q.progress.body_id); if (!pv.ok) return deny(i, pv.msg); return upd(i, TPL.fusionConfirmView(uid, pv)); }
    const r = L.confirmFusion(uid); return upd(i, TPL.resultView(uid, r.msg, r.ok));
  }
  if (act === 'cancel') { const r = L.cancelQuest(uid); return upd(i, TPL.resultView(uid, r.msg, r.ok)); }
  if (act === 'back') { const r = L.returnNative(uid); return upd(i, TPL.resultView(uid, r.msg, r.ok)); }
  if (act === 'adapt') { const r = L.finishAdaptation(uid); return upd(i, TPL.resultView(uid, r.msg, r.ok)); }
  if (act === 'of') {   // a = offerId, b = acc|dec|cfm|cx
    let r;
    if (b === 'acc') r = L.acceptOffer(uid, a); else if (b === 'dec') r = L.declineOffer(uid, a); else if (b === 'cfm') r = L.confirmOffer(uid, a); else if (b === 'cx') r = L.cancelOffer(uid, a); else return;
    if (b === 'acc' && r.ok) return upd(i, questScreen(uid, r.msg));
    return upd(i, TPL.resultView(uid, r.msg, r.ok));
  }
  if (act === 'plx') {   // a = 1: xem xác nhận · 2: gửi báo trước
    const PL = require('../game/soulPlunder'); const q = require('../game/soulQuest').activeOf(uid, 'possession');
    if (!q || q.progress.mode !== 'plunder') return deny(i, '❌ Không có nhiệm vụ Đoạt Xá người chơi đang chạy.');
    if (a === '1') return upd(i, TPL.plunderConfirmView(uid, q.progress.target_id));
    const r = PL.confirmPlunder(uid); return upd(i, TPL.resultView(uid, r.msg, r.ok));
  }
  if (act === 'plr') { const r = require('../game/soulPlunder').refuse(uid, a); return upd(i, TPL.resultView(uid, r.msg, r.ok)); }
  if (act === 'rb') {
    if (a === 'view') { const st = L.rebirthStatus(uid); if (!st.ok) return deny(i, st.msg); return upd(i, TPL.rebirthView(uid, st, L.overview(uid))); }
    if (a === 'start') { const r = L.startRebirth(uid); if (!r.ok) return deny(i, r.msg); return upd(i, questScreen(uid, r.msg)); }
    if (String(a).startsWith('pk:')) { const r = L.chooseVanTam(uid, String(a).slice(3)); if (!r.ok) return deny(i, r.msg); return upd(i, questScreen(uid, r.msg)); }
    if (String(a).startsWith('ok:')) { const r = L.confirmRebirth(uid, Number(String(a).slice(3))); return upd(i, TPL.resultView(uid, r.msg, r.ok)); }
  }
}
registerStatic('soul', handle);
module.exports = { handle, questScreen, profileScreen };
