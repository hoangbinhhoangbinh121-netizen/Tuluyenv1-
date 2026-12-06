'use strict';
/**
 * Sổ Đế Giả + thông báo "Đế Giả Giáng Lâm" v22.6 (đồng bộ với Chứng Đạo V19 — KHÔNG thay logic Đế Kiếp).
 *  • record(): gọi ĐÚNG MỘT LẦN trong transaction thắng Đế Kiếp (chungdao19.finish) — INSERT OR IGNORE theo user_id ⇒ mở lại giao diện / lặp thao tác / tải lại bot không ghi lần hai.
 *  • announce(): giành quyền gửi bằng UPDATE có điều kiện (ann_state 0→1), gửi xong → 2 (đã gửi) / 3 (không có kênh thế giới) / 0 (lỗi gửi → thử lại lúc khởi động). Không bao giờ gửi hai lần.
 *  • announcePending(): lúc bot khởi động bù thông báo còn treo (thắng nhưng bot tắt trước khi gửi). Tiên Đế có từ trước V22.6 được ghi sổ lặng lẽ (legacy=1, ann_state=3) — KHÔNG thông báo bù.
 *  • Sổ này cấp dữ liệu cho: Đế Giả Bảng (Thiên Kiêu Bảng), dòng thành tích ở hồ sơ/tab Chứng Đạo, thống kê toàn server, "người đầu tiên chứng đạo".
 */
// Nạp discord.js NGAY khi khởi động (nếu host dọn mất node_modules giữa chừng thì lần nạp "lười" lúc chạy sẽ lỗi `Cannot find module`).
const DJS = (() => { try { return require('discord.js'); } catch (_) { return null; } })();
const D = require('../db');
const R = require('./realm');
const Cu = require('./cultivator');
const FX = require('./fx19');
const { now } = require('../util');

const PENDING = 0; const SENDING = 1; const SENT = 2; const SKIPPED = 3;
const STALE_SENDING = 600;   // giây: đang gửi quá lâu (bot sập giữa chừng) → coi là bỏ qua, KHÔNG gửi lại (tránh trùng)

/** Ghi sổ Tiên Đế cũ (trước V22.6) một cách lặng lẽ; bỏ qua exceptId (người đang thắng). Idempotent. */
function backfillLegacy(exceptId = '') {
  const rows = D.all('SELECT user_id, passed_at FROM de19_state WHERE (passed_at IS NOT NULL OR grand = 1) AND user_id <> ? AND user_id NOT IN (SELECT user_id FROM de226_emperors) ORDER BY COALESCE(passed_at, 0), user_id', String(exceptId));
  for (const r of rows) {
    const seq = D.get('SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM de226_emperors').n;
    D.run('INSERT OR IGNORE INTO de226_emperors (user_id, seq, ts, guild_id, legacy, first, ann_state, ann_ts) VALUES (?,?,?,?,1,?,3,0)', r.user_id, seq, r.passed_at || 0, '', seq === 1 ? 1 : 0);
  }
  return rows.length;
}
/** Ghi nhận người vừa chứng đạo (gọi trong transaction thắng). → { seq, first, isNew } */
function record(userId, guildId = '') {
  const u = String(userId);
  backfillLegacy(u);
  const ex = D.get('SELECT * FROM de226_emperors WHERE user_id = ?', u);
  if (ex) return { seq: ex.seq, first: !!ex.first, isNew: false };
  const seq = D.get('SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM de226_emperors').n;
  const first = seq === 1 ? 1 : 0;
  D.run('INSERT INTO de226_emperors (user_id, seq, ts, guild_id, legacy, first, ann_state) VALUES (?,?,?,?,0,?,0)', u, seq, now(), String(guildId || ''), first);
  return { seq, first: !!first, isNew: true };
}
const infoOf = (userId) => D.get('SELECT * FROM de226_emperors WHERE user_id = ?', String(userId)) || null;
const total = () => D.get('SELECT COUNT(*) AS n FROM de226_emperors').n;
const firstEmperor = () => D.get('SELECT * FROM de226_emperors WHERE first = 1 ORDER BY seq LIMIT 1') || null;
/** Đế Giả Bảng: theo thứ tự chứng đạo (seq), ẩn người bị ẩn khỏi bảng xếp hạng. */
function rankList(n = 10) {
  let sqlNot = ''; try { sqlNot = require('./lbHide').sqlNot('user_id'); } catch (_) { sqlNot = ''; }
  return D.all(`SELECT * FROM de226_emperors WHERE 1 = 1${sqlNot} ORDER BY seq LIMIT ?`, n).map((r) => {
    const row = Cu.getCultivator(r.user_id); const s = FX.raw(r.user_id);
    return { ...r, hieu: FX.hieuOf(r.user_id), dao: s && s.de_dao && FX.DE_DAO[s.de_dao] ? FX.DE_DAO[s.de_dao].name : null, realm: row ? R.realmDisplay(row.realm_index, row.stage_index, true) : '' };
  });
}
const badgeLine = (userId) => {
  const r = infoOf(userId); if (!r) return null;
  return `👑 Đế Giả thứ **${r.seq}** của chư thiên${r.first ? ' — **Người Đầu Tiên Chứng Đạo**' : ''}${r.ts ? ` · <t:${Math.floor(r.ts)}:D>` : ''}`;
};

