'use strict';
/**
 * Lệnh GIFCODE v22.6. Bot đang ở 99/100 lệnh slash của Discord ⇒ CHỈ `/nhapgifcode` là slash; các lệnh còn lại dùng tiền tố (`?` hoặc `!` + tên lệnh).
 * Quản trị (tạo/sửa/xóa/khóa/mở/thống kê/danh sách) chỉ dành cho ADMIN_CODE_APPROVER_IDS (cùng nhóm duyệt mã cũ) — kiểm tra ở framework và LẠI ở nút/biểu mẫu.
 */
const { defineCommand } = require('./framework');
const GC = require('../game/gifcode');
const GV = require('../ui/gifcodeViews');
const CV = require('../ui/chest226Views');
const { sendCodeApprovalRequest } = require('../ui/khodo');

defineCommand({
  name: 'nhapgifcode', description: 'Nhập GIFCODE nhận quà (cả mã Admin tạo lẫn mã cũ)', needsCultivator: true,
  options: [{ name: 'ma', type: 'string', required: true, description: 'Mã GIFCODE (không phân biệt hoa/thường)' }],
  async run(ctx) {
    const member = ctx.guild ? (ctx.interaction?.member || ctx.message?.member) : null;
    const [msg, rid] = GC.redeem(ctx.user.id, member, ctx.guild ? ctx.guild.id : '', ctx.args.ma);
    await ctx.send(msg);
    if (rid) await sendCodeApprovalRequest((ctx.interaction || ctx.message).client, rid, ctx.user);
  },
});
defineCommand({ name: 'lichsugifcode', description: 'Xem lịch sử nhận GIFCODE của bạn', needsCultivator: true, prefixOnly: true, run: (ctx) => ctx.send(GV.historyPayload(ctx.user.id)) });
defineCommand({
  name: 'thongtingifcode', description: 'Xem thông tin các GIFCODE đang hoạt động (hoặc chi tiết 1 mã)', needsCultivator: true, prefixOnly: true,
  options: [{ name: 'ma', type: 'string', required: false, description: 'Mã cần xem chi tiết (bỏ trống = danh sách)' }],
  run: (ctx) => ctx.send(GV.infoPayload(ctx.user.id, ctx.guild ? ctx.guild.id : '', ctx.args.ma || '')),
});
defineCommand({ name: 'moruongchungdao', description: 'Mở Rương Tự Chọn Chứng Đạo (chọn 1 gói nguyên liệu)', needsCultivator: true, prefixOnly: true, run: (ctx) => ctx.send(CV.mainView(ctx.user.id)) });

// ---- Quản trị ----
defineCommand({ name: 'taogifcode', description: '[Admin] Tạo GIFCODE mới (biểu mẫu)', admin: true, prefixOnly: true, run: (ctx) => ctx.send(GV.createPrompt()) });
defineCommand({
  name: 'suagifcode', description: '[Admin] Sửa GIFCODE (biểu mẫu điền sẵn)', admin: true, prefixOnly: true,
  options: [{ name: 'ma', type: 'string', required: true, description: 'Mã cần sửa' }],
  run(ctx) { const g = GC.byNorm(GC.normCode(ctx.args.ma)); return ctx.send(g && !g.deleted ? GV.editPrompt(g) : `❌ Không có mã **${GC.normCode(ctx.args.ma)}** (hoặc đã thu hồi).`); },
});
defineCommand({
  name: 'xoagifcode', description: '[Admin] Xóa/thu hồi GIFCODE (giữ lịch sử, cần xác nhận)', admin: true, prefixOnly: true,
  options: [{ name: 'ma', type: 'string', required: true, description: 'Mã cần thu hồi' }],
  run(ctx) { const g = GC.byNorm(GC.normCode(ctx.args.ma)); return ctx.send(g && !g.deleted ? GV.revokePrompt(g) : `❌ Không có mã **${GC.normCode(ctx.args.ma)}** (hoặc đã thu hồi).`); },
});
for (const [name, lock, label] of [['khoagifcode', true, 'khóa'], ['mogifcode', false, 'mở lại']]) {
  defineCommand({
    name, description: `[Admin] ${lock ? 'Tạm khóa' : 'Mở lại'} GIFCODE`, admin: true, prefixOnly: true,
    options: [{ name: 'ma', type: 'string', required: true, description: 'Mã GIFCODE' }],
    run(ctx) { const r = GC.setLocked(ctx.args.ma, lock); return ctx.send(r.ok ? `${lock ? '🔒' : '🔓'} Đã ${label} mã **${r.gc.code}**.` : `❌ ${r.error}`); },
  });
}
defineCommand({
  name: 'thongkegifcode', description: '[Admin] Thống kê lượt dùng GIFCODE (1 mã hoặc tổng)', admin: true, prefixOnly: true,
  options: [{ name: 'ma', type: 'string', required: false, description: 'Mã cần xem (bỏ trống = tổng)' }],
  run: (ctx) => ctx.send(GV.statsPayload(ctx.args.ma || '')),
});
defineCommand({
  name: 'danhsachgifcode', description: '[Admin] Danh sách GIFCODE (gõ "tatca" để gồm cả mã đã thu hồi)', admin: true, prefixOnly: true,
  options: [{ name: 'loc', type: 'string', required: false, description: 'tatca = gồm cả mã đã thu hồi' }],
  run: (ctx) => ctx.send(GV.listPayload(GC.fold(ctx.args.loc || '') === 'tatca')),
});
