'use strict';
/**
 * Lớp DB dùng chung — SQLite dạng file (data/tutien.db), ĐỒNG BỘ như bản Python cũ.
 * - Ưu tiên `better-sqlite3` (nhanh, ổn định, chạy tốt trên mọi hosting Node 18+).
 * - Nếu chưa cài được better-sqlite3 thì tự dùng `node:sqlite` có sẵn trong Node >= 22.5.
 * Một kết nối dùng chung toàn bot (SQLite ghi tuần tự nên không cần pool).
 */
const fs = require('node:fs');
const path = require('node:path');
const { CREATE_TABLES, ADD_COLUMNS } = require('./schema');
const { CREATE_V7 } = require('./schema_v7');
const { CREATE_V17, ADD_COLUMNS_V17 } = require('./schema_v17');
const { CREATE_V19 } = require('./schema_v19');
const { CREATE_V20 } = require('./schema_v20');
const { CREATE_V21, ADD_COLUMNS_V21 } = require('./schema_v21');
const { CREATE_V213 } = require('./schema_v213');
const { CREATE_V215 } = require('./schema_v215');
const { CREATE_V217 } = require('./schema_v217');
const { CREATE_V221 } = require('./schema_v221');
const { CREATE_V225, ADD_COLUMNS_V225 } = require('./schema_v225');
const { CREATE_V226 } = require('./schema_v226');
const { CREATE_V227 } = require('./schema_v227');
const { CREATE_V2284 } = require('./schema_v2284');

const DB_PATH = process.env.TULUYEN_DB_PATH
  ? path.resolve(process.env.TULUYEN_DB_PATH)
  : path.join(__dirname, '..', '..', 'data', 'tutien.db');

/**
 * ID Discord (snowflake) vượt 2^53 nên KHÔNG thể giữ bằng number của JS.
 * Quy ước: đọc INTEGER dưới dạng BigInt rồi đổi → number nếu an toàn, ngược lại → string
 * (đúng kiểu discord.js dùng cho ID). Truyền ID dạng string vào tham số SQL vẫn khớp cột INTEGER.
 */
const MAXS = BigInt(Number.MAX_SAFE_INTEGER);
const ID_COL = /(^|_)(id|ids)$|^guild|channel/;
function normVal(v, key) {
  if (typeof v === 'bigint') {
    if (v <= MAXS && v >= -MAXS) return Number(v);
    // Chỉ cột ID (snowflake) mới giữ dạng chuỗi; số liệu game quá lớn → Number để phép cộng/so sánh không bị nối chuỗi.
    return ID_COL.test(key || '') ? v.toString() : Number(v);
  }
  return v;
}
function normRow(r) {
  if (r === undefined || r === null) return undefined;
  const o = {};
  for (const k of Object.keys(r)) o[k] = normVal(r[k], k);
  return o;
}
const normParams = (p) => p.map((x) => (typeof x === 'boolean' ? (x ? 1 : 0) : x === undefined ? null : x));

let _db = null;
let _driver = '';

/** better-sqlite3: nhanh nhưng cần file biên dịch sẵn — trên một số host/Node mới (VD Node 24) có thể không tải được. */
function _openBetterSqlite() {
  const Database = require('better-sqlite3');
  const d = new Database(DB_PATH, { timeout: 10000 });
  _driver = 'better-sqlite3';
  return {
    exec: (sql) => d.exec(sql),
    prepare: (sql) => {
      const st = d.prepare(sql);
      if (st.reader) st.safeIntegers(true);
      return {
        get: (...p) => normRow(st.get(...normParams(p))),
        all: (...p) => st.all(...normParams(p)).map(normRow),
        run: (...p) => {
          const r = st.run(...normParams(p));
          return { changes: r.changes, lastInsertRowid: Number(r.lastInsertRowid) };
        },
      };
    },
    close: () => d.close(),
  };
}

