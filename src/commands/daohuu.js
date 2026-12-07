'use strict';
/** ?daohuu — Đạo Hữu NPC 🤖 (người tu luyện do bot điều khiển) · ?npc — admin · ?huongdandaohuu — hướng dẫn. Chỉ gõ bằng tiền tố ? hoặc ! (không thêm lệnh gạch chéo). */
const { EmbedBuilder } = require('discord.js');
const { defineCommand, isAdminApprover } = require('./framework');
const { View } = require('../ui/kit');
const N = require('../game/daohuuNpc');
const V = require('../ui/npcViews');   // đăng ký nút tĩnh `npc|…`
const TPL = require('../ui/templates/npcFriend');
const ST = require('../game/settings');
const { CFG } = require('../data/npcConfig');
const Dict = require('../data/genzDict');
const Talk = require('../game/npcTalk');

const words = (ctx) => (ctx.message ? ctx.message.content.trim().split(/\s+/).slice(1) : String((ctx.args && ctx.args.hanhdong) || '').trim().split(/\s+/).filter(Boolean));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const OPT = [{ name: 'hanhdong', type: 'string', required: false, description: 'Hành động (bỏ trống = xem danh sách)' }];
const guardMt = (ctx) => { if (require('../game/maintenance').isOn()) { ctx.send('🛠️ Bot đang bảo trì — chưa thể tương tác lúc này (dữ liệu không mất).'); return true; } return false; };
const withMsg = (view, msg) => ({ ...view, content: String(msg).slice(0, 1900) });

defineCommand({
  name: 'daohuu', description: 'Đạo Hữu NPC: ?daohuu [<số>|tucung|luandao|thusuc|ketban|huyban <số>|noi <số> <câu>|muaban <số>|mua|ban <số> <món> [số lượng]]', needsCultivator: true, prefixOnly: true, options: OPT,
  async run(ctx) {
    const ws = words(ctx); const sub = norm(ws[0] || 'ds'); const uid = String(ctx.user.id);
    if (!N.enabled()) return ctx.send('🤖 Đạo Hữu NPC đang tắt.');
    if (sub === 'ds' || sub === 'danhsach') return ctx.send(V.listScreen(uid));
    if (/^\d{1,3}$/.test(sub)) return ctx.send(V.detailScreen(uid, sub));
    if (sub === 'xem') return ctx.send(V.detailScreen(uid, ws[1]));
    if (guardMt(ctx)) return null;
    const act = { tucung: N.tuCung, luandao: N.luanDao, thusuc: N.thuSuc, ketban: N.ketBan, huyban: N.huyBan }[sub];
    if (act) {
      if (!ws[1]) return ctx.send(`❌ Dùng \`?daohuu ${sub} <số>\` (xem số ở \`?daohuu\`).`);
      const r = act(uid, ws[1]); return ctx.send(r.ok || !/^❌ Không tìm/.test(r.msg) ? withMsg(V.detailScreen(uid, ws[1]), r.msg) : r.msg);
    }
    if (sub === 'noi' || sub === 'chat' || sub === 'hoi' || sub === 'tamsu') {
      if (!ws[1]) return ctx.send('❌ Dùng `?daohuu noi <số> <câu muốn nói>`. Ví dụ: `?daohuu noi 3 cột sống là gì`, `?daohuu noi 3 kể chuyện cười đi`.');
      const r = N.talk(uid, ws[1], ws.slice(2).join(' ')); return ctx.send(r.ok ? withMsg(V.detailScreen(uid, ws[1]), r.msg) : r.msg);
    }
    if (sub === 'muaban' || sub === 'cuahang') { if (!ws[1]) return ctx.send('❌ Dùng `?daohuu muaban <số đạo hữu>`.'); return ctx.send(V.shopScreen(uid, ws[1])); }
    if (sub === 'mua' || sub === 'ban') {
      const sv = N.shopView(uid, ws[1]); if (!sv.ok) return ctx.send(sv.msg);
      const it = sv.items[Number(ws[2]) - 1]; if (!it) return ctx.send(`❌ Dùng \`?daohuu ${sub} <số đạo hữu> <số món 1-${sv.items.length}> [số lượng]\`.`);
      const r = sub === 'mua' ? N.buy(uid, ws[1], it.id, ws[3] || 1) : N.sell(uid, ws[1], it.id, ws[3] || 1);
      return ctx.send(withMsg(V.shopScreen(uid, ws[1]), r.msg));
    }
    return ctx.send('❌ Không hiểu. Dùng `?daohuu` (danh sách), `?daohuu <số>`, `tucung|luandao|thusuc|ketban|huyban <số>`, `noi <số> <câu>`, `muaban <số>`, `mua|ban <số> <món> [số lượng]`. Xem thêm `?huongdandaohuu`.');
  },
});

