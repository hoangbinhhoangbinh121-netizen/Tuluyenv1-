'use strict';
/**
 * Lấy file database từ (a) tệp đính kèm Discord hoặc (b) một đường link tải trực tiếp, rồi giải nén (.gz / .zip) nếu cần.
 *  • Tải THẲNG xuống đĩa theo luồng (không nạp cả file vào RAM) → file 10–100 MB+ vẫn nhanh và không tràn bộ nhớ.
 *  • Nhận dạng định dạng theo nội dung (không tin đuôi file): SQLite thô · gzip · zip (1 file .db bên trong).
 *  • Kiểm tra header SQLite + PRAGMA quick_check trước khi trả về; lỗi → xoá file tạm, KHÔNG đụng DB đang chạy.
 *  • Link Google Drive / Dropbox / GitHub (blob) tự đổi sang link tải trực tiếp.
 */
const fs = require('node:fs'); const path = require('node:path'); const zlib = require('node:zlib');
const { pipeline } = require('node:stream/promises'); const { Readable } = require('node:stream');

const MAX_BYTES = (Number(process.env.DB_IMPORT_MAX_MB) || 1024) * 1048576;
const SQLITE_MAGIC = 'SQLite format 3\u0000';
const isSqliteHeader = (buf) => buf.length >= 16 && buf.subarray(0, 16).toString('latin1') === SQLITE_MAGIC;

/** Đổi link "chia sẻ" thành link tải trực tiếp. */
function directLink(raw) {
  let u; try { u = new URL(String(raw).trim().replace(/[<>]/g, '')); } catch (_) { throw new Error('Link không hợp lệ.'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Chỉ nhận link http/https.');
  const h = u.hostname.replace(/^www\./, '');
  if (h === 'drive.google.com' || h === 'docs.google.com') {
    const m = /\/d\/([\w-]{10,})/.exec(u.pathname) || null; const id = (m && m[1]) || u.searchParams.get('id');
    if (!id) throw new Error('Link Google Drive thiếu ID file.');
    return `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
  }
  if (h === 'dropbox.com') { u.hostname = 'www.dropbox.com'; u.searchParams.delete('dl'); u.searchParams.set('dl', '1'); return u.toString(); }
  if (h === 'github.com') { const m = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/.exec(u.pathname); if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`; }
  return u.toString();
}

async function download(url, dest, onWarn) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 20 * 60 * 1000);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctl.signal });
    if (!res.ok) throw new Error(`Máy chủ trả về lỗi ${res.status} khi tải file.`);
    const ct = String(res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html')) throw new Error('Link này trả về trang web chứ không phải file. Hãy dùng link TẢI TRỰC TIẾP (Drive: đặt "Bất kỳ ai có link"; Dropbox/GitHub tự đổi được).');
    const len = Number(res.headers.get('content-length') || 0);
    if (len > MAX_BYTES) throw new Error(`File quá lớn (${(len / 1048576).toFixed(0)} MB > giới hạn ${(MAX_BYTES / 1048576).toFixed(0)} MB).`);
    try { if (len && fs.statfsSync) { const s = fs.statfsSync(path.dirname(dest)); const free = Number(s.bavail) * Number(s.bsize); if (free < len * 3) throw new Error(`Ổ đĩa còn trống ${(free / 1048576).toFixed(0)} MB, không đủ để tải + giải nén file ${(len / 1048576).toFixed(0)} MB.`); } } catch (e) { if (/Ổ đĩa/.test(e.message)) throw e; if (onWarn) onWarn('không kiểm tra được dung lượng trống'); }
    let got = 0; const src = Readable.fromWeb(res.body);
    src.on('data', (c) => { got += c.length; if (got > MAX_BYTES) src.destroy(new Error(`File vượt giới hạn ${(MAX_BYTES / 1048576).toFixed(0)} MB.`)); });
    await pipeline(src, fs.createWriteStream(dest));
    return got;
  } catch (e) { if (e && e.name === 'AbortError') throw new Error('Tải quá 20 phút — đã huỷ.'); throw e; }
  finally { clearTimeout(timer); }
}

const readHead = (file, n = 8) => { const fd = fs.openSync(file, 'r'); try { const b = Buffer.alloc(n); const r = fs.readSync(fd, b, 0, n, 0); return b.subarray(0, r); } finally { fs.closeSync(fd); } };

async function gunzipTo(src, dest) { await pipeline(fs.createReadStream(src), zlib.createGunzip(), fs.createWriteStream(dest)); }

