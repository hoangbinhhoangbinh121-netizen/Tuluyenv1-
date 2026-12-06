'use strict';
/** ?huongdandoatxa — hướng dẫn đầy đủ Đoạt Xá (thân thể NPC, bản chụp người chơi, phản phệ, Đoạt Xá người chơi). Số liệu đọc thẳng từ cấu hình nên luôn khớp. Chỉ gõ bằng tiền tố ? hoặc ! (không thêm lệnh gạch chéo). */
const { EmbedBuilder } = require('discord.js');
const { defineCommand } = require('./framework');
const { View } = require('../ui/kit');
const CFG = require('../data/soulConfig2284');
const Compat = require('../game/soulCompatibility');

const COLOR = 0x8e44ad;
const rn = (i) => Compat.realmName(i);
const pct = (x) => `${Math.round(x * 100)}%`;
const mins = (s) => `${Math.round(s / 60)} phút`;
const hrs = (s) => `${Math.round(s / 3600)} giờ`;
const PL = CFG.PLUNDER; const BL = CFG.BACKLASH; const CP = CFG.COMPAT;

const PAGES = [
  { key: 'tong', label: '🌟 Tổng quan', desc: 'Đoạt Xá là gì, ai dùng được, an toàn ra sao',
    build: () => ({
      d: `**Đoạt Xá** là chuyển **Linh Hồn** của bạn sang một **thân thể khác** ngay trong game. Mở khoá từ cảnh giới **${rn(CFG.UNLOCK_REALM)}**.\nCó hai hướng:`,
      f: [
        ['🧍 Đoạt Xá thân thể', 'Nhập vào thân thể NPC hoặc một **bản chụp** thân thể người chơi khác (do họ tự hiến). Đổi chủng tộc, huyết mạch, thể chất, chỉ số theo thân thể mới. Xem trang 2–3.'],
        ['🗡️ Đoạt Xá người chơi', `Nhắm vào người chơi **đã tự mở** Đoạt Xá để đoạt một phần tài nguyên của họ. Họ được báo trước và có quyền từ chối. Xem trang 4–5.`],
        ['🛡️ Luôn an toàn', 'Không ai chiếm được tài khoản Discord hay xoá nhân vật của ai. Đoạt Xá chỉ đổi thân thể TRONG game (hoặc chuyển tài nguyên theo quy tắc ở trang 4–5). **Nguyên Bảo** không bao giờ bị chạm tới.'],
        ['⌨️ Lệnh', '`?doatxa` (xem hồ sơ Linh Hồn) · `?hienthan` (hiến bản chụp) · `?trungsinh` · `?lucdaoluanhoi` · `?huongdandoatxa` (trang này). Gõ `?` hoặc `!` đều được.'],
      ] }) },
  { key: 'than', label: '🧍 Đoạt Xá thân thể', desc: 'Tìm thân, thí luyện, dung hợp, trở về',
    build: () => ({
      d: 'Các bước đổi thân thể (mỗi lúc chỉ chạy **một** nhiệm vụ):',
      f: [
        ['1️⃣ Chọn thân', '`?doatxa timthan` / `danhmuc` xem thân thể có thể nhập (có độ hợp 0–100). `?doatxa chitiet <số>` xem chi tiết. `?doatxa batdau <số>` giữ chỗ thân đó.'],
        ['2️⃣ Thí Luyện → Cộng Hưởng', `\`?doatxa tieptuc\`: Thí Luyện Linh Hồn (chờ ${mins(CFG.QUEST.possession[0].goals[0].v)}, Ổn Định hồn ≥ ${CFG.QUEST.possession[0].goals[1].v}) rồi Cộng Hưởng (chờ ${mins(CFG.QUEST.possession[1].goals[0].v)}). Xem tiến độ bằng \`?doatxa hientrang\`.`],
        ['3️⃣ Dung Hợp', `Bước cuối cần bạn **tự xác nhận** (nút Dung Hợp). Hao Ổn Định hồn theo độ hợp (thân càng ít hợp càng hao). Ổn Định hồi ${CFG.STABILITY_REGEN_PER_HOUR}/giờ, tối đa ${CFG.STABILITY_MAX}.`],
        ['⚖️ Giữ gì, đổi gì', '**Giữ:** tài sản, tiến trình, tên, tông môn. **Đổi theo thân mới:** chủng tộc, huyết mạch, thể chất, chỉ số gốc và trần cảnh giới.'],
        ['🧪 Độ hợp', `Tính từ cảnh giới (${CP.realm}), chủng tộc (${CP.race}), huyết mạch (${CP.bloodline}), thể chất (${CP.theChat}), Ổn Định (${CP.stability}), thẻ (${CP.tag}). Dưới **${CP.minScore}** điểm bị từ chối ngay (không mất gì). Dưới ${CP.warnBelow} có cảnh báo. Thân nhỏ hơn bạn hơn ${CP.maxOverload} bậc cũng bị từ chối.`],
        ['↩️ Trở về', '`?doatxa trove` quay về thân gốc (Linh Căn không đổi). Sau dung hợp có giai đoạn **Thích Nghi**: `?doatxa thichnghi`.'],
      ] }) },
  { key: 'phanphe', label: '💥 Phản phệ & Thích nghi', desc: 'Rủi ro khi nhập thân cao cảnh giới hơn',
    build: () => ({
      d: `Nhập vào thân thể **cao cảnh giới hơn** Linh Hồn của bạn có thể bị **phản phệ**.`,
      f: [
        ['🎲 Xác suất', `Mỗi bậc cảnh giới chênh = **${pct(BL.chancePerGap)}**, tối đa **${pct(BL.chanceMax)}**. Thân bằng hoặc thấp hơn bạn thì **không bao giờ** phản phệ. Màn xem trước và màn xác nhận luôn hiện % rủi ro.`],
        ['💀 Khi trúng', `Dung Hợp **thất bại** (bạn ở nguyên thân hiện tại, không tính một lần Đoạt Xá) · **hạ ${BL.tcDrop} bậc Thể Chất** (tiến độ và biến dị về 0; Phàm Thể không hạ thêm) · **khoá Đoạt Xá ${hrs(BL.lockSec)}**. Không mất tài sản hay cảnh giới.`],
        ['📌 Lưu ý', 'Thân NPC luôn có yêu cầu cảnh giới cao hơn chính thân thể đó nên **không** gây phản phệ; chủ yếu gặp ở **bản chụp** của người hiến có cảnh giới cao hơn. Nếu đang ở thân mượn mà bị phản phệ, thể chất thân gốc cũng bị hạ để về lại vẫn mang hình phạt.'],
        ['🕰️ Thích nghi', `Sau dung hợp có ${hrs(CFG.ADAPT_SEC)} thích nghi, chỉ số có thể giảm tối đa ${pct(CFG.PENALTY_MAX)} tuỳ độ hợp.`],
      ] }) },
  { key: 'bichieu', label: '🔓 Bị nhắm (mở/đóng)', desc: 'Bảo vệ hay mở Đoạt Xá cho người khác',
    build: () => ({
      d: '**Mặc định bạn ĐÓNG** — không ai đoạt được bạn. Đoạt Xá người chơi chỉ nhắm được người đã tự mở.',
      f: [
        ['🔓 Mở / 🔒 Đóng', '`?doatxa mo` để mở · `?doatxa dong` để đóng bất cứ lúc nào (cần cảnh giới đủ mở khoá).'],
        ['📨 Được báo trước', `Khi có người qua thí luyện và nhắm vào bạn, bạn nhận **tin nhắn riêng** có nút **🛡️ Từ chối**, thời hạn **${mins(PL.noticeSec)}**. Nếu tin nhắn riêng bị đóng, vẫn từ chối được bằng \`?doatxa tuchoi\` (xem \`?doatxa xem\`).`],
        ['🛡️ Từ chối', `Không ai mất gì. Người nhắm bị hao ${PL.stabilityCost} Ổn Định hồn, hồi sức ${hrs(PL.attackerCdSec)}, và ${mins(PL.declineCdSec)} không thử lại với bạn được. **Đóng Đoạt Xá lúc đang bị nhắm cũng tính là từ chối.**`],
        ['💀 Không từ chối kịp', `Bạn mất **${pct(PL.loseRate)}** tài nguyên (danh sách ở trang 5), rồi được **bảo hộ ${hrs(PL.immuneSec)}**. Bạn nhận tin nhắn liệt kê đã mất gì.`],
        ['⚠️ Cân nhắc', 'Mở Đoạt Xá là chấp nhận rủi ro. Hãy đóng khi không online thường xuyên.'],
      ] }) },
  { key: 'di', label: '🗡️ Đi đoạt người chơi', desc: 'Điều kiện, các bước và phần thưởng',
    build: () => ({
      d: 'Đoạt tài nguyên của người chơi **đã mở Đoạt Xá**.',
      f: [
        ['1️⃣ Nhắm mục tiêu', '`?doatxa doat @người` — kiểm tra điều kiện rồi mở nhiệm vụ.'],
        ['2️⃣ Thí Luyện → Cộng Hưởng', '`?doatxa tieptuc` như Đoạt Xá thân thể (khoảng 1,5 giờ chờ). Theo dõi bằng `?doatxa hientrang`.'],
        ['3️⃣ Gửi báo trước', `\`?doatxa doat xacnhan\` (hoặc nút **Gửi báo trước**). Hao **${PL.stabilityCost}** Ổn Định hồn, hồi sức **${hrs(PL.attackerCdSec)}**. Mục tiêu có ${mins(PL.noticeSec)} để từ chối.`],
        ['4️⃣ Nhận thưởng', `Hết hạn mà không bị từ chối: bạn nhận **${pct(PL.gainRate)} phần đối phương mất** (tức ${pct(PL.loseRate * PL.gainRate)} tổng); phần còn lại hao hụt. Bạn nhận tin nhắn kết quả.`],
        ['⚖️ Điều kiện', `Mục tiêu phải đã mở · **cùng cảnh giới hoặc thấp hơn bạn tối đa ${PL.maxLower} bậc** (không đoạt người cao hơn) · không đang được bảo hộ · không đang bị người khác nhắm · không vừa từ chối bạn. Bạn phải qua được thí luyện, đủ Ổn Định và hết hồi sức.`],
      ] }) },
  { key: 'taisan', label: '📦 Chuyển gì? & Công bằng', desc: 'Danh sách tài nguyên, sổ ghi, hoàn tác',
    build: () => ({
      d: `Nạn nhân mất **${pct(PL.loseRate)}**, người đoạt nhận **${pct(PL.gainRate)} phần mất**.`,
      f: [
        ['✅ Bị lấy', '• Linh Thạch, Linh Tinh\n• Vật phẩm giao dịch được và không khoá (nguyên liệu, đan dược, rương…)\n• Trang bị **chưa mặc** và chưa khoá (phẩm thấp lấy trước; người đoạt nhận món tốt nhất trong số mất)\n• Công pháp và pháp bảo **không đang dùng** (bậc thấp lấy trước; người đoạt chỉ nhận bậc chưa có)\n• Mảnh công pháp'],
        ['⛔ Không bao giờ bị lấy', '• **Nguyên Bảo**\n• Cảnh giới, tu vi, chỉ số, thể chất, linh căn, chủng tộc\n• Linh Thú\n• Đồ **đang mặc / đang dùng**, vật phẩm nhiệm vụ, đồ không giao dịch được hoặc đang khoá'],
        ['🔍 Sổ ghi', 'Mọi lần đoạt được ghi lại (tiền qua sổ cái, vật phẩm qua kho). `?doatxa lichsu` xem lịch sử của bạn.'],
        ['↩️ Hoàn tác', 'Admin xem bằng `?soul doatlog [ID]` và hoàn tác bằng `?soul hoantac <mã>`: trả lại nạn nhân đủ phần đã mất, thu hồi từ người đoạt phần còn trong tay.'],
        ['🧱 Giới hạn chống lạm dụng', `Bảo hộ ${hrs(PL.immuneSec)} sau khi bị đoạt · hồi sức ${hrs(PL.attackerCdSec)} cho người đoạt · chênh cảnh giới tối đa ${PL.maxLower} bậc · mỗi người chỉ bị một người nhắm cùng lúc · hao hụt phần còn lại.`],
      ] }) },
];