const fmtRow = (r) => `\`${String(r.idx + 1).padStart(2)}\` ${r.active ? '✅' : '💤'} ${r.name} — ${r.realm} (tu vi ${N.fmt(r.tuVi)}, ×${r.rate})`;
defineCommand({
  name: 'npc', description: 'Admin Đạo Hữu NPC: ?npc bat|tat|xem|so <n>|canggioi <n|khong>|lamlai xacnhan|cauhinh', needsCultivator: false, prefixOnly: true, admin: true, options: OPT,
  async run(ctx) {
    if (!isAdminApprover(ctx.user.id)) return ctx.send('❌ Chỉ Admin.');
    const ws = words(ctx); const sub = norm(ws[0] || 'xem');
    if (sub === 'bat') { N.setEnabled(true); const s = N.seed(); return ctx.send(`✅ Đã **bật** Đạo Hữu NPC — ${s.active} đạo hữu hoạt động (mới tạo ${s.created}).`); }
    if (sub === 'tat') { N.setEnabled(false); return ctx.send('⛔ Đã **tắt** Đạo Hữu NPC (ẩn khỏi bảng xếp hạng, ngừng tự tu luyện; dữ liệu giữ nguyên). Bật lại bằng `?npc bat`.'); }
    if (sub === 'so') { const n = Math.floor(Number(ws[1])); if (!Number.isFinite(n) || n < 0 || n > 60) return ctx.send('❌ Dùng `?npc so <0-60>`.'); ST.set('npc_count', String(n)); const s = N.enabled() ? N.seed() : { active: '—', created: 0 }; return ctx.send(`✅ Số đạo hữu = **${n}** (hoạt động ${s.active}, mới tạo ${s.created}). Bớt đi chỉ cho nghỉ (ẩn), tăng lại sẽ gọi về.`); }
    if (sub === 'canggioi' && norm(ws[1]) === 'khong') { ST.set('npc_max_realm', ''); return ctx.send('♾️ **Bỏ trần cảnh giới** — đạo hữu tự tu luyện không giới hạn (tự phi thăng ngầm khi tới ải; chỉ dừng trước ải Chứng Đạo). Đặt lại trần: `?npc canggioi <số>`.'); }
    if (sub === 'canggioi') { const n = Math.floor(Number(ws[1])); if (!Number.isFinite(n) || n < 0 || n > 28) return ctx.send('❌ Dùng `?npc canggioi <0-28>` (số thứ tự đại cảnh giới; 0 = Phàm Nhân, 1 = Luyện Khí, 2 = Trúc Cơ, 3 = Kết Đan, 4 = Nguyên Anh, 5 = Hoá Thần…) hoặc `?npc canggioi khong` để bỏ trần. Đạo hữu không tự đột phá vượt trần này.'); ST.set('npc_max_realm', String(n)); return ctx.send(`✅ Trần cảnh giới đạo hữu = **${n}**. Người đang ở dưới trần sẽ tiếp tục tu; người vượt (nếu hạ trần) giữ nguyên, chỉ không tiến thêm. Bỏ trần: \`?npc canggioi khong\`.`); }
    if (sub === 'lamlai') { if (norm(ws[1]) !== 'xacnhan') return ctx.send('⚠️ `?npc lamlai xacnhan` sẽ **xoá và tạo lại** mọi đạo hữu (cảnh giới, kho, chỉ số của họ về ban đầu). Đạo tình của người chơi giữ nguyên.'); const s = N.reset(); return ctx.send(`♻️ Đã làm lại: ${s.active} đạo hữu.`); }
    if (sub === 'cauhinh') return ctx.send(`⚙️ **Cấu hình mặc định** (sửa trong \`src/data/npcConfig.js\`):\n\`\`\`json\n${JSON.stringify({ HOUR_PCT: CFG.HOUR_PCT, DAILY_REWARD_CAP: CFG.DAILY_REWARD_CAP, TUCUNG: CFG.TUCUNG, LUANDAO: CFG.LUANDAO, THUSUC: CFG.THUSUC, FRIEND: [CFG.FRIEND_MIN_BOND, CFG.FRIEND_MAX, CFG.FRIEND_COST_BASE], SHOP: CFG.SHOP }, null, 1)}\n\`\`\`\nĐặt nhanh: \`?npc so <n>\` · \`?npc canggioi <n>\`.`);
    const s = N.status();
    const e = new EmbedBuilder().setColor(0x16a085).setTitle(`${CFG.LABEL} Đạo Hữu NPC — ${s.enabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}`).setDescription(`Mục tiêu **${s.count}** · hoạt động **${s.active}**/${s.total} · trần cảnh giới **${s.unlimited ? 'không giới hạn ♾️' : s.maxRealm}** · đạo tình ${s.bonds} dòng, ${s.friends} cặp đạo hữu`);
    const lines = s.rows.map(fmtRow); let cur = ''; let k = 0;
    for (const l of lines) { if ((cur + l).length > 1000) { e.addFields({ name: k++ ? '​' : 'Danh sách', value: cur }); cur = ''; } cur += `${l}\n`; }
    if (cur) e.addFields({ name: k ? '​' : 'Danh sách', value: cur });
    return ctx.send({ embeds: [e] });
  },
});

