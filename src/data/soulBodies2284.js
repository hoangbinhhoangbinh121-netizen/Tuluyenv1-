'use strict';
/**
 * DANH MỤC THÂN THỂ NPC (Body Templates) — dữ liệu riêng của hệ Đoạt Xá. NPC thương nhân (game/npc17.js) KHÔNG liên quan.
 * Mọi ID dùng ID có thật trong source: race_id/bloodline_id (data/race21.js), talent_id = tên phẩm cấp Thể Chất (constants.THE_CHAT),
 * variant_id = id Biến Dị (talent.VARIANTS). `validate()` kiểm tra khi khởi động và trong test — ID giả ⇒ lỗi, không nạp.
 *
 * Trường: id, name, category, realm_index, stage_index, race_id, bloodline_id, talent_id, variant_id, body_stats (hệ số nhỏ ≤ 0.03 lên atk/def/hp, nhân tương thích),
 *         awaken (0..IMPRINT), bloodline_level, stability (độ ổn định thân thể 0..100), compatibility_tags (nguyên tố/nhóm), rarity, source[], requirements{realm,world},
 *         appear{realm}, possession_allowed, note.
 * category chỉ phân loại thân thể, KHÔNG phải hệ phẩm cấp sức mạnh mới.
 */
const CATEGORIES = { phamnhan: 'Phàm Nhân', tusi: 'Tu Sĩ', thienkieu: 'Thiên Kiêu', ditoc: 'Dị Tộc', cotoc: 'Cổ Tộc', truyenthua: 'Truyền Thừa Giả', boss: 'Boss Đặc Biệt' };
const RARITY = { common: 'Thường', rare: 'Hiếm', epic: 'Cực Hiếm', legendary: 'Truyền Thuyết' };
const B = (o) => ({ variant_id: '', bloodline_id: '', bloodline_level: 0, awaken: 0, stability: 80, body_stats: {}, compatibility_tags: [], source: ['quest'], requirements: { realm: 3, world: 0 }, appear: { realm: 2 }, possession_allowed: true, note: '', stage_index: 0, ...o });

