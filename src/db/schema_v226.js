'use strict';
/**
 * v22.6 — GIFCODE do Admin tự tạo + Chứng Đạo (sổ Đế Giả, thông báo idempotent) + nhật ký mở Rương Tự Chọn Chứng Đạo.
 * CHỈ THÊM bảng mới (CREATE TABLE IF NOT EXISTS) — không đổi/xoá bảng hay cột cũ; hệ mã cũ (CODE_DEFINITIONS + cultivators.redeemed_codes + code_usage) giữ nguyên.
 */
const CREATE_V226 = [
  // ---- GIFCODE ----
  `CREATE TABLE IF NOT EXISTS gifcodes (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     code_norm TEXT NOT NULL UNIQUE,            -- IN HOA, không khoảng trắng — khoá tra cứu (không phân biệt hoa/thường)
     code TEXT NOT NULL,                        -- tên hiển thị
     description TEXT NOT NULL DEFAULT '',
     notice TEXT NOT NULL DEFAULT '',           -- thông báo riêng khi nhận quà
     rewards TEXT NOT NULL DEFAULT '{}',        -- JSON: { linh_thach, linh_tinh, items:[{id,q,qty}] }
     max_uses INTEGER NOT NULL DEFAULT 0,       -- 0 = không giới hạn
     used_count INTEGER NOT NULL DEFAULT 0,
     per_user INTEGER NOT NULL DEFAULT 1,       -- số lần tối đa mỗi tài khoản
     start_at INTEGER NOT NULL DEFAULT 0,       -- 0 = có hiệu lực ngay
     end_at INTEGER NOT NULL DEFAULT 0,         -- 0 = không hết hạn
     min_realm INTEGER NOT NULL DEFAULT 0,      -- chỉ số đại cảnh giới tối thiểu
     max_realm INTEGER NOT NULL DEFAULT -1,     -- -1 = không giới hạn trên
     scope TEXT NOT NULL DEFAULT 'all',         -- 'all' | 'guild:<id>'
     only_users TEXT NOT NULL DEFAULT '',       -- '' = ai cũng nhập được; 'id1,id2' = CHỈ các tài khoản Discord này (mã riêng)
     public INTEGER NOT NULL DEFAULT 0,         -- 1 = /thongtingifcode hiện tên mã đầy đủ (mã cộng đồng); 0 = che bớt
     locked INTEGER NOT NULL DEFAULT 0,
     deleted INTEGER NOT NULL DEFAULT 0,        -- thu hồi (mềm — giữ lịch sử)
     system TEXT NOT NULL DEFAULT '',           -- khoá mã hệ thống (vd 'dedao2026')
     created_by TEXT NOT NULL DEFAULT '',
     created_at INTEGER NOT NULL DEFAULT 0,
     updated_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS gifcode_claims (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     code_id INTEGER NOT NULL, user_id TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1,   -- n = lần nhận thứ mấy của tài khoản này với mã này
     guild_id TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL DEFAULT 0, rewards TEXT NOT NULL DEFAULT '{}',
     UNIQUE (code_id, user_id, n))`,                                                   // khoá DB chặn nhận trùng kể cả khi đua lệnh
  `CREATE INDEX IF NOT EXISTS idx_gifcode_claims_user ON gifcode_claims (user_id, id)`,
  // ---- CHỨNG ĐẠO: sổ Đế Giả (mỗi người đúng 1 dòng) ----
  `CREATE TABLE IF NOT EXISTS de226_emperors (
     user_id TEXT PRIMARY KEY, seq INTEGER NOT NULL, ts REAL NOT NULL DEFAULT 0, guild_id TEXT NOT NULL DEFAULT '',
     legacy INTEGER NOT NULL DEFAULT 0,          -- 1 = Tiên Đế từ trước V22.6 (ghi sổ lặng lẽ, KHÔNG thông báo lại)
     first INTEGER NOT NULL DEFAULT 0,           -- 1 = người đầu tiên chứng đạo của server
     ann_state INTEGER NOT NULL DEFAULT 0,       -- 0 chờ gửi · 1 đang gửi · 2 đã gửi · 3 bỏ qua (không có kênh thế giới / legacy)
     ann_ts REAL NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_de226_seq ON de226_emperors (seq)`,
  // ---- Rương Tự Chọn Chứng Đạo: nhật ký mở rương ----
  `CREATE TABLE IF NOT EXISTS chest226_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, chest TEXT NOT NULL, pack TEXT NOT NULL, items TEXT NOT NULL DEFAULT '{}', ts INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_chest226_user ON chest226_log (user_id, id)`,
];
module.exports = { CREATE_V226 };