// ---------------------------------------------------------------- từ điển Gen Z
const dictEmbed = (e) => new EmbedBuilder().setColor(0x9b59b6).setTitle(`📖 ${e.t}`).setDescription(e.meaning)
  .addFields({ name: 'Sắc thái / lưu ý', value: e.note }, { name: 'Ví dụ', value: e.ex }, { name: 'Nguồn', value: e.src })
  .setFooter({ text: e.alias && e.alias.length ? `Còn viết: ${e.alias.slice(0, 4).join(' · ')}` : 'Tiếng lóng đổi nhanh, mỗi nhóm hiểu một kiểu' });
defineCommand({
  name: 'tudien', description: 'Từ điển Gen Z: ?tudien [từ] (bỏ trống = từ của hôm nay)', prefixOnly: true, options: OPT,
  async run(ctx) {
    const q = words(ctx).join(' ').trim();
    if (!q) { const e = Dict.wordOfDay(); return ctx.send({ content: `📖 **Từ hôm nay** (trong ${Dict.count} mục) — tra thêm bằng \`?tudien <từ>\`:`, embeds: [dictEmbed(e)] }); }
    const hits = Dict.find(q, 3);
    if (!hits.length) return ctx.send(`📖 Chưa có **${q.slice(0, 60)}** trong sổ, mình không dám đoán bừa. Tiếng lóng đổi nhanh nên có thể từ này mới hoặc chỉ dùng trong nhóm nhỏ. Thử từ khoá ngắn hơn, hoặc nhờ đạo hữu: \`?daohuu noi <số> ${q.slice(0, 40)} là gì\`.`);
    return ctx.send({ embeds: hits.map(dictEmbed) });
  },
});

