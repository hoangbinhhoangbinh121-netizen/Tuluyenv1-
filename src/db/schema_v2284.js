'use strict';
/**
 * ĐOẠT XÁ · TRÙNG SINH · LỤC ĐẠO LUÂN HỒI — bảng mới (chỉ CREATE TABLE/INDEX IF NOT EXISTS; KHÔNG đụng bảng cũ, KHÔNG xoá/sửa dữ liệu).
 * Không thêm cột vào `cultivators`. user_id/soul_id/body_id lưu TEXT (ID Discord vượt 2^53 không an toàn trong số JS).
 * ext_json (soul_profiles): trạng thái phụ — { adapt_until, adapt_pen, compat, cap_realm, locked_tiers[], cap_world }.
 */
const CREATE_V2284 = [
  `CREATE TABLE IF NOT EXISTS soul_profiles (
     soul_id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE, soul_state TEXT NOT NULL DEFAULT 'active',
     current_body_id TEXT, origin_body_id TEXT,
     possession_count INTEGER NOT NULL DEFAULT 0, rebirth_count INTEGER NOT NULL DEFAULT 0,
     soul_stability REAL NOT NULL DEFAULT 100, created_at REAL NOT NULL DEFAULT 0, updated_at REAL NOT NULL DEFAULT 0,
     ext_json TEXT NOT NULL DEFAULT '{}')`,
  `CREATE TABLE IF NOT EXISTS soul_bodies (
     body_id TEXT PRIMARY KEY, body_type TEXT NOT NULL, source_user_id TEXT NOT NULL DEFAULT '', npc_template_id TEXT NOT NULL DEFAULT '',
     body_state TEXT NOT NULL DEFAULT 'available', snapshot_json TEXT NOT NULL DEFAULT '{}', owner_soul_id TEXT NOT NULL DEFAULT '',
     snapshot_hash TEXT NOT NULL DEFAULT '', created_at REAL NOT NULL DEFAULT 0, updated_at REAL NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS soul_offers (
     offer_id TEXT PRIMARY KEY, source_user_id TEXT NOT NULL, target_user_id TEXT NOT NULL, body_id TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'pending', source_confirmed_at REAL NOT NULL DEFAULT 0, target_confirmed_at REAL NOT NULL DEFAULT 0,
     expires_at REAL NOT NULL DEFAULT 0, created_at REAL NOT NULL DEFAULT 0, updated_at REAL NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS soul_quests (
     quest_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, soul_id TEXT NOT NULL, quest_type TEXT NOT NULL, quest_stage TEXT NOT NULL,
     quest_state TEXT NOT NULL DEFAULT 'active', progress_json TEXT NOT NULL DEFAULT '{}',
     created_at REAL NOT NULL DEFAULT 0, updated_at REAL NOT NULL DEFAULT 0, expires_at REAL NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS soul_legacy (
     legacy_id TEXT PRIMARY KEY, soul_id TEXT NOT NULL, user_id TEXT NOT NULL, cycle INTEGER NOT NULL DEFAULT 0,
     legacy_type TEXT NOT NULL, legacy_data TEXT NOT NULL DEFAULT '{}', created_at REAL NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS soul_history (
     id INTEGER PRIMARY KEY AUTOINCREMENT, soul_id TEXT NOT NULL, user_id TEXT NOT NULL, event_type TEXT NOT NULL,
     from_body_id TEXT NOT NULL DEFAULT '', to_body_id TEXT NOT NULL DEFAULT '', detail_json TEXT NOT NULL DEFAULT '{}', created_at REAL NOT NULL DEFAULT 0)`,
  // ĐOẠT XÁ NGƯỜI CHƠI: sổ ghi mỗi lần (status: notice | done | refused | cancelled | reverted); summary_json đủ để admin hoàn tác.
  `CREATE TABLE IF NOT EXISTS soul_plunders (
     plunder_id TEXT PRIMARY KEY, attacker_id TEXT NOT NULL, victim_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'notice',
     notice_at REAL NOT NULL DEFAULT 0, expires_at REAL NOT NULL DEFAULT 0, notified INTEGER NOT NULL DEFAULT 0, result_notified INTEGER NOT NULL DEFAULT 0,
     executed_at REAL NOT NULL DEFAULT 0, summary_json TEXT NOT NULL DEFAULT '{}', created_at REAL NOT NULL DEFAULT 0, updated_at REAL NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_plunders_victim ON soul_plunders (victim_id)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_plunders_attacker ON soul_plunders (attacker_id)`,
  // một người chỉ có tối đa 1 thông báo đoạt xá đang chờ (chống dồn dập) — ràng buộc ở tầng DB
  `CREATE UNIQUE INDEX IF NOT EXISTS ux_soul_plunders_victim_notice ON soul_plunders (victim_id) WHERE status = 'notice'`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ux_soul_plunders_attacker_notice ON soul_plunders (attacker_id) WHERE status = 'notice'`,
  // ĐẠO HỮU NPC 🤖 (v22.10): tài khoản NPC thật trong `cultivators` (ID dành riêng) + hồ sơ, đạo tình với người chơi, bộ đếm theo ngày.
  `CREATE TABLE IF NOT EXISTS npc_players (
     user_id TEXT PRIMARY KEY, idx INTEGER NOT NULL DEFAULT 0, name TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', tone TEXT NOT NULL DEFAULT 'calm',
     rate REAL NOT NULL DEFAULT 1, born_at REAL NOT NULL DEFAULT 0, last_tick REAL NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS npc_bonds (
     user_id TEXT NOT NULL, npc_id TEXT NOT NULL, bond INTEGER NOT NULL DEFAULT 0, friend INTEGER NOT NULL DEFAULT 0,
     last_tucung REAL NOT NULL DEFAULT 0, last_luandao REAL NOT NULL DEFAULT 0, last_thusuc REAL NOT NULL DEFAULT 0, updated_at REAL NOT NULL DEFAULT 0,
     PRIMARY KEY (user_id, npc_id))`,
  `CREATE TABLE IF NOT EXISTS npc_daily (
     user_id TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day, kind))`,
  `CREATE INDEX IF NOT EXISTS idx_soul_bodies_state ON soul_bodies (body_state)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_bodies_source ON soul_bodies (source_user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_offers_target ON soul_offers (target_user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_offers_status ON soul_offers (status)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_quests_user ON soul_quests (user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_quests_state ON soul_quests (quest_state)`,
  `CREATE INDEX IF NOT EXISTS idx_soul_history_soul ON soul_history (soul_id)`,
  // MỖI NGƯỜI chỉ một tiến trình Đoạt Xá HOẶC Trùng Sinh đang hoạt động (không chạy đồng thời) — ràng buộc ở tầng DB, chống bấm lặp/đua.
  `CREATE UNIQUE INDEX IF NOT EXISTS ux_soul_quests_one_active ON soul_quests (user_id) WHERE quest_state = 'active' AND quest_type IN ('possession','rebirth')`,
  // Mỗi (người, loại) tối đa 1 nhiệm vụ thích nghi đang chạy.
  `CREATE UNIQUE INDEX IF NOT EXISTS ux_soul_quests_adapt ON soul_quests (user_id) WHERE quest_state = 'active' AND quest_type = 'adaptation'`,
  // một chu kỳ chỉ ghi MỘT Legacy Record cho mỗi (soul, loại, chu kỳ) — chống ghi trùng khi xử lý lặp
  `CREATE UNIQUE INDEX IF NOT EXISTS ux_soul_legacy_cycle ON soul_legacy (soul_id, legacy_type, cycle)`,
];
module.exports = { CREATE_V2284 };