/** node:sqlite có sẵn trong Node >= 22.5 — không cần cài/biên dịch gì. */
function _openNodeSqlite() {
  let DatabaseSync;
  try { ({ DatabaseSync } = require('node:sqlite')); }
  catch (e) {
    throw new Error(`Không mở được SQLite: better-sqlite3 không dùng được và Node ${process.version} chưa có node:sqlite (cần Node >= 22.5). Hãy nâng Node lên 22 trở lên. Chi tiết: ${e.message}`);
  }
  const d = new DatabaseSync(DB_PATH);
  d.exec('PRAGMA busy_timeout = 10000');
  _driver = 'node:sqlite';
  return {
    exec: (sql) => d.exec(sql),
    prepare: (sql) => {
      const st = d.prepare(sql);
      st.setReadBigInts(true);
      return {
        get: (...p) => normRow(st.get(...normParams(p))),
        all: (...p) => st.all(...normParams(p)).map(normRow),
        run: (...p) => {
          const r = st.run(...normParams(p));
          return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
        },
      };
    },
    close: () => d.close(),
  };
}

function _open() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const want = (process.env.TULUYEN_SQLITE_DRIVER || 'auto').trim().toLowerCase();
  if (want !== 'node') {
    try { return _openBetterSqlite(); }
    catch (e) {
      // Bất kỳ lỗi nào khi nạp better-sqlite3 (thiếu thư viện, thiếu file .node, sai phiên bản Node...) → dùng node:sqlite.
      if (want === 'better-sqlite3') throw e;
      const first = String(e && e.message || e).split('\n')[0].slice(0, 120);
      console.warn(`ℹ️ better-sqlite3 không dùng được (${first}) → chuyển sang SQLite có sẵn của Node (node:sqlite).`);
    }
  }
  return _openNodeSqlite();
}

function db() {
  if (!_db) _db = _open();
  return _db;
}

/**
 * Tự cứu lỗi hạ tầng DB rồi thử lại ĐÚNG 1 lần:
 *  - "no such column / no such table" → chạy lại migrate (thêm cột/bảng còn thiếu),
 *  - SQLITE_FULL "database or disk is full" → dọn bản sao lưu/log thừa + thu gọn WAL.
 */
let _lastMigrate = 0;
function withRescue(fn) {
  try { return fn(); }
  catch (e) {
    const msg = String(e && e.message || e);
    if (/no such (column|table)/i.test(msg) && Date.now() - _lastMigrate > 30000) {
      _lastMigrate = Date.now();
      console.warn(`🛠️ DB thiếu cột/bảng (${msg}) → tự migrate lại rồi thử lại.`);
      try { migrate(); return fn(); } catch (e2) { throw e2; }
    }
    if (/database or disk is full|SQLITE_FULL/i.test(msg) || (e && e.code === 'SQLITE_FULL')) {
      let did = false;
      try { did = require('./diskguard').emergencyCleanup(); } catch (_) { /* bỏ qua */ }
      if (did) return fn();
    }
    throw e;
  }
}
/** Tương đương conn.execute(...).fetchone() — trả undefined nếu không có dòng. */
const get = (sql, ...p) => withRescue(() => db().prepare(sql).get(...p));
/** Tương đương conn.execute(...).fetchall() */
const all = (sql, ...p) => withRescue(() => db().prepare(sql).all(...p));
/** Tương đương conn.execute(...) + commit — trả {changes, lastInsertRowid} (changes ≈ cur.rowcount). */
const run = (sql, ...p) => withRescue(() => db().prepare(sql).run(...p));

/** Chạy fn trong 1 transaction (BEGIN IMMEDIATE ... COMMIT / ROLLBACK khi lỗi). */
let _txDepth = 0;
function transaction(fn) {
  // cho phép LỒNG (Inventory Service được gọi từ bên trong transaction của Boss/PvP...): lớp trong chỉ chạy fn, lỗi → lớp ngoài ROLLBACK.
  if (_txDepth > 0) return fn();
  const d = db();
  d.exec('BEGIN IMMEDIATE');
  _txDepth = 1;
  try {
    const r = fn();
    d.exec('COMMIT');
    return r;
  } catch (e) {
    try { d.exec('ROLLBACK'); } catch (_) { /* bỏ qua */ }
    throw e;
  } finally { _txDepth = 0; }
}

