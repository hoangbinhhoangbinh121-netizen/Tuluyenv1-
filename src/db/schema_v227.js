'use strict';
/**
 * Thống kê / nhật ký / thành tựu ĐỘT PHÁ. CHỈ THÊM bảng mới (CREATE TABLE IF NOT EXISTS) — không đổi bảng/cột cũ.
 *  bt227_log    : mỗi lần đột phá THÀNH CÔNG ghi đúng số liệu thật của giao dịch (chỉ số tăng, Lực Chiến tăng…).
 *  bt227_stats  : tổng hợp theo người (số lần, cảnh giới cao nhất từng đạt — không tụt khi bị áp chế/hạ cảnh).
 *  bt227_ach    : thành tựu đột phá (chỉ để ghi nhận/hiển thị — KHÔNG kèm tài nguyên).
 */
const CREATE_V227 = [
  `CREATE TABLE IF NOT EXISTS bt227_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     user_id TEXT NOT NULL, ts INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'minor',
     from_realm INTEGER NOT NULL DEFAULT 0, from_stage INTEGER NOT NULL DEFAULT 0, to_realm INTEGER NOT NULL DEFAULT 0, to_stage INTEGER NOT NULL DEFAULT 0,
     world_tier INTEGER NOT NULL DEFAULT 0,
     hp_gain INTEGER NOT NULL DEFAULT 0, atk_gain INTEGER NOT NULL DEFAULT 0, def_gain INTEGER NOT NULL DEFAULT 0, spd_gain INTEGER NOT NULL DEFAULT 0,
     lc_gain INTEGER NOT NULL DEFAULT 0, pct REAL NOT NULL DEFAULT 0)`,
  'CREATE INDEX IF NOT EXISTS ix_bt227_log_user ON bt227_log(user_id, id)',
  `CREATE TABLE IF NOT EXISTS bt227_stats (
     user_id TEXT PRIMARY KEY,
     minor_ok INTEGER NOT NULL DEFAULT 0, major_ok INTEGER NOT NULL DEFAULT 0, chungdao_ok INTEGER NOT NULL DEFAULT 0,
     fail_cnt INTEGER NOT NULL DEFAULT 0, kiep_fail INTEGER NOT NULL DEFAULT 0,
     best_realm INTEGER NOT NULL DEFAULT 0, best_stage INTEGER NOT NULL DEFAULT 0, best_at INTEGER NOT NULL DEFAULT 0,
     hp_total INTEGER NOT NULL DEFAULT 0, atk_total INTEGER NOT NULL DEFAULT 0, def_total INTEGER NOT NULL DEFAULT 0, spd_total INTEGER NOT NULL DEFAULT 0, lc_total INTEGER NOT NULL DEFAULT 0,
     first_at INTEGER NOT NULL DEFAULT 0, last_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS bt227_ach (
     user_id TEXT NOT NULL, key TEXT NOT NULL, ts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, key))`,
  // bù các lần đột phá bị +0 (chạm trần cũ): mỗi dòng bt227_log chỉ được bù MỘT lần
  `CREATE TABLE IF NOT EXISTS bt227_comp (
     log_id INTEGER PRIMARY KEY, user_id TEXT NOT NULL, ts INTEGER NOT NULL DEFAULT 0,
     hp INTEGER NOT NULL DEFAULT 0, atk INTEGER NOT NULL DEFAULT 0, def INTEGER NOT NULL DEFAULT 0, spd INTEGER NOT NULL DEFAULT 0)`,
];
module.exports = { CREATE_V227 };