const BODIES = [
  // ---- Phàm Nhân / Tu Sĩ (thường)
  B({ id: 'npc_nongphu_nhan', name: 'Nông Phu Cường Tráng', category: 'phamnhan', realm_index: 0, race_id: 'nhan', talent_id: 'Phàm Thể', stability: 95, body_stats: { hp: 0.01 }, compatibility_tags: ['Thổ'], rarity: 'common', requirements: { realm: 3, world: 0 }, note: 'Thân thể bình thường, vững chắc — chỉ hợp để thử đường Đoạt Xá.' }),
  B({ id: 'npc_thosan_yeu', name: 'Thợ Săn Sơn Lâm', category: 'phamnhan', realm_index: 1, race_id: 'yeu', talent_id: 'Phàm Thể', stability: 85, body_stats: { atk: 0.005, hp: 0.005 }, compatibility_tags: ['Mộc'], rarity: 'common', source: ['quest', 'event'] }),
  B({ id: 'npc_tusi_nhan_luyenkhi', name: 'Tán Tu Luyện Khí', category: 'tusi', realm_index: 1, stage_index: 2, race_id: 'nhan', talent_id: 'Linh Thể', stability: 85, compatibility_tags: ['Thủy'], rarity: 'common' }),
  B({ id: 'npc_tusi_nhan_trucco', name: 'Tán Tu Trúc Cơ', category: 'tusi', realm_index: 2, stage_index: 1, race_id: 'nhan', bloodline_id: 'nhan_hoang', bloodline_level: 1, awaken: 0, talent_id: 'Linh Thể', stability: 82, body_stats: { hp: 0.005, def: 0.005 }, compatibility_tags: ['Mộc', 'Thủy'], rarity: 'common', source: ['quest', 'bicanh'] }),
  B({ id: 'npc_tusi_ma_ketdan', name: 'Ma Tu Kết Đan', category: 'tusi', realm_index: 3, stage_index: 1, race_id: 'ma', bloodline_id: 'huyet_ma', bloodline_level: 1, talent_id: 'Linh Thể', stability: 70, body_stats: { atk: 0.01 }, compatibility_tags: ['Ám', 'Hỏa'], rarity: 'rare', source: ['quest', 'bicanh'], requirements: { realm: 4, world: 0 }, appear: { realm: 3 } }),
  B({ id: 'npc_tusi_linh_nguyenanh', name: 'Linh Tu Nguyên Anh', category: 'tusi', realm_index: 4, stage_index: 1, race_id: 'linh', bloodline_id: 'phong_linh', bloodline_level: 1, awaken: 1, talent_id: 'Huyền Thể', stability: 78, body_stats: { def: 0.005 }, compatibility_tags: ['Phong', 'Mộc'], rarity: 'rare', requirements: { realm: 4, world: 0 }, appear: { realm: 3 } }),
  B({ id: 'npc_tusi_long_hoathan', name: 'Long Duệ Hóa Thần', category: 'tusi', realm_index: 5, stage_index: 0, race_id: 'long', bloodline_id: 'thuong_long', bloodline_level: 1, awaken: 1, talent_id: 'Huyền Thể', stability: 76, body_stats: { hp: 0.01, def: 0.01 }, compatibility_tags: ['Thủy', 'Kim'], rarity: 'rare', source: ['quest', 'bicanh'], requirements: { realm: 5, world: 0 }, appear: { realm: 4 } }),
  // ---- Thiên Kiêu
  B({ id: 'npc_thienkieu_phuong', name: 'Phượng Nữ Thiên Kiêu', category: 'thienkieu', realm_index: 5, stage_index: 2, race_id: 'phuong', bloodline_id: 'chu_tuoc', bloodline_level: 2, awaken: 1, talent_id: 'Hoang Cổ Thánh Thể', stability: 72, body_stats: { atk: 0.015, hp: 0.005 }, compatibility_tags: ['Hỏa', 'Quang'], rarity: 'epic', source: ['bicanh', 'event'], requirements: { realm: 6, world: 0 }, appear: { realm: 5 } }),
  B({ id: 'npc_thienkieu_nhan_chien', name: 'Chiến Thần Thiên Kiêu', category: 'thienkieu', realm_index: 6, stage_index: 1, race_id: 'nhan', bloodline_id: 'chien_than', bloodline_level: 2, awaken: 1, talent_id: 'Hoang Cổ Thánh Thể', variant_id: 'cu1', stability: 74, body_stats: { atk: 0.01, def: 0.01 }, compatibility_tags: ['Kim', 'Hỏa'], rarity: 'epic', source: ['bicanh', 'event'], requirements: { realm: 7, world: 0 }, appear: { realm: 6 } }),
  B({ id: 'npc_thienkieu_linh', name: 'Linh Tử Thiên Kiêu', category: 'thienkieu', realm_index: 7, stage_index: 0, race_id: 'linh', bloodline_id: 'moc_linh', bloodline_level: 2, awaken: 1, talent_id: 'Tiên Thiên Đạo Thể', stability: 70, body_stats: { hp: 0.01, def: 0.005 }, compatibility_tags: ['Mộc', 'Sinh Mệnh'], rarity: 'epic', requirements: { realm: 8, world: 0 }, appear: { realm: 7 } }),
  // ---- Dị Tộc / Cổ Tộc
  B({ id: 'npc_ditoc_yeu_hovuong', name: 'Hổ Vương Dị Tộc', category: 'ditoc', realm_index: 4, stage_index: 3, race_id: 'yeu', bloodline_id: 'ho_vuong', bloodline_level: 2, awaken: 1, talent_id: 'Huyền Thể', stability: 68, body_stats: { atk: 0.015 }, compatibility_tags: ['Kim', 'Phong'], rarity: 'rare', source: ['bicanh', 'boss'], requirements: { realm: 5, world: 0 }, appear: { realm: 4 } }),
  B({ id: 'npc_ditoc_yeu_hoyeu', name: 'Hồ Yêu Dị Tộc', category: 'ditoc', realm_index: 4, stage_index: 0, race_id: 'yeu', bloodline_id: 'ho_yeu', bloodline_level: 1, talent_id: 'Linh Thể', stability: 72, body_stats: { atk: 0.005, hp: 0.005 }, compatibility_tags: ['Ám', 'Phong'], rarity: 'rare', requirements: { realm: 4, world: 0 }, appear: { realm: 3 } }),
  B({ id: 'npc_cotoc_long_hac', name: 'Hắc Long Cổ Tộc', category: 'cotoc', realm_index: 7, stage_index: 1, race_id: 'long', bloodline_id: 'hac_long', bloodline_level: 2, awaken: 1, talent_id: 'Tiên Thiên Đạo Thể', stability: 62, body_stats: { atk: 0.015, hp: 0.01 }, compatibility_tags: ['Ám', 'Hủy Diệt'], rarity: 'epic', source: ['bicanh', 'event'], requirements: { realm: 8, world: 0 }, appear: { realm: 7 } }),
  B({ id: 'npc_cotoc_phuong_nietban', name: 'Niết Bàn Cổ Tộc', category: 'cotoc', realm_index: 8, stage_index: 0, race_id: 'phuong', bloodline_id: 'niet_ban', bloodline_level: 2, awaken: 1, talent_id: 'Tiên Thiên Đạo Thể', stability: 64, body_stats: { hp: 0.015, def: 0.005 }, compatibility_tags: ['Hỏa', 'Sinh Mệnh'], rarity: 'epic', source: ['bicanh', 'event'], requirements: { realm: 9, world: 0 }, appear: { realm: 8 } }),
  B({ id: 'npc_cotoc_ma_coma', name: 'Cổ Ma Thượng Cổ', category: 'cotoc', realm_index: 9, stage_index: 0, race_id: 'ma', bloodline_id: 'co_ma', bloodline_level: 2, awaken: 1, talent_id: 'Hồng Mông Đạo Thể', stability: 58, body_stats: { atk: 0.02, def: 0.005 }, compatibility_tags: ['Ám', 'Hủy Diệt'], rarity: 'legendary', source: ['bicanh', 'event'], requirements: { realm: 10, world: 0 }, appear: { realm: 9 } }),
  // ---- Truyền Thừa Giả
  B({ id: 'npc_truyenthua_nhan_tinhtu', name: 'Truyền Nhân Tinh Tú', category: 'truyenthua', realm_index: 6, stage_index: 2, race_id: 'nhan', bloodline_id: 'nhan_hoang', bloodline_level: 2, awaken: 1, talent_id: 'Hoang Cổ Thánh Thể', stability: 80, body_stats: { hp: 0.01, def: 0.01 }, compatibility_tags: ['Quang', 'Thời Gian'], rarity: 'epic', source: ['truyenthua'], requirements: { realm: 7, world: 0 }, appear: { realm: 6 } }),
  B({ id: 'npc_truyenthua_linh_khong', name: 'Truyền Nhân Không Gian', category: 'truyenthua', realm_index: 8, stage_index: 1, race_id: 'linh', bloodline_id: 'phong_linh', bloodline_level: 2, awaken: 1, talent_id: 'Hồng Mông Đạo Thể', stability: 74, body_stats: { hp: 0.005, def: 0.01 }, compatibility_tags: ['Không Gian', 'Phong'], rarity: 'legendary', source: ['truyenthua'], requirements: { realm: 9, world: 0 }, appear: { realm: 8 } }),
  // ---- Boss Đặc Biệt: có dữ liệu thân thể nhưng KHÓA (possession_allowed=false) cho tới khi người thiết kế duyệt — chứng minh boss không tự biến thành thân thể.
  B({ id: 'boss_longvuong_bichan', name: 'Long Vương Bị Phong Ấn', category: 'boss', realm_index: 9, stage_index: 2, race_id: 'long', bloodline_id: 'thuong_long', bloodline_level: 2, awaken: 1, talent_id: 'Hồng Mông Đạo Thể', stability: 50, body_stats: { hp: 0.02, def: 0.01 }, compatibility_tags: ['Thủy', 'Kim'], rarity: 'legendary', source: ['boss'], requirements: { realm: 10, world: 0 }, appear: { realm: 9 }, possession_allowed: false, note: 'Chỉ mở khi có cấu hình possession_allowed + sự kiện được duyệt.' }),
  B({ id: 'boss_matton_tamma', name: 'Ma Tôn Tàn Hồn', category: 'boss', realm_index: 10, stage_index: 0, race_id: 'ma', bloodline_id: 'huyet_ma', bloodline_level: 2, awaken: 1, talent_id: 'Hồng Mông Đạo Thể', stability: 45, body_stats: { atk: 0.02 }, compatibility_tags: ['Ám', 'Hủy Diệt'], rarity: 'legendary', source: ['boss'], requirements: { realm: 11, world: 0 }, appear: { realm: 10 }, possession_allowed: false, note: 'Bị khóa — chưa có quyết định cân bằng.' }),
];