function pageEmbed(p) {
  const { d, f } = p.build();
  const e = new EmbedBuilder().setTitle(p.label).setColor(COLOR).setDescription(d.slice(0, 4000));
  for (const [n, v] of f) e.addFields({ name: String(n).slice(0, 256), value: String(v).slice(0, 1024), inline: false });
  return e.setFooter({ text: 'Chọn trang khác trong menu · ?doatxa · ?hienthan · ?huongdandoatxa' });
}
function view() {
  const v = new View({ ownerId: null, checkOwner: false, timeout: 240 });
  v.select({ key: 'p', placeholder: '📚 Chọn trang hướng dẫn…', options: PAGES.map((p) => ({ label: p.label, description: p.desc, value: p.key })) }, (i, values) => {
    const p = PAGES.find((x) => x.key === values[0]);
    if (!p) return i.reply({ content: '❌ Không tìm thấy trang này.', flags: 64 });
    return i.update({ embeds: [pageEmbed(p)], components: v.components() });
  });
  v.onTimeout = () => v.disableAll();
  return v;
}
defineCommand({
  name: 'huongdandoatxa', description: 'Hướng dẫn Đoạt Xá: thân thể, phản phệ, Đoạt Xá người chơi (?huongdandoatxa)', prefixOnly: true,
  run: (c) => c.send({ embeds: [pageEmbed(PAGES[0])], components: view().components() }),
});
module.exports = { PAGES, pageEmbed };
