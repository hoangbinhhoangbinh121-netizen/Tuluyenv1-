'use strict';
require('dotenv').config();
const AC = require('./autoconfig');
AC.applyDefaults();   // điền mọi biến còn thiếu bằng mặc định — chỉ cần mỗi DISCORD_TOKEN
const { Client, GatewayIntentBits, Partials, Events, REST, Routes, MessageFlags } = require('discord.js');
const D = require('./db');
const { syncPixelEmoji, applyEmojiFallbacks, continuePixelSyncInBackground } = require('./game/emoji');
const { wrapInteraction } = require('./ui/skin');
const kit = require('./ui/kit');
const F = require('./commands/framework');
require('./commands/basic');
require('./commands/treoquan');
require('./commands/baotri');
require('./commands/chuoi');
require('./commands/talent');
require('./commands/race');   // v21.5 /chungtoc
require('./commands/adminTuChat');
require('./commands/guideTalent');
require('./commands/guideSoul');
require('./commands/daohuu');   // v22.10 Đạo Hữu NPC
require('./commands/admin');
require('./commands/adminXem');
require('./commands/dan');
require('./commands/nghe');
require('./commands/quantri');
require('./commands/pets');
require('./commands/kho');
require('./commands/gifcode226');   // GIFCODE (/nhapgifcode + lệnh quản trị/tiền tố) + Rương Chứng Đạo
require('./ui/chest226Views');
require('./commands/chiendau');
require('./commands/phithang');
require('./commands/sect');
require('./commands/social');
require('./commands/pvp');
require('./commands/sectwar');
require('./commands/daiphu');
require('./commands/guide');
require('./commands/shop21');   // Cửa Hàng Nguyên Bảo + Nạp
require('./commands/tiengioi19');   // Bí Cảnh Tiên Giới · Chứng Đạo · Bản Mệnh · Sự kiện thế giới
require('./commands/soul');   // Đoạt Xá · Hiến Thân · Trùng Sinh · Lục Đạo Luân Hồi (lệnh tiền tố)
const { startBackground } = require('./background');

const TOKEN = process.env.DISCORD_TOKEN;
// Bản Python mặc định dùng tiền tố "?" (vd ?tuluyen); lệnh admin ẩn dùng "!" → chấp nhận cả hai. Đổi bằng COMMAND_PREFIX="?,!,."
const PREFIXES = String(process.env.COMMAND_PREFIX || '?,!').split(/[,\s]+/).filter(Boolean);
const GUILD_ID = process.env.GUILD_ID || '';
const USE_PREFIX = (process.env.ENABLE_PREFIX_COMMANDS || '1') !== '0';

async function registerSlash(client) {
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  return AC.registerSlashAuto({
    rest, Routes, clientId: client.user.id, body: F.buildSlashJson(),
    guildIds: [...client.guilds.cache.keys()], onlyGuildId: GUILD_ID,
  });
}

let OWNER_ID = null;
/** Chủ bot (người tạo ứng dụng trên Developer Portal) tự động thành admin — không cần ADMIN_IDS. */
async function detectOwner(client) {
  try {
    const app = await client.application.fetch();
    OWNER_ID = AC.detectOwnerId(app);
    if (OWNER_ID && require('./game/constants').addAdmin(OWNER_ID)) console.log(`👑 Chủ bot ${OWNER_ID} đã tự động là admin.`);
  } catch (e) { console.warn('ℹ️ Không dò được chủ bot (dùng ADMIN_IDS nếu cần):', e.message); }
}

const BOT_VERSION = require('../package.json').version;

/** Gửi lỗi (mã + stack rút gọn) vào kênh ERROR_LOG_CHANNEL_ID hoặc DM các admin nếu ERROR_DM_ADMINS=1 — admin khỏi phải mở console. */
function installErrorReporter(client) {
  const chId = process.env.ERROR_LOG_CHANNEL_ID; const dm = (process.env.ERROR_DM_ADMINS || '0') === '1';
  if (!chId && !dm) return;
  let last = 0;
  require('./errorlog').setReporter(async (code, where, msg) => {
    const gap = chId ? 3000 : 5 * 60 * 1000;      // kênh: 3 giây · nhắn riêng chủ bot: 5 phút (khỏi bị ngập tin)
    if (Date.now() - last < gap) return; last = Date.now();
    if (code === 'mang') return;
    const text = `⚠️ **Lỗi \`${code}\`** tại \`${where}\`\n\`\`\`\n${String(msg).slice(0, 1500)}\n\`\`\`\nGõ \`/loigannhat\` để xem thêm. Nếu lỗi \`database or disk is full\`: gõ \`/dungluong\`.`;
    try {
      if (chId) { const ch = await client.channels.fetch(chId); await ch.send({ content: text }); }
      else if (OWNER_ID) { const u = await client.users.fetch(OWNER_ID); await u.send({ content: text }); }
    } catch (_) { /* không gửi được thì thôi */ }
  });
}