const byId = new Map(BODIES.map((b) => [b.id, b]));
const get = (id) => byId.get(String(id)) || null;

/** Kiểm tra mọi ID tham chiếu có THẬT trong source. Trả mảng lỗi (rỗng = hợp lệ). */
function validate() {
  const errs = [];
  const R = require('./race21').RACES; const K = require('../game/constants'); const T = require('../game/talent');
  const tcNames = new Set(K.THE_CHAT.map((t) => t.name));
  const seen = new Set();
  for (const b of BODIES) {
    const at = `[${b.id}]`;
    if (!/^[a-z0-9_]+$/.test(b.id) || seen.has(b.id)) errs.push(`${at} id trống/trùng`); seen.add(b.id);
    if (!b.name) errs.push(`${at} thiếu tên`);
    if (!CATEGORIES[b.category]) errs.push(`${at} category lạ: ${b.category}`);
    if (!RARITY[b.rarity]) errs.push(`${at} rarity lạ: ${b.rarity}`);
    if (!K.REALMS[b.realm_index]) errs.push(`${at} realm_index không có`);
    const race = R[b.race_id]; if (!race) errs.push(`${at} race_id không có thật: ${b.race_id}`);
    if (b.bloodline_id && !(race && race.bloodlines[b.bloodline_id])) errs.push(`${at} bloodline_id không thuộc tộc ${b.race_id}: ${b.bloodline_id}`);
    if (!tcNames.has(b.talent_id)) errs.push(`${at} talent_id không có thật: ${b.talent_id}`);
    if (b.variant_id && !T.variantById(b.variant_id)) errs.push(`${at} variant_id không có thật: ${b.variant_id}`);
    if (b.bloodline_level < 0 || b.bloodline_level > 5 || (b.bloodline_level > 0 && !b.bloodline_id)) errs.push(`${at} bloodline_level sai`);
    for (const [k, v] of Object.entries(b.body_stats || {})) if (!['atk', 'def', 'hp'].includes(k) || !(v >= 0 && v <= 0.03)) errs.push(`${at} body_stats.${k} ngoài 0..0.03`);
    if (!(b.stability >= 0 && b.stability <= 100)) errs.push(`${at} stability ngoài 0..100`);
  }
  return errs;
}
module.exports = { CATEGORIES, RARITY, BODIES, get, validate };