/** Giải nén file .db đầu tiên trong zip (đọc mục lục ở cuối file → chính xác cả khi có data descriptor). Không hỗ trợ zip64. */
async function unzipTo(src, dest) {
  const size = fs.statSync(src).size; const fd = fs.openSync(src, 'r');
  try {
    const tailLen = Math.min(size, 65557); const tail = Buffer.alloc(tailLen); fs.readSync(fd, tail, 0, tailLen, size - tailLen);
    let e = -1; for (let i = tailLen - 22; i >= 0; i -= 1) { if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; } } if (e < 0) throw new Error('File zip hỏng (không thấy mục lục).');
    const total = tail.readUInt16LE(e + 10); const cdSize = tail.readUInt32LE(e + 12); const cdOff = tail.readUInt32LE(e + 16);
    if (total === 0xffff || cdOff === 0xffffffff) throw new Error('Zip64 chưa được hỗ trợ — hãy nén .gz hoặc zip thường.');
    const cd = Buffer.alloc(cdSize); fs.readSync(fd, cd, 0, cdSize, cdOff);
    let p = 0; const items = [];
    for (let i = 0; i < total && p + 46 <= cd.length; i += 1) {
      if (cd.readUInt32LE(p) !== 0x02014b50) break;
      const method = cd.readUInt16LE(p + 10); const csize = cd.readUInt32LE(p + 20); const nlen = cd.readUInt16LE(p + 28); const xlen = cd.readUInt16LE(p + 30); const clen = cd.readUInt16LE(p + 32); const lho = cd.readUInt32LE(p + 42);
      const name = cd.subarray(p + 46, p + 46 + nlen).toString('utf8'); items.push({ name, method, csize, lho }); p += 46 + nlen + xlen + clen;
    }
    const it = items.find((x) => /\.db$/i.test(x.name) && !x.name.endsWith('/')) || items.find((x) => !x.name.endsWith('/'));
    if (!it) throw new Error('File zip rỗng.');
    const lh = Buffer.alloc(30); fs.readSync(fd, lh, 0, 30, it.lho); if (lh.readUInt32LE(0) !== 0x04034b50) throw new Error('File zip hỏng (header cục bộ).');
    const start = it.lho + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
    const rs = fs.createReadStream(src, { start, end: start + it.csize - 1 });
    if (it.method === 0) await pipeline(rs, fs.createWriteStream(dest));
    else if (it.method === 8) await pipeline(rs, zlib.createInflateRaw(), fs.createWriteStream(dest));
    else throw new Error(`Kiểu nén zip ${it.method} chưa được hỗ trợ (dùng .gz hoặc zip thường).`);
    return it.name;
  } finally { fs.closeSync(fd); }
}

/** Kiểm tra SQLite: header + quick_check + có bảng cultivators. Trả { ok, err, cultivators }. */
function verify(file) {
  try { if (!isSqliteHeader(readHead(file, 16))) return { ok: false, err: 'Không phải file SQLite hợp lệ (sai header).' }; } catch (e) { return { ok: false, err: e.message }; }
  let DatabaseSync; try { ({ DatabaseSync } = require('node:sqlite')); } catch (_) { return { ok: true, cultivators: null, note: 'chưa kiểm tra sâu (Node không có node:sqlite)' }; }
  let d; try {
    d = new DatabaseSync(file, { readOnly: true });
    const qc = d.prepare('PRAGMA quick_check').all(); const first = qc[0] && Object.values(qc[0])[0];
    if (first !== 'ok') return { ok: false, err: `DB hỏng (quick_check: ${String(first).slice(0, 120)}).` };
    const has = d.prepare("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name='cultivators'").get();
    if (!has) return { ok: false, err: 'File SQLite này không phải database của bot (không có bảng cultivators).' };
    return { ok: true, cultivators: Number(d.prepare('SELECT COUNT(*) AS c FROM cultivators').get().c) };
  } catch (e) { return { ok: false, err: `Không mở được DB: ${e.message}` }; } finally { try { if (d) d.close(); } catch (_) { /* bỏ qua */ } }
}

/**
 * Lấy + giải nén + kiểm tra. Trả { path, via, name, bytes, cultivators, note } — file nằm trong tmpDir (người gọi tự xoá sau khi dùng).
 * source = { url, name } (đính kèm Discord) hoặc { link }.
 */
async function obtain(source, tmpDir, onWarn) {
  fs.mkdirSync(tmpDir, { recursive: true }); const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const raw = path.join(tmpDir, `_dl_${id}.bin`); const out = path.join(tmpDir, `_in_${id}.db`); const junk = [raw, out];
  try {
    const url = source.link ? directLink(source.link) : source.url; if (!url) throw new Error('Thiếu file đính kèm hoặc link.');
    const bytes = await download(url, raw, onWarn); const head = readHead(raw, 4); let via = 'sqlite'; let inner = null;
    if (head[0] === 0x1f && head[1] === 0x8b) { via = 'gzip'; await gunzipTo(raw, out); }
    else if (head[0] === 0x50 && head[1] === 0x4b) { via = 'zip'; inner = await unzipTo(raw, out); }
    else { fs.renameSync(raw, out); }
    const v = verify(out); if (!v.ok) throw new Error(v.err);
    junk.splice(junk.indexOf(out), 1);
    return { path: out, via, name: inner || source.name || (source.link ? 'link' : 'file'), bytes, cultivators: v.cultivators, note: v.note };
  } catch (e) { for (const f of junk) { try { fs.unlinkSync(f); } catch (_) { /* không có */ } } throw e; }
  finally { try { fs.unlinkSync(raw); } catch (_) { /* đã đổi tên/xoá */ } }
}

/** Nén file .db thành .gz (cho xuất DB). */
async function gzipTo(src, dest) { await pipeline(fs.createReadStream(src), zlib.createGzip({ level: 6 }), fs.createWriteStream(dest)); return fs.statSync(dest).size; }

module.exports = { directLink, obtain, verify, gzipTo, isSqliteHeader, MAX_BYTES };
