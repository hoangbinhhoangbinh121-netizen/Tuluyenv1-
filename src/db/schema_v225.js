'use strict';
/** v22.5 — Đạo Căn (nhánh tiến hóa Linh Căn) + nhật ký thông báo Cộng Hưởng. CHỈ THÊM cột/bảng, mặc định an toàn ('' / 0) — dữ liệu cũ giữ nguyên. */
const ADD_COLUMNS_V225 = {
  cultivators: {
    dao_can: "TEXT DEFAULT ''",          // danh sách id Đạo Căn đã khai mở, ngăn cách bằng dấu phẩy ('' = chưa có)
    dao_can_pity: 'INTEGER DEFAULT 0',    // vận may tích lũy khi khai mở Đạo Căn thất bại
  },
};
const CREATE_V225 = [
  // chỉ ghi NHỚ "đã thông báo" — hiệu ứng cộng hưởng KHÔNG lưu ở đâu cả (luôn tính lại từ trạng thái) nên không thể cộng dồn
  `CREATE TABLE IF NOT EXISTS talent225_seen (user_id TEXT NOT NULL, key TEXT NOT NULL, ts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, key))`,
];
module.exports = { ADD_COLUMNS_V225, CREATE_V225 };