function buildClient({ content: withContent, members: USE_MEMBERS }) {
  const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages];
  if (withContent) intents.push(GatewayIntentBits.MessageContent);
  if (USE_MEMBERS) intents.push(GatewayIntentBits.GuildMembers);
  const client = new Client({ intents, partials: [Partials.Channel] });

  client.on(Events.Error, (e) => require('./errorlog').logError('discord.js client', e));            // không để lỗi mạng của gateway làm sập tiến trình
  client.on(Events.ShardError, (e) => require('./errorlog').logError('gateway shard', e));
  client.once(Events.ClientReady, async (c) => {
    console.log(`🤖 Đăng nhập: ${c.user.tag} (bản #${require('./instance').ID}) — nếu thấy tên bot này đăng nhập ở NƠI KHÁC với cùng token thì sẽ trả lời trùng/xen kẽ.`);
    await applyEmojiFallbacks(c);
    continuePixelSyncInBackground();
    installErrorReporter(c);
    try { const n = await require('./game/pvp').recoverStale(c); const rv = require('./game/pvp').recoverStale.last || {}; if (n) console.log(`⚔️ PvP: huỷ ${n} trận đang dở do khởi động lại (không ai mất gì).`); if (rv.resumed) console.log(`⚔️ PvP: khôi phục ${rv.resumed} trận đang dở.`); } catch (e) { console.warn('⚠️ PvP recoverStale:', e.message); }
    try { const B19 = require('./game/bicanh19'); B19.sweepLobbies(); B19.sweepStale(); setInterval(() => { try { B19.sweepLobbies(); B19.sweepStale(); } catch (e) { console.warn('⚠️ bc19 sweep:', e.message); } }, 5 * 60 * 1000).unref(); } catch (e) { console.warn('⚠️ bc19 sweep init:', e.message); }   // dọn phòng chờ/lần vào treo → không ai bị kẹt
    try { if (require('./game/maintenance').isOn()) { c.user.setPresence({ status: 'dnd', activities: [{ name: '🛠️ Đang bảo trì' }] }); console.log('🛠️ Bot đang ở chế độ BẢO TRÌ (admin gõ /baotri để tắt).'); } } catch (_) { /* bỏ qua */ }
    await detectOwner(c);
    try {   // mã hệ thống (DEDAO2026, THIENAN2026 — mỗi mã tạo ĐÚNG 1 lần) · kiểm tra gói Rương Chứng Đạo · bù thông báo Đế Giả còn treo (không gửi lại cái đã gửi)
      const bad = require('./game/chest226').validatePacks(); if (bad.length) console.error('❌ Rương Chứng Đạo: gói lỗi —', bad.join(' | '));
      else require('./game/gifcode').ensureSystemCodes();
      const pend = await require('./game/emperor226').announcePending(c); if (pend.length) console.log(`🌌 Đế Giả: xử lý ${pend.length} thông báo còn treo.`);
    } catch (e) { console.error('⚠️ khởi động Gifcode/Đế Giả:', e.message); }
    try { await registerSlash(c); } catch (e) { console.error('❌ Đăng ký slash lỗi:', e.message, '— kiểm tra bot đã được mời với quyền "applications.commands" (và GUILD_ID nếu có đặt).'); }
    startBackground(client);
  });
  // Server mới mời bot vào → lệnh slash hiện ngay (chỉ khi không ghim GUILD_ID).
  client.on(Events.GuildCreate, async (g) => {
    if (GUILD_ID) return;
    try { await new REST({ version: '10' }).setToken(TOKEN).put(Routes.applicationGuildCommands(client.user.id, g.id), { body: F.buildSlashJson() }); console.log(`✅ Đã đăng ký lệnh slash cho server mới ${g.id}.`); }
    catch (e) { console.warn(`⚠️ Server mới ${g.id}: ${e.message}`); }
  });
  client.on(Events.InteractionCreate, async (i) => {
    try {
      // đo độ trễ nhận lượt bấm (Discord cho đúng 3 giây). Trễ nhiều = host/mạng chậm hoặc vòng lặp bị chặn.
      { const age = Date.now() - i.createdTimestamp; if (age > 2000) console.warn(`⏱️ Nhận lượt bấm trễ ${age}ms (${i.isChatInputCommand() ? '/' + i.commandName : i.customId || i.type}) — host/mạng chậm hoặc bot đang bận.`); }
      wrapInteraction(i);   // phản hồi luôn đi qua lớp đồng bộ giao diện + chống lỗi "đã trả lời"
      if (i.isChatInputCommand()) await F.handleSlash(i);
      else if ((i.isModalSubmit() || i.isMessageComponent()) && require('./game/maintenance').isOn()) {
        // bảo trì toàn bot — nút bấm / menu / modal cũ cũng bị chặn
        const M = require('./game/maintenance');
        try { await i.reply({ embeds: [M.notice()], flags: MessageFlags.Ephemeral }); } catch (_) { try { await i.followUp({ embeds: [M.notice()], flags: MessageFlags.Ephemeral }); } catch (_2) { /* hết hạn */ } }
      }
      else if (i.isModalSubmit()) await kit.routeModal(i);
      else if (i.isMessageComponent()) await kit.routeComponent(i);
    } catch (e) { require('./errorlog').logError('interactionCreate', e); }
  });
  if (USE_MEMBERS) client.on(Events.GuildMemberRemove, (m) => {
    try {
      const W = require('./game/sectwar');
      for (const war of W.getActiveWars(m.guild.id)) {
        const part = W.getParticipant(war.war_id, m.id);
        if (part && part.node_key) W.moveToNode(war.war_id, m.id, part.sect_id, null);
      }
    } catch (e) { console.error('⚠️ GuildMemberRemove:', e.message); }
  });
  if (withContent) client.on(Events.MessageCreate, async (m) => {
    try {
      if (await require('./commands/hiddenAdmin').handleHiddenAdmin(m)) return;
      // `.od <vật phẩm>` luôn dùng được với tiền tố "." dù COMMAND_PREFIX chỉ đặt "!" hoặc "?" (chỉ lệnh od, không mở tiền tố "." cho lệnh khác)
      if (/^\.od(\s|$)/i.test(m.content || '')) { await F.handlePrefix(m, ['.']); return; }
      await F.handlePrefix(m, PREFIXES);
    } catch (e) { require('./errorlog').logError('messageCreate', e); }
  });
  return client;
}