// ------------------------------------------------------------------ thông báo toàn server
const NONE = { hieu: 'Chưa lập Đế Hiệu', dao: 'Chưa chọn Đế Đạo' };
/** Nội dung đúng mẫu spec. name = tên hiển thị của người chơi. */
function buildText(userId, name) {
  const row = Cu.getCultivator(userId); const s = FX.raw(userId);
  const realm = row ? R.realmDisplay(row.realm_index, row.stage_index, true) : 'Tiên Đế';
  const title = FX.hieuOf(userId) || NONE.hieu; const path = s && s.de_dao && FX.DE_DAO[s.de_dao] ? FX.DE_DAO[s.de_dao].name : NONE.dao;
  return `Giữa muôn vàn đại đạo, vượt qua mười hai tầng Đế Kiếp, phá vỡ xiềng xích thiên mệnh, hôm nay **${name}** đã thành công chứng đạo, bước lên Đế Cảnh!\n\n`
    + 'Từ nay, danh xưng của vị đạo hữu ấy được khắc ghi vào **Đế Đạo Thiên Bi**, uy danh vang vọng chư thiên, vạn giới cùng chứng kiến!\n\n'
    + `👑 **${name}** – Chính thức chứng đạo thành Đế!\n\n📜 Cảnh giới: **${realm}**\n\n⚔️ Đế Hiệu: **${title}**\n\n🌠 Đế Đạo: **${path}**\n\n`
    + 'Đế vị đã thành, đại đạo lưu danh. Từ hôm nay, chư thiên lại có thêm một vị Đế Giả!';
}
function buildEmbed(userId, name) {
  const { EmbedBuilder } = (DJS || require('discord.js')); const rec = infoOf(userId) || { seq: 0, first: 0 };
  const e = new EmbedBuilder().setColor(0xf1c40f).setTitle('🌌 THIÊN ĐỊA CHẤN ĐỘNG – ĐẾ GIẢ GIÁNG LÂM!').setDescription(buildText(userId, name).slice(0, 4000)).setTimestamp();
  const foot = [`Vị Đế Giả thứ ${rec.seq}`, `Chư thiên hiện có ${total()} Đế Giả`]; if (rec.first) foot.unshift('🥇 NGƯỜI ĐẦU TIÊN CHỨNG ĐẠO');
  e.setFooter({ text: foot.join(' · ') });
  return e;
}
/** Gửi thông báo (nếu chưa gửi). → 'sent' | 'dup' | 'skipped' | 'retry'. nameFn(userId) → Promise<string>. */
async function announce(client, userId, { name = null } = {}) {
  const u = String(userId); const rec = infoOf(u);
  if (!rec || rec.legacy) return 'dup';
  const got = D.run('UPDATE de226_emperors SET ann_state = ?, ann_ts = ? WHERE user_id = ? AND ann_state = ?', SENDING, now(), u, PENDING);
  if (got.changes !== 1) return 'dup';                                         // đã gửi / đang gửi / bỏ qua — KHÔNG gửi lại
  try {
    const WC = require('../ui/worldChannel');
    if (!rec.guild_id || !WC.get(rec.guild_id)) { D.run('UPDATE de226_emperors SET ann_state = ? WHERE user_id = ?', SKIPPED, u); return 'skipped'; }
    let nm = name; if (!nm && client) { try { const us = await client.users.fetch(u); nm = us.displayName || us.username; } catch (_) { /* dùng mention */ } }
    const emb = buildEmbed(u, nm || `<@${u}>`);
    let files = null; try { const CFX = require('../ui/chungdaoFx'); const d = CFX.dress({ embeds: [emb] }, { image: 'anim_than_quang.gif', thumb: 'de_an.png' }); files = d.files || null; } catch (_) { files = null; }   // GIF chứng đạo (thiếu file → chỉ chữ)
    const ok = await WC.announceWorld(client, rec.guild_id, emb, { files });
    D.run('UPDATE de226_emperors SET ann_state = ?, ann_ts = ? WHERE user_id = ?', ok ? SENT : PENDING, now(), u);
    return ok ? 'sent' : 'retry';
  } catch (e) { console.error('⚠️ thông báo Đế Giả:', e.message); try { D.run('UPDATE de226_emperors SET ann_state = ? WHERE user_id = ?', PENDING, u); } catch (_) { /* bỏ qua */ } return 'retry'; }
}
/** Lúc khởi động: bù thông báo còn treo (không bù Tiên Đế cũ; không gửi lại thông báo đã gửi). */
async function announcePending(client) {
  try {
    D.run('UPDATE de226_emperors SET ann_state = ? WHERE ann_state = ? AND ann_ts < ?', SKIPPED, SENDING, now() - STALE_SENDING);
    backfillLegacy();
    const rows = D.all('SELECT user_id FROM de226_emperors WHERE legacy = 0 AND ann_state = ? ORDER BY seq', PENDING);
    const out = []; for (const r of rows) out.push([r.user_id, await announce(client, r.user_id)]);
    return out;
  } catch (e) { console.error('⚠️ announcePending:', e.message); return []; }
}
module.exports = { record, backfillLegacy, infoOf, total, firstEmperor, rankList, badgeLine, buildText, buildEmbed, announce, announcePending, PENDING, SENDING, SENT, SKIPPED };
