'use strict';
// NẠP DB NHANH: link tải (Drive/Dropbox/GitHub), file .gz/.zip, tải theo luồng, kiểm tra SQLite, /restore_db, /nhapdb, !xuatdb. Server HTTP giả + SQLite thật.
const os = require('node:os'); const path = require('node:path'); const fs = require('node:fs'); const http = require('node:http'); const zlib = require('node:zlib'); const cp = require('node:child_process');
const tmp = path.join(os.tmpdir(), `tg_dbf_${Date.now()}`); fs.mkdirSync(tmp, { recursive: true });
process.env.TULUYEN_DB_PATH = path.join(tmp, 'tutien.db');
const assert = require('node:assert'); let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const D = require('../src/db'); D.initDb();
for (const f of fs.readdirSync(path.join(__dirname, '..', 'src', 'commands'))) if (f.endsWith('.js')) require(`../src/commands/${f}`);
const FR = require('../src/commands/framework'); const F = require('../src/db/fetchDb'); const Cu = require('../src/game/cultivator');
const ADM = '9990007'; FR.ADMIN_CODE_APPROVER_IDS && FR.ADMIN_CODE_APPROVER_IDS.push && FR.ADMIN_CODE_APPROVER_IDS.push(ADM);

(async () => {
  // ---- 1. đổi link chia sẻ → link tải trực tiếp
  ok(F.directLink('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing').includes('id=1AbCdEfGhIjKlMnOp&export=download'), '1. Google Drive /file/d/ID/view → link tải trực tiếp');
  ok(F.directLink('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp').includes('id=1AbCdEfGhIjKlMnOp'), '1. Google Drive open?id=');
  ok(/dl=1/.test(F.directLink('https://www.dropbox.com/s/abc/x.db?dl=0')), '1. Dropbox dl=0 → dl=1');
  ok(F.directLink('https://github.com/u/r/blob/main/data/x.db.gz') === 'https://raw.githubusercontent.com/u/r/main/data/x.db.gz', '1. GitHub blob → raw');
  ok(F.directLink('https://cdn.discordapp.com/attachments/1/2/x.db') === 'https://cdn.discordapp.com/attachments/1/2/x.db', '1. link thường giữ nguyên');
  let thrown = 0; for (const bad of ['ftp://x/y.db', 'không phải link', 'javascript:alert(1)']) { try { F.directLink(bad); } catch (_) { thrown += 1; } } ok(thrown === 3, '1. link không hợp lệ / không phải http(s) bị từ chối');

  // ---- 2. chuẩn bị DB nguồn (có 1 nhân vật mà DB đang chạy sẽ không có) + các biến thể nén
  const uid = '777000111222333444'; Cu.createCultivator(uid); Cu.updateCultivator(uid, { hp: 123456, atk: 777 });
  const src = path.join(tmp, 'src.db'); D.db().exec(`VACUUM INTO '${src.replace(/'/g, "''")}'`);
  D.run('DELETE FROM cultivators WHERE user_id = ?', uid); ok(!Cu.getCultivator(uid), '2. (chuẩn bị) nhân vật đã xoá khỏi DB đang chạy');
  const raw = fs.readFileSync(src); const gz = zlib.gzipSync(raw);
  const zipPath = path.join(tmp, 'src.zip'); let haveZip = true;
  try { cp.execFileSync('python3', ['-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED);z.write(sys.argv[2],'du_lieu/tutien_cu.db');z.close()`, zipPath, src]); } catch (_) { haveZip = false; }
  const zip = haveZip ? fs.readFileSync(zipPath) : null;
  const junk = Buffer.from('<html>trang xac nhan</html>');
  const notBot = path.join(tmp, 'nb.db'); { const { DatabaseSync } = require('node:sqlite'); const x = new DatabaseSync(notBot); x.exec('CREATE TABLE t(a)'); x.close(); }
  const corrupt = Buffer.concat([raw.subarray(0, 4096), Buffer.alloc(raw.length - 4096, 7)]);
  const routes = { '/raw.db': [raw, 'application/octet-stream'], '/g.gz': [gz, 'application/gzip'], '/z.zip': [zip, 'application/zip'], '/page': [junk, 'text/html'], '/nb.db': [fs.readFileSync(notBot), 'application/octet-stream'], '/bad.db': [corrupt, 'application/octet-stream'], '/txt': [Buffer.from('xin chao day khong phai db'), 'text/plain'] };
  const server = http.createServer((req, res) => { const r = routes[req.url.split('?')[0]]; if (!r || !r[0]) { res.statusCode = 404; return res.end('no'); } res.setHeader('content-type', r[1]); res.setHeader('content-length', r[0].length); res.end(r[0]); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`;
  const dl = path.join(tmp, 'dl');

  // ---- 3. obtain: các định dạng
  for (const [name, p, via] of [['.db thô', '/raw.db', 'sqlite'], ['.gz', '/g.gz', 'gzip'], ...(haveZip ? [['.zip', '/z.zip', 'zip']] : [])]) {
    const r = await F.obtain({ link: base + p }, dl); ok(r.via === via && fs.existsSync(r.path) && r.cultivators >= 0, `3. tải ${name} qua link: nhận dạng "${via}", đã giải nén & kiểm tra`);
    ok(F.verify(r.path).ok && fs.readFileSync(r.path).subarray(0, 15).toString() === 'SQLite format 3', `3. ${name}: file sau giải nén là SQLite hợp lệ`); fs.unlinkSync(r.path);
  }
  ok(fs.readdirSync(dl).length === 0, '3. không để lại file tạm sau khi dùng xong');
  const bads = [['trang web (text/html)', '/page', /trang web/], ['404', '/nope', /404/], ['không phải SQLite', '/txt', /SQLite|header/i], ['SQLite nhưng không phải DB của bot', '/nb.db', /không phải database của bot|cultivators/], ['DB hỏng', '/bad.db', /hỏng|Không mở được/]];
  for (const [name, p, re] of bads) { let msg = ''; try { await F.obtain({ link: base + p }, dl); } catch (e) { msg = e.message; } ok(re.test(msg), `3. từ chối ${name}: "${msg.slice(0, 70)}"`); }
  ok(fs.readdirSync(dl).length === 0, '3. lỗi cũng không để lại file tạm');

  // ---- 4. /nhapdb qua link .gz (ghép) — nhân vật đã xoá phải quay lại
  const sent = []; const mkCtx = (extra = {}) => ({ user: { id: ADM }, args: {}, attachments: [], send: async (p) => { sent.push(typeof p === 'string' ? p : (p.content || JSON.stringify(p))); }, ...extra });
  const nhap = FR.registry.get('nhapdb'); ok(nhap && !nhap.options.find((o) => o.name === 'file').required && nhap.options.find((o) => o.name === 'link'), '4. nhapdb: file không còn bắt buộc, có thêm tuỳ chọn link');
  await nhap.run(mkCtx({ args: { link: `${base}/g.gz` } }));
  const back = Cu.getCultivator(uid); ok(back && back.hp === 123456 && back.atk === 777, '4. /nhapdb link .gz: nhân vật được ghép về đúng dữ liệu');
  ok(sent.some((t) => /Tải xong/.test(t)) && sent.some((t) => /Đã nhập dữ liệu cũ/.test(t)), '4. báo tiến trình: "Tải xong" rồi kết quả');
  ok(fs.readdirSync(path.join(tmp, 'db_backups')).some((f) => /PRE_IMPORT/.test(f)), '4. có bản sao lưu PRE_IMPORT trước khi ghép');
  ok(fs.readdirSync(path.join(tmp, 'db_backups')).filter((f) => /^_/.test(f)).length === 0, '4. file tạm đã dọn');
  // kiểu tiền tố: !nhapdb <link> bosung (link ở token đầu, "bosung" nằm sai ô 'link' nhưng vẫn nhận đúng)
  D.run('DELETE FROM cultivators WHERE user_id = ?', uid); sent.length = 0;
  await nhap.run(mkCtx({ args: { file: `${base}/raw.db`, link: 'bosung' }, message: { content: `!nhapdb ${base}/raw.db bosung` } }));
  ok(Cu.getCultivator(uid) && sent.some((t) => /chỉ bổ sung/.test(t)), '4. !nhapdb <link> bosung (kiểu tiền tố): lấy đúng link + đúng chế độ bổ sung');
  sent.length = 0; await nhap.run(mkCtx()); ok(sent.some((t) => /đính kèm|link/.test(t)), '4. không file/link → hướng dẫn');
  sent.length = 0; await nhap.run(mkCtx({ args: { link: `${base}/page` } })); ok(sent.some((t) => /trang web/.test(t)) && sent.some((t) => /KHÔNG thay đổi/.test(t)), '4. link lỗi → báo rõ và KHÔNG đổi gì');

  // ---- 5. /restore_db qua link (THAY HẲN) — DB hiện tại có người lạ phải biến mất, nhân vật từ file xuất hiện
  const stranger = '888000111222333555'; Cu.createCultivator(stranger); ok(!!Cu.getCultivator(stranger), '5. (chuẩn bị) thêm nhân vật lạ vào DB đang chạy');
  const rest = FR.registry.get('restore_db'); sent.length = 0;
  await rest.run(mkCtx({ args: { link: `${base}/g.gz` } }));
  ok(Cu.getCultivator(uid) && !Cu.getCultivator(stranger), '5. /restore_db link .gz: DB bị thay đúng bằng file (nhân vật lạ biến mất)');
  ok(sent.some((t) => /Đã khôi phục database/.test(t)), '5. báo khôi phục thành công');
  ok(fs.readdirSync(path.join(tmp, 'db_backups')).some((f) => /PRE_RESTORE/.test(f)), '5. có bản PRE_RESTORE để quay lại');
  sent.length = 0; const before = D.get('SELECT COUNT(*) c FROM cultivators').c; await rest.run(mkCtx({ args: { link: `${base}/nb.db` } }));
  ok(sent.some((t) => /KHÔNG bị thay đổi/.test(t)) && D.get('SELECT COUNT(*) c FROM cultivators').c === before, '5. file không phải DB của bot: từ chối, DB giữ nguyên');
  if (haveZip) { Cu.createCultivator(stranger); sent.length = 0; await rest.run(mkCtx({ args: { link: `${base}/z.zip` } })); ok(Cu.getCultivator(uid) && !Cu.getCultivator(stranger), '5. /restore_db link .zip hoạt động'); }

  // ---- 6. đính kèm Discord (url + name) cũng đi qua cùng đường
  const r6 = await F.obtain({ url: `${base}/g.gz`, name: 'tutien_cu.db.gz' }, dl); ok(r6.via === 'gzip' && r6.name === 'tutien_cu.db.gz', '6. tệp đính kèm .gz: nhận dạng theo nội dung'); fs.unlinkSync(r6.path);
  const r7 = await F.obtain({ url: `${base}/raw.db`, name: 'doi_duoi_la.txt' }, dl); ok(r7.via === 'sqlite', '6. đuôi file sai nhưng nội dung là SQLite → vẫn nhận (không tin đuôi file)'); fs.unlinkSync(r7.path);

  // ---- 7. !xuatdb
  const xuat = FR.registry.get('xuatdb'); ok(xuat && xuat.prefixOnly && xuat.admin, '7. xuatdb là lệnh Admin, prefixOnly (không tốn slot slash)');
  sent.length = 0; await xuat.run(mkCtx());
  const bk = path.join(tmp, 'db_backups'); const gzs = fs.readdirSync(bk).filter((f) => /^tutien_xuat_.*\.db\.gz$/.test(f)); ok(gzs.length === 1 && sent.some((t) => /Đã xuất database/.test(t)), '7. xuatdb tạo đúng 1 file .db.gz và báo kết quả');
  ok(!fs.readdirSync(bk).some((f) => /^_export_/.test(f)), '7. file tạm _export đã dọn');
  const back2 = await F.obtain({ link: `${base}/raw.db` }, dl); fs.unlinkSync(back2.path);
  const xp = path.join(bk, gzs[0]); const un = path.join(tmp, 'un.db'); fs.writeFileSync(un, zlib.gunzipSync(fs.readFileSync(xp))); ok(F.verify(un).ok, '7. file xuất giải nén ra là DB hợp lệ (đủ bảng cultivators)');
  ok(!fs.readdirSync(bk).filter((f) => /^tutien_.*\.db$/.test(f)).some((f) => /xuat/.test(f)), '7. file xuất .gz không lẫn vào danh sách bản sao lưu /listdb');

  server.close(); console.log(`✅ test_dbfetch228: ${n} kiểm tra đạt`);
})().catch((e) => { console.error('❌ FAIL:', e); process.exit(1); });