// ---------------------------------------------------------------- hướng dẫn
const pct = (x) => `${Math.round(x * 100)}%`;
const mins = (s) => `${Math.round(s / 60)} phút`;
const PAGES = [
  { key: 'tong', label: '🤖 Đạo hữu là gì?', desc: 'Người tu luyện do bot điều khiển',
    d: `**Đạo hữu NPC ${CFG.LABEL}** là các nhân vật do bot tự tạo, **tu luyện và đột phá như người chơi thật** (dùng chính hệ thống đột phá của game) và cùng bạn tương tác. Có tên, tính cách, lời thoại riêng.`,
    f: [['🪪 Nhận biết', `Luôn gắn nhãn ${CFG.LABEL}. Có mặt trong Thiên Kiêu Bảng nhưng **có trần cảnh giới** (mặc định tới Kết Đan) nên không chiếm chỗ người chơi thật.`], ['⌨️ Lệnh', '`?daohuu` (danh sách) · `?daohuu <số>` (gặp một vị) · `?huongdandaohuu`.'], ['🛡️ An toàn', 'Đạo hữu **không bị Đoạt Xá**, không nhận tặng toàn server, không dính Nguyên Bảo. Mọi thưởng đều có hồi chiêu và trần theo ngày.']] },
  { key: 'tu', label: '🧘 Tu luyện cùng & Luận đạo', desc: 'Nhận tu vi, tăng đạo tình',
    d: 'Hai cách đơn giản để tăng tu vi và **đạo tình** (độ thân thiết).',
    f: [['🧘 Tu luyện cùng', `Nhận tu vi = **${pct(CFG.TUCUNG.pct)}** tu vi cần để đột phá (×hệ số đạo tình). Hồi chiêu ${mins(CFG.TUCUNG.cdSec)}. Đạo tình +2.`], ['🗣️ Luận đạo', `Nhận **${pct(CFG.LUANDAO.pct)}**. Hồi chiêu ${mins(CFG.LUANDAO.cdSec)}. Đạo tình +1.`], ['📅 Trần ngày', `Tổng **${CFG.DAILY_REWARD_CAP}** lần nhận thưởng tu vi/ngày (tính cả hai). Tu vi không vượt mức cần để đột phá.`], ['⚖️ Chênh lệch', `Đạo hữu thấp hơn bạn hơn 1 đại cảnh giới chỉ giúp được **${pct(CFG.GAP_PENALTY)}**. Mỗi cấp đạo tình +${pct(CFG.LEVEL_BONUS)} thưởng; đạo hữu kết bạn thêm +${pct(CFG.FRIEND_BONUS)}.`]] },
  { key: 'thu', label: '⚔️ Thử sức', desc: 'So tài với đạo hữu, thắng có Linh Thạch',
    d: 'So tài giao hữu — **thua không mất gì**.',
    f: [['🎲 Cơ hội thắng', 'Tính theo lực chiến hai bên (tối thiểu 5%, tối đa 95%). Màn gặp mặt cho thấy lực chiến của đạo hữu.'], ['💎 Thưởng', `Thắng nhận Linh Thạch ≈ ${CFG.THUSUC.ltBase} × (1 + bậc cảnh giới)² × (1 + ${CFG.LEVEL_BONUS} × cấp đạo tình). Bậc tính theo mức thấp hơn của (đạo hữu, bạn + 1) nên không lợi dụng đạo hữu quá cao.`], ['⏳ Giới hạn', `Hồi chiêu ${mins(CFG.THUSUC.cdSec)}, tối đa ${CFG.THUSUC.dailyCap} lần/ngày. Mỗi lần đạo tình +1.`]] },
  { key: 'noi', label: '💬 Trò chuyện & Từ điển Gen Z', desc: 'Nói chuyện tự do, hỏi nghĩa tiếng lóng',
    d: 'Đạo hữu nói chuyện theo kiểu **Gen Z lành mạnh**: tự nhiên, không nhồi tiếng lóng; bạn buồn thì họ nghiêm túc lại; họ cũng **không bịa** nghĩa của từ chưa biết.',
    f: [['💬 Cách nói', '`?daohuu noi <số> <câu>` hoặc bấm nút 💬 Trò chuyện. Hỏi được: nghĩa từ lóng ("cột sống là gì"), kể chuyện cười, hỏi tiến độ tu vi, hỏi họ là ai (họ là NPC do bot điều khiển), tâm sự, khen/trêu nhẹ.'], ['📖 Từ điển', `\`?tudien <từ>\` tra ${Dict.count} mục (tiếng lóng phản ứng, game, meme, danh sách từ lóng 2025…), mỗi mục ghi nguồn. Không có từ thì bot nói thật là chưa có. \`?tudien\` không kèm từ = từ của hôm nay.`], ['🎭 Phong cách', 'Mỗi tính cách một giọng: điềm tĩnh (chill/deadpan), lạnh lùng (ngắn gọn), vui nhộn (hơi "chaotic"), hiền hoà (ấm áp), cộc cằn (trêu nhẹ, không xúc phạm), thương nhân (lịch sự hiện đại). Càng thân, lóng càng nhiều một chút.'], ['🎁 Thưởng', 'Lần trò chuyện đầu tiên mỗi ngày với mỗi đạo hữu: đạo tình +1. Không có thưởng khác để tránh spam.']] },
  { key: 'ban', label: '🤝 Kết bạn & Mua bán', desc: 'Đạo hữu thân thiết, cửa hàng nhỏ',
    d: `Đạo tình có ${CFG.BOND_NAMES.length} cấp: ${CFG.BOND_NAMES.join(' → ')}.`,
    f: [['🤝 Kết bạn', `Cần đạo tình cấp **${CFG.BOND_NAMES[CFG.FRIEND_MIN_BOND]}** (${CFG.BOND_STEPS[CFG.FRIEND_MIN_BOND]} điểm). Tốn ${CFG.FRIEND_COST_BASE} × (1 + bậc cảnh giới đạo hữu)² Linh Thạch. Tối đa **${CFG.FRIEND_MAX}** đạo hữu. \`?daohuu huyban <số>\` để kết thúc (không hoàn tiền).`], ['🛒 Mua bán', `Mỗi đạo hữu bán ${CFG.SHOP.items} món sở trường (thương nhân ${CFG.SHOP.itemsMerchant} món), **đổi mỗi tuần**. Giá mua = ${CFG.SHOP.sellMult}× giá niêm yết. Họ thu mua lại giá niêm yết × (${CFG.SHOP.buyBase} + ${CFG.SHOP.buyPerLevel} × cấp đạo tình) — luôn thấp hơn giá bán nên **không có vòng lời**. Tối đa ${CFG.SHOP.dailyUnits} món/ngày.`], ['⌨️', '`?daohuu muaban <số>` · `?daohuu mua <số đạo hữu> <số món> [số lượng]` · `?daohuu ban …`']] },
];
const pageEmbed = (p) => { const e = new EmbedBuilder().setTitle(p.label).setColor(0x16a085).setDescription(p.d.slice(0, 4000)); for (const [n, v] of p.f) e.addFields({ name: String(n).slice(0, 256), value: String(v).slice(0, 1024) }); return e.setFooter({ text: 'Chọn trang khác trong menu · ?daohuu' }); };
function guideView() {
  const v = new View({ ownerId: null, checkOwner: false, timeout: 240 });
  v.select({ key: 'p', placeholder: '📚 Chọn trang hướng dẫn…', options: PAGES.map((p) => ({ label: p.label, description: p.desc, value: p.key })) }, (i, values) => {
    const p = PAGES.find((x) => x.key === values[0]); if (!p) return i.reply({ content: '❌ Không tìm thấy trang này.', flags: 64 });
    return i.update({ embeds: [pageEmbed(p)], components: v.components() });
  });
  v.onTimeout = () => v.disableAll();
  return v;
}
defineCommand({ name: 'huongdandaohuu', description: 'Hướng dẫn Đạo Hữu NPC (?huongdandaohuu)', prefixOnly: true, run: (c) => c.send({ embeds: [pageEmbed(PAGES[0])], components: guideView().components() }) });
module.exports = { PAGES, pageEmbed };