async function main() {
  { const I = require('./instance'); console.log(`🌸 Thiên Tông Bot v${BOT_VERSION} — bản #${I.ID} · PID ${process.pid} · Node ${process.version}`); }
  if (!TOKEN) {
    console.error('❌ Thiếu DISCORD_TOKEN. Hãy tạo file .env (hoặc mục Startup/Variables của host) với dòng:  DISCORD_TOKEN=token_bot_cua_ban');
    process.exit(1);
  }
  if (/\s|^["']|["']$/.test(TOKEN)) console.warn('⚠️ DISCORD_TOKEN có dấu cách/dấu nháy thừa — hãy xoá đi nếu bot không đăng nhập được.');
  const driver = D.initDb();
  console.log(`🗄️ SQLite: ${D.DB_PATH} (driver: ${driver})`);
  // PHẢI chạy đầu tiên (trước mọi thao tác đọc nhân vật): chuyển Tiên Đế cũ (cảnh giới 14) → Tiên Đế mới (cảnh giới 19, Viên Mãn). Có sao lưu + chống chạy lặp.
  try {
    const m = require('./game/migrateV18').run();
    if (m.aborted) { console.error(m.error); console.error('⛔ Dừng khởi động để bảo vệ dữ liệu: hãy kiểm tra dung lượng ổ đĩa/quyền ghi thư mục db_backups rồi chạy lại.'); process.exit(1); }
    console.log(m.skipped ? '🌌 Cảnh giới: đã migrate trước đó.' : `🌌 Cảnh giới: chuyển ${m.moved} người Tiên Đế cũ → Tiên Đế (Viên Mãn)${m.assumed ? ' [dữ liệu đã ở dạng mới]' : ''}. Sao lưu: ${m.backup || '—'}`);
  } catch (e) { console.error('🚨 migrate cảnh giới lỗi — dừng để bảo vệ dữ liệu:', e); process.exit(1); }
  try { const m = require('./game/talentOps').migrateAll(); console.log(`🧬 Thể Chất/Linh Căn: ${m.total} nhân vật, đã đồng bộ hồ sơ cho ${m.written} người.`); } catch (e) { console.error('⚠️ migrate Thể Chất/Linh Căn:', e); }
  try { const m = require('./game/talentOps').seedResonances(); console.log(m.skipped ? '🧬 Cộng Hưởng: đã ghi nhớ trước đó.' : `🧬 Cộng Hưởng: ghi nhớ ${m.n} cộng hưởng đang hoạt động (không thông báo lại).`); } catch (e) { console.error('⚠️ seed cộng hưởng:', e); }
  try { const n = require('./game/pets').migrateAll(); console.log(`🐾 Linh Thú: đã chuyển đổi ${n} Linh Thú kiểu cũ sang hệ thống mới.`); } catch (e) { console.error('⚠️ migrate Linh Thú:', e.message); }
  try { const m = require('./game/migrateV16').run(); console.log(m.skipped ? '📜 Công Pháp: đã migrate trước đó.' : `📜 Công Pháp: chuẩn hoá ${m.fixed}/${m.players} người có công pháp (bỏ ô lỗi: ${m.cleaned}). Sao lưu: ${m.backup || 'KHÔNG sao lưu được — xem log'}`); } catch (e) { console.error('⚠️ migrate Công Pháp:', e.message); }
  try { const m = require('./game/migrateV17').run(); console.log(m.skipped ? '🏮 Bách Nghề: đã migrate trước đó.' : `🏮 Bách Nghề: ${m.players} người chơi, dữ liệu gốc nguyên vẹn (${m.ok ? 'đối chiếu KHỚP' : 'LỆCH — xem log'}). Sao lưu: ${m.backup || 'KHÔNG sao lưu được — xem log'}`); } catch (e) { console.error('⚠️ migrate Bách Nghề:', e.message); }
  try { const m = require('./game/migrateV20').run(); console.log(m.skipped ? '🏮 Đại Hoàn Thiện Nghề Nghiệp: đã migrate trước đó.' : m.aborted ? m.error : `🏮 Đại Hoàn Thiện Nghề Nghiệp: thêm ${m.tables.length} bảng mới, ${m.players} người chơi giữ nguyên (sao lưu ${m.backup}).`); } catch (e) { console.error('⚠️ migrate nghề nghiệp (bot vẫn chạy — chỉ thêm bảng):', e.message); }
  try { const m = require('./game/thanGioi').run(); if (m.aborted) console.error(m.error); else if (m.moved) console.log(`🚧 Thần Giới chưa mở: đã hạ ${m.moved} người từ Thần Giới xuống Tiên Giới (sao lưu ${m.backup}).`); } catch (e) { console.error('⚠️ hạ Thần Giới:', e.message); }
  try { const AC227 = require('./game/autocap227'); setInterval(() => { try { const r = AC227.tick(); if (r && r.aborted) console.warn(r.error); else if (r && r.fixed) console.log(`🛠️ Tự bù đột phá +0 (định kỳ): đã bù cho ${r.fixed} người.${r.backup ? ` Sao lưu: ${r.backup}` : ''}`); } catch (e) { console.warn('⚠️ quét bù đột phá:', e.message); } }, 10 * 60 * 1000).unref(); } catch (e) { console.warn('⚠️ quét bù đột phá init:', e.message); }   // quét định kỳ: ai còn bị +0 thì tự bù
  try { const m = require('./game/autocap227').run(); if (m.budotpha) console.log(`🛠️ Quét lịch sử đột phá: ${m.budotpha.scannedUsers} người / ${m.budotpha.scannedEvents} lần đột phá có nhật ký, ${m.budotpha.zeroEvents} lần có chỉ số +0 → cần bù ${m.budotpha.need} người, đã bù ${m.budotpha.fixed}.${m.budotpha.backup ? ` Sao lưu: ${m.budotpha.backup}` : ''}`); if (m.dungla) console.log(`🏗️ Dựng lại theo cảnh giới đã đi qua: cần dựng ${m.dungla.need} / ${m.dungla.total != null ? m.dungla.total : '—'} người, đã dựng ${m.dungla.fixed}.${m.dungla.backup ? ` Sao lưu: ${m.dungla.backup}` : ''}`); if (m.aborted) console.error(m.error); else if (!m.skipped) console.log(`⚖️ Tự bù chỉ số: đã nâng ${m.fixed}/${m.total} người chơi lên đúng chuẩn cảnh giới (chỉ nâng, không hạ). Sao lưu: ${m.backup || '—'}`); } catch (e) { console.error('⚠️ tự bù chỉ số (bot vẫn chạy):', e.message); }
  try { require('./game/admin17').applyEco(); } catch (e) { console.error('⚠️ áp hệ số kinh tế /quantri:', e.message); }   // nạp hệ số EXP admin đã chỉnh
  await syncPixelEmoji();

  process.on('unhandledRejection', (e) => { const L = require('./errorlog'); if (L.isNetwork(e)) L.logError('unhandledRejection', e); else console.error('⚠️ unhandledRejection:', e); });
  // lỗi bất ngờ (kể cả lỗi mạng ném ra từ bộ đếm giờ/sự kiện) KHÔNG được làm sập tiến trình — sập = host khởi động lại = mọi menu/biểu mẫu đang mở báo "hết hạn".
  const crashes = []; process.on('uncaughtException', (e) => {
    const L = require('./errorlog'); const now = Date.now(); crashes.push(now); while (crashes.length && now - crashes[0] > 60000) crashes.shift();
    if (L.isNetwork(e)) { L.logError('uncaughtException', e); return; }
    const code = L.logError('uncaughtException', e); console.error(`🛑 Lỗi không bắt được (mã ${code}) — bot vẫn chạy tiếp:`, e);
    if (crashes.length > 8) { console.error('🚨 Hơn 8 lỗi không bắt được trong 60 giây — thoát để host khởi động lại sạch.'); process.exit(1); }
  });
  const shutdown = () => { try { D.closeDb(); } catch (_) { /* bỏ qua */ } process.exit(0); };
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);

  const USE_MEMBERS = (process.env.ENABLE_MEMBERS_INTENT || '1') !== '0';
  // Thử bộ intent đầy đủ nhất, bị từ chối thì tự hạ dần (không cần sửa biến gì).
  const steps = [];
  if (USE_PREFIX && USE_MEMBERS) steps.push({ content: true, members: true });
  if (USE_PREFIX) steps.push({ content: true, members: false });
  if (USE_MEMBERS) steps.push({ content: false, members: true });
  steps.push({ content: false, members: false });
  let step;
  try {
    // lỗi MẠNG khi đăng nhập (DNS `EAI_AGAIN`, mất mạng thoáng qua…) ⇒ chờ rồi thử lại, KHÔNG thoát (trước đây thoát → host khởi động lại liên tục).
    ({ step } = await AC.retryOnNetwork(() => AC.loginCascade({
      build: buildClient, steps, login: (c) => c.login(TOKEN),
      isIntentError: (e) => /disallowed intents|used disallowed|4014/i.test(String(e && e.message || e)),
      warn: (m) => console.warn(m),
    }), { isNetwork: require('./errorlog').isNetwork }));
    if (USE_PREFIX && !step.content) {
      console.warn('⚠️ Chưa bật "Message Content Intent" (Developer Portal → Bot → Privileged Gateway Intents) → bot chạy bằng lệnh SLASH (/); lệnh "?" và "!" tạm không dùng được.');
    }
    if (USE_MEMBERS && !step.members) console.warn('ℹ️ Chưa bật "Server Members Intent" → bỏ qua tính năng tự rút người rời server khỏi cứ điểm Tông Môn Chiến (không ảnh hưởng gì khác).');
  } catch (e) {
    const msg = String(e && e.message || e);
    if (/invalid token|an invalid token/i.test(msg) || e.code === 'TokenInvalid') {
      console.error('❌ DISCORD_TOKEN sai hoặc đã bị reset. Vào Developer Portal → Bot → Reset Token → copy token mới dán vào DISCORD_TOKEN.');
    } else console.error('❌ Đăng nhập thất bại:', msg);
    process.exit(1);
  }
}
main().catch((e) => { console.error('❌ Lỗi khởi động:', e); process.exit(1); });
