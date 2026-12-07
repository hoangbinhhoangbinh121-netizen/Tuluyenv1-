'use strict';
/** Xử lý nút/menu TĨNH `npc|<act>|<uid>|<số NPC>|<arg>` của Đạo Hữu NPC. KHÔNG chứa logic: gọi game/daohuuNpc.js rồi dựng lại giao diện. Chỉ chủ phiên bấm được. */
const { MessageFlags } = require('discord.js');
const { registerStatic, registerStaticModal, showStaticModal, safeReply } = require('./kit');
const N = require('../game/daohuuNpc');
const TPL = require('./templates/npcFriend');

const EPH = MessageFlags.Ephemeral;
const deny = (i, msg) => safeReply(i, { content: msg, flags: EPH });
const upd = (i, v) => (i.deferred || i.replied ? i.editReply(v) : i.update(v));

const listScreen = (uid) => TPL.listView(uid, N.listFor(uid));
function detailScreen(uid, num, note = '') { const d = N.detail(uid, num); return d.ok ? TPL.detailView(uid, d, note) : TPL.resultView(d.msg); }
function shopScreen(uid, num, note = '') { const s = N.shopView(uid, num); return s.ok ? TPL.shopView(uid, s, note) : TPL.resultView(s.msg); }

async function handle(i, parts) {
  const [act, uid, num, arg] = parts;
  if (String(i.user.id) !== String(uid)) return deny(i, '❌ Đây không phải bảng đạo hữu của bạn — gõ `?daohuu` để mở bảng riêng.');
  if (require('../game/maintenance').isOn()) return deny(i, '🛠️ Bot đang bảo trì — chưa thể tương tác lúc này (dữ liệu không mất).');
  if (act === 'sel') { const n = i.values && i.values[0]; return upd(i, detailScreen(uid, n)); }
  if (act === 'ls') return upd(i, listScreen(uid));
  if (act === 'v') return upd(i, detailScreen(uid, num));
  if (act === 'sh') return upd(i, shopScreen(uid, num));
  if (act === 'tc' || act === 'ld' || act === 'ts' || act === 'kb' || act === 'hb') {
    const r = act === 'tc' ? N.tuCung(uid, num) : act === 'ld' ? N.luanDao(uid, num) : act === 'ts' ? N.thuSuc(uid, num) : act === 'kb' ? N.ketBan(uid, num) : N.huyBan(uid, num);
    return upd(i, detailScreen(uid, num, r.msg));
  }
  if (act === 'chat') return showStaticModal(i, { customId: `npc|chat|${uid}|${num}`, title: 'Trò chuyện với đạo hữu', fields: [{ id: 'msg', label: 'Bạn muốn nói gì?', placeholder: 'vd: cột sống là gì? / kể chuyện cười đi / hôm nay mệt quá', maxLength: 200 }] });
  if (act === 'by' || act === 'sl') {
    const sv = N.shopView(uid, num); if (!sv.ok) return upd(i, TPL.resultView(sv.msg));
    const it = sv.items[Number(arg)]; if (!it) return deny(i, '❌ Món này không còn trong danh sách.');
    const r = act === 'by' ? N.buy(uid, num, it.id, 1) : N.sell(uid, num, it.id, 1);
    return upd(i, shopScreen(uid, num, r.msg));
  }
}
registerStatic('npc', handle);
registerStaticModal('npc', async (i, parts, get) => {   // parts = ['chat', uid, số NPC]
  const [, uid, num] = parts;
  if (String(i.user.id) !== String(uid)) return deny(i, '❌ Đây không phải bảng đạo hữu của bạn — gõ `?daohuu` để mở bảng riêng.');
  if (require('../game/maintenance').isOn()) return deny(i, '🛠️ Bot đang bảo trì — chưa thể trò chuyện lúc này.');
  const r = N.talk(uid, num, get('msg'));
  const screen = detailScreen(uid, num, r.msg);
  if (r.ok && typeof i.isFromMessage === 'function' && i.isFromMessage()) return i.update(screen);
  return safeReply(i, { content: String(r.msg).slice(0, 1900), flags: EPH });
});
module.exports = { listScreen, detailScreen, shopScreen, handle };