/** trước lần đầu thêm cột Đạo Căn vào DB đã có người chơi → sao lưu nhất quán (VACUUM INTO). Lỗi sao lưu chỉ cảnh báo (ALTER ADD COLUMN không phá dữ liệu). */
function preMigrateBackup(d) {
  try {
    const cols = d.prepare('PRAGMA table_info(cultivators)').all().map((r) => r.name);
    if (!cols.length || cols.includes('dao_can')) return;
    const n = d.prepare('SELECT COUNT(*) AS c FROM cultivators').get().c;
    if (!n || DB_PATH === ':memory:') return;
    const dir = path.join(path.dirname(DB_PATH), 'db_backups'); fs.mkdirSync(dir, { recursive: true });
    const dest = path.join(dir, `tutien_PRE_V22_5_0_${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}.db`);
    if (fs.existsSync(dest)) fs.unlinkSync(dest);
    d.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
    console.log(`🗄️ đã sao lưu DB trước khi thêm cột Đạo Căn → ${dest}`);
  } catch (e) { console.error('⚠️ không sao lưu được trước migration (vẫn tiếp tục — chỉ thêm cột, không đổi dữ liệu):', e.message); }
}
/** trước lần đầu tạo các bảng V22.6 trên DB đã có người chơi → sao lưu nhất quán (VACUUM INTO). Lỗi sao lưu chỉ cảnh báo (V22.6 chỉ THÊM bảng). */
function preMigrateBackup226(d) {
  try {
    if (d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='gifcodes'").get()) return;
    const hasCu = d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cultivators'").get();
    if (!hasCu || !d.prepare('SELECT COUNT(*) AS c FROM cultivators').get().c || DB_PATH === ':memory:') return;
    const dir = path.join(path.dirname(DB_PATH), 'db_backups'); fs.mkdirSync(dir, { recursive: true });
    const dest = path.join(dir, `tutien_PRE_V22_6_0_${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}.db`);
    if (fs.existsSync(dest)) fs.unlinkSync(dest);
    d.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
    console.log(`🗄️ đã sao lưu DB trước khi thêm bảng GIFCODE / Đế Giả → ${dest}`);
  } catch (e) { console.error('⚠️ không sao lưu được trước migration (vẫn tiếp tục — chỉ thêm bảng, không đổi dữ liệu):', e.message); }
}

/** trước lần đầu tạo bảng thống kê đột phá trên DB đã có người chơi → sao lưu nhất quán (VACUUM INTO). Lỗi sao lưu chỉ cảnh báo (V22.7 chỉ THÊM bảng). */
function preMigrateBackup227(d) {
  try {
    if (d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='bt227_log'").get()) return;
    const hasCu = d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cultivators'").get();
    if (!hasCu || !d.prepare('SELECT COUNT(*) AS c FROM cultivators').get().c || DB_PATH === ':memory:') return;
    const dir = path.join(path.dirname(DB_PATH), 'db_backups'); fs.mkdirSync(dir, { recursive: true });
    const dest = path.join(dir, `tutien_PRE_V22_7_0_${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}.db`);
    if (fs.existsSync(dest)) fs.unlinkSync(dest);
    d.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
    console.log(`🗄️ đã sao lưu DB trước khi thêm bảng thống kê đột phá → ${dest}`);
  } catch (e) { console.error('⚠️ không sao lưu được trước migration (vẫn tiếp tục — chỉ thêm bảng, không đổi dữ liệu):', e.message); }
}

/** Tạo bảng thiếu + thêm cột thiếu (an toàn chạy lại nhiều lần). */
function migrate() {
  const d = db();
  for (const sql of CREATE_TABLES) d.exec(sql);
  for (const sql of CREATE_V7) d.exec(sql);
  for (const sql of CREATE_V17) d.exec(sql);
  for (const sql of CREATE_V19) d.exec(sql);
  for (const sql of CREATE_V20) d.exec(sql);   // v20.0 (chỉ thêm bảng mới)
  for (const sql of CREATE_V213) d.exec(sql);   // v21.3 (nhật ký trận PvP)
  for (const sql of CREATE_V217) d.exec(sql);   // v21.7 (v217_battle_state, ledger_entries — chỉ thêm bảng)
  for (const sql of CREATE_V221) d.exec(sql);   // v22.2 (lb_hidden, lb_removed — chỉ thêm bảng)
  for (const sql of CREATE_V215) d.exec(sql);   // v21.5 (Chủng Tộc: race_state, race_history — chỉ thêm bảng)
  for (const sql of CREATE_V21) d.exec(sql);   // v21.0 (Cửa Hàng Nguyên Bảo + đơn nạp; chỉ thêm bảng mới)
  for (const sql of CREATE_V225) d.exec(sql);   // v22.5 (talent225_seen — chỉ thêm bảng)
  preMigrateBackup226(d);                       // sao lưu nhất quán TRƯỚC khi tạo bảng GIFCODE / Đế Giả (chỉ khi DB đã có người chơi)
  for (const sql of CREATE_V226) d.exec(sql);   // v22.6 (gifcodes, gifcode_claims, de226_emperors, chest226_log — chỉ thêm bảng)
  preMigrateBackup227(d);                       // sao lưu nhất quán TRƯỚC khi tạo bảng thống kê đột phá (chỉ khi DB đã có người chơi)
  for (const sql of CREATE_V2284) d.exec(sql);   // Đoạt Xá · Trùng Sinh (soul_*) — chỉ thêm bảng
  for (const sql of CREATE_V227) d.exec(sql);   // v22.7 (bt227_log, bt227_stats, bt227_ach — chỉ thêm bảng)
  preMigrateBackup(d);
  const ALLCOLS = {};
  for (const src of [ADD_COLUMNS, ADD_COLUMNS_V17, ADD_COLUMNS_V21, ADD_COLUMNS_V225]) for (const [t, c] of Object.entries(src)) ALLCOLS[t] = { ...(ALLCOLS[t] || {}), ...c };
  for (const [table, cols] of Object.entries(ALLCOLS)) {
    const existing = new Set(d.prepare(`PRAGMA table_info(${table})`).all().map((r) => r.name));
    for (const [col, decl] of Object.entries(cols)) {
      if (existing.has(col)) continue;
      try {
        d.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${decl}`);
        console.log(`🧩 Migration: đã thêm cột ${table}.${col}`);
      } catch (e) {
        if (!/duplicate column/i.test(String(e.message))) {
          console.error(`❌ Migration lỗi khi thêm cột '${table}.${col}':`, e.message);
        }
      }
    }
  }
}

function initDb() {
  const d = db();
  d.exec('PRAGMA journal_mode=WAL');
  // File WAL không được phình mãi: tự gộp về DB sau ~200 trang và cắt file về tối đa 16 MB.
  try { d.exec('PRAGMA wal_autocheckpoint=200'); d.exec('PRAGMA journal_size_limit=16777216'); } catch (_) { /* bỏ qua */ }
  // File tạm của SQLite (sắp xếp, VACUUM...) giữ trong RAM — tránh SQLITE_FULL khi /tmp của host nhỏ/đầy. Bỏ giới hạn số trang nếu bị đặt nhầm.
  try { d.exec('PRAGMA temp_store=MEMORY'); d.exec('PRAGMA max_page_count=4294967294'); } catch (_) { /* bỏ qua */ }
  // Dọn trước khi migrate: nếu ổ đĩa đang đầy thì migration (ALTER TABLE) mới có chỗ ghi.
  try {
    const G = require('./diskguard');
    G.pruneBackups();
    console.log(G.fullReport());
  } catch (_) { /* bỏ qua */ }
  try { migrate(); }
  catch (e) {
    if (/database or disk is full|SQLITE_FULL/i.test(String(e.message)) || e.code === 'SQLITE_FULL') {
      try { require('./diskguard').emergencyCleanup(); } catch (_) { /* bỏ qua */ }
      migrate();
    } else throw e;
  }
  return _driver;
}

function closeDb() {
  if (_db) { _db.close(); _db = null; }
}

module.exports = { DB_PATH, db, get, all, run, transaction, initDb, migrate, closeDb, driver: () => _driver };
