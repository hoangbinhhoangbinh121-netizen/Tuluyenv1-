'use strict';
/**
 * v22.6 — Rương Tự Chọn Chứng Đạo (vật phẩm chính thức, nằm trong kho qua Inventory Service) + danh sách gói chọn.
 *  • Mọi vật phẩm trong gói phải là ID CHÍNH THỨC của danh mục (data/items_v19 — nguyên liệu Chứng Đạo/Đế Đạo/Công Pháp); game/chest226.js kiểm tra lại khi khởi động.
 *  • Số lượng cố ý NHỎ: chỉ hỗ trợ, không thay thế việc đi Bí Cảnh Tiên Giới (điều kiện Chứng Đạo: 100 Đế Đạo Bản Nguyên · 10 Tiên Tôn Đạo Quả · 5 Bất Hủ Đế Cốt · 1 Chứng Nhận).
 */
const CHEST_ID = 'vp_ruong_chungdao';
const PACKS = [
  { key: 'dao_qua', name: 'Gói Đạo Quả', emoji: '🍑', desc: 'Hỗ trợ điều kiện Chứng Đạo (10 quả).', items: { tdc19_tien_ton_dao_qua: 2 } },
  { key: 'ban_nguyen', name: 'Gói Bản Nguyên', emoji: '🌀', desc: 'Hỗ trợ điều kiện Chứng Đạo (100 bản nguyên).', items: { tdc19_de_dao_ban_nguyen: 10 } },
  { key: 'de_cot', name: 'Gói Đế Cốt', emoji: '🦴', desc: 'Hỗ trợ điều kiện Chứng Đạo (5 Đế Cốt).', items: { tdc19_bat_hu_de_cot: 1 } },
  { key: 'ho_dao', name: 'Gói Hộ Đạo', emoji: '🛡️', desc: 'Tiên tủy + Đạo thạch — nâng Công Pháp trước ải Chứng Đạo.', items: { tdc19_hon_nguyen_tien_tuy: 3, tdc19_dai_la_dao_thach: 3 } },
  { key: 'de_dao', name: 'Gói Đế Đạo', emoji: '☯️', desc: 'Nguyên tinh + Pháp tắc — chuẩn bị nâng Đế Đạo sau khi thành Đế.', items: { tdc19_van_dao_nguyen_tinh: 2, tdc19_thien_dao_phap_tac: 2 } },
];
const SRC = { [CHEST_ID]: ['code', 'gifcode'] };
const USES = { [CHEST_ID]: ['moruong_cd'] };
const SRC_LABEL = { gifcode: 'GIFCODE (Admin tạo / mã cộng đồng)' };
const USE_LABEL = { moruong_cd: 'Mở Rương Tự Chọn Chứng Đạo (chọn 1 gói nguyên liệu)' };

function install(def) {
  def({
    id: CHEST_ID, name: 'Rương Tự Chọn Chứng Đạo', cat: 'VAT_PHAM_KHAC', sub: 'ruong', rarity: 6,
    desc: 'Mở rương → chọn ĐÚNG 1 trong các gói nguyên liệu hỗ trợ Chứng Đạo → xác nhận. Số lượng nhỏ; không thể chọn nhiều gói trong một lần mở.',
    can_sell: false, can_trade: false, base_value: 5e6, price_mode: 'fixed',
  });
}
module.exports = { CHEST_ID, PACKS, install, SRC, USES, SRC_LABEL, USE_LABEL };
