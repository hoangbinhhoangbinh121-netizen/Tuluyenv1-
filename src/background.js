'use strict';
/** Các vòng lặp nền (random công pháp/đan dược, event, tông môn chiến...) — sẽ gắn dần khi port xong từng module. */
const fs = require('node:fs');
const path = require('node:path');
const D = require('./db');

const AUTO_BACKUP_HOURS = Number(process.env.AUTO_BACKUP_HOURS || 6);   // 0 = tắt

function startBackground(client) {
  // giám sát độ trễ vòng lặp sự kiện. Nếu bị chặn >1 giây (VACUUM backup, truy vấn nặng, host quá tải) → cảnh báo kèm số liệu,
  // giúp biết vì sao lượt bấm hết hạn (lỗi 10062). Chỉ cảnh báo tối đa 1 lần / 30 giây.
  { let last = Date.now(); let lastWarn = 0;
    setInterval(() => { const now = Date.now(); const lag = now - last - 500; last = now;
      if (lag > 1000 && now - lastWarn > 30000) { lastWarn = now; const m = process.memoryUsage();
        console.warn(`🐢 Vòng lặp bị chặn ~${lag}ms (RAM ${(m.rss / 1048576).toFixed(0)}MB, heap ${(m.heapUsed / 1048576).toFixed(0)}MB) — lượt bấm trong lúc này có thể báo "Unknown interaction".`); } }, 500).unref(); }

  // Một Ngày Đại Phú: kiểm tra mở/khoá event + cập nhật giá theo chu kỳ.
  const DP = require('./game/daiphu');
  const MT = require('./game/maintenance');   // bảo trì toàn bot → các vòng nền làm đổi dữ liệu game tạm dừng
  const guard = (name, fn) => () => { if (MT.isOn()) return; try { fn(); } catch (e) { console.error(`⚠️ ${name} lỗi:`, e.message); } };
  setInterval(guard('daiphu_state', DP.stateTick), DP.STATE_CHECK * 1000).unref();
  setInterval(guard('daiphu_market', DP.marketTick), DP.MARKET_CYCLE * 1000).unref();
  // Bế Quan Treo: v14.2 không còn giới hạn giờ (TREO_MAX_HOURS = 0 → sweepExpired là no-op); giữ vòng quét phòng khi admin bật lại giới hạn.
  const TQ = require('./game/treoquan');
  setInterval(guard('treo_sweep', () => TQ.sweepExpired()), 60 * 1000).unref();
  guard('treo_sweep', () => TQ.sweepExpired())();
  // Linh Hồn (Đoạt Xá · Trùng Sinh): nạp danh mục thân thể NPC khi khởi động, rồi dọn định kỳ 5 phút — lời mời/nhiệm vụ quá hạn, thân thể giữ chỗ treo, hồ sơ trỏ sai.
  // Mỗi bước có try/catch riêng; KHÔNG tự hoàn tất giao dịch dở (Dung Hợp/Chuyển Sinh luôn cần người chơi xác nhận); bảo trì → tạm dừng.
  { const SL = require('./game/soulLifecycle'); const SB = require('./game/soulBody'); const Soul = require('./game/soul');
    try { const r = SB.syncCatalog(); if (r.added) console.log(`🔮 Linh Hồn: nạp ${r.added}/${r.total} thân thể NPC.`); } catch (e) { console.error('⚠️ soul_catalog lỗi:', e.message); }
    const sweep = () => { if (!Soul.enabled()) return; const r = SL.sweep(); if (r.offers || r.quests || r.bodies || r.repaired) console.log(`🔮 Linh Hồn dọn dẹp: lời mời ${r.offers} · nhiệm vụ ${r.quests} · thân thể ${r.bodies} · sửa ${r.repaired}`); };
    setInterval(guard('soul_sweep', sweep), 5 * 60 * 1000).unref(); guard('soul_sweep', sweep)(); }
  // Đoạt Xá người chơi: báo trước (tin nhắn riêng) → thực thi khi hết hạn từ chối → báo kết quả. Lỗi 1 lần không làm sập vòng lặp; bảo trì → tạm dừng.
  { const Soul2 = require('./game/soul'); let busy = false;
    setInterval(async () => { if (busy || MT.isOn() || !Soul2.enabled()) return; busy = true; try { const r = await require('./ui/soulPlunderNotify').tick(client); if (r.executed) console.log(`🗡️ Đoạt Xá người chơi: thực thi ${r.executed}, báo kết quả ${r.results}`); } catch (e) { console.error('⚠️ plunder_tick lỗi:', e.message); } finally { busy = false; } }, 30 * 1000).unref(); }
  // Đạo Hữu NPC 🤖: tạo đủ NPC khi khởi động rồi cho họ tự tu luyện/đột phá mỗi 5 phút (lõi đột phá thật, có trần cảnh giới). Lỗi 1 NPC không làm sập vòng; bảo trì → tạm dừng.
  { const NPC = require('./game/daohuuNpc');
    const boot = () => { if (!NPC.enabled()) return; const r = NPC.seed(); if (r.created) console.log(`🤖 Đạo Hữu NPC: tạo ${r.created} đạo hữu (hoạt động ${r.active}).`); };
    try { boot(); } catch (e) { console.error('⚠️ npc_seed lỗi:', e.message); }
    setInterval(guard('npc_tick', () => { const r = NPC.tick(); if (r.advanced) console.log(`🤖 Đạo Hữu NPC: ${r.advanced} vị vừa đột phá.`); }), 5 * 60 * 1000).unref(); }
  // tự nhận thành phẩm nghề (đan/khí/trận…) khi lò xong — kho + EXP được cộng ngay, không cần bấm "Nhận".
  { const X = require('./game/craft17'); setInterval(guard('craft_autoclaim', () => X.autoClaimReady()), 20 * 1000).unref(); }
  // Vòng chấm điểm Tông Môn Chiến — mỗi 10 giây cho mọi trận đang active.
  const W = require('./game/sectwar'); const SV = require('./ui/sectWarViews');
  setInterval(async () => {
    if (MT.isOn()) return;
    try { for (const f of W.runTick()) await SV.announceFinished(client, f); }
    catch (e) { console.error('⚠️ sect_war_tick lỗi:', e.message); }
  }, W.TICK_SECONDS * 1000).unref();
  // Boss Thế Giới v7: hết hạn → trốn thoát + làm mới bảng đếm lùi.
  const BV = require('./ui/bossViews');
  setInterval(() => { if (MT.isOn()) return; BV.tick(client).catch((e) => console.error('⚠️ boss_tick lỗi:', e.message)); }, 15000).unref();
  // sự kiện thế giới (Dị Biến / Truyền Thừa / Đế Cảnh / Siêu Thoát) + dọn Bí Cảnh Tiên Giới treo — mỗi 60 giây.
  const EVV = require('./ui/event19Views');
  setInterval(() => { if (MT.isOn()) return; EVV.tick(client).catch((e) => console.error('⚠️ ev19_tick lỗi:', e.message)); }, 60000).unref();
  // Xoay vòng tên/mô tả Công Pháp + Đan Dược mỗi 5 phút (Gemini, có fallback local).
  const CP = require('./game/congphap'); const Dan = require('./game/dan'); const CDn = require('./game/cooldowns');
  const loop = (name, fn, sec) => {
    const tick = async () => { if (MT.isOn()) return; try { await fn(); } catch (e) { console.error(`⚠️ ${name} lỗi:`, e.message); } };
    tick(); setInterval(tick, sec * 1000).unref();
  };
  loop('congphap_rotate', CP.refreshRotatingCongphap, CDn.CONGPHAP_ROTATE_SECONDS);

  if (AUTO_BACKUP_HOURS > 0) {
    const { makeBackup, listBackups } = require('./commands/admin');
    const run = () => {
      try {
        const G = require('./db/diskguard');
        G.pruneBackups();                       // dọn bản cũ TRƯỚC khi tạo bản mới
        if (!G.canBackup()) { console.warn(`⚠️ Bỏ qua auto-backup vì ổ đĩa sắp đầy — ${G.report().text}`); return; }
        const dir = path.join(path.dirname(D.DB_PATH), 'db_backups'); fs.mkdirSync(dir, { recursive: true });
        const n = new Date(); const p = (x) => String(x).padStart(2, '0');
        makeBackup(path.join(dir, `tutien_auto_${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}_${p(n.getHours())}${p(n.getMinutes())}.db`));
        G.pruneBackups();
      } catch (e) { console.error('⚠️ Auto-backup lỗi:', e.message); }
    };
    setInterval(run, AUTO_BACKUP_HOURS * 3600 * 1000).unref();
    setTimeout(run, 60 * 1000).unref();   // có ngay 1 bản mới nhất sau khi bot khởi động (bản cũ tự bị xoá)
    console.log(`💾 Tự sao lưu DB mỗi ${AUTO_BACKUP_HOURS}h — luôn chỉ giữ bản MỚI NHẤT, bản cũ tự động xoá.`);
  }
}
module.exports = { startBackground };
