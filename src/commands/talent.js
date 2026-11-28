'use strict';
/** /thechat và /linhcan (v13.6) — xem hồ sơ, thức tỉnh, tiến hóa, đổi Thiên Bảo. Không đối số: xem hồ sơ. */
const { defineCommand } = require('./framework');
const Cu = require('../game/cultivator');
const TO = require('../game/talentOps');
const V = require('../ui/templates/talent');
const T = require('../game/talent');

const ALIAS = {
  xem: 'xem', hoso: 'xem', info: 'xem',
  thuctinh: 'thuctinh', thuc: 'thuctinh', awaken: 'thuctinh',
  tienhoa: 'tienhoa', tien: 'tienhoa', bienduy: 'tienhoa', biendi: 'tienhoa', evolve: 'tienhoa',
  doi: 'doi', doibao: 'doi', exchange: 'doi',
  danhmuc: 'danhmuc', catalog: 'danhmuc', list: 'danhmuc', dscan: 'danhmuc',
  chitiet: 'chitiet', detail: 'chitiet', ct: 'chitiet',
  daocan: 'daocan', dao: 'daocan', khaimo: 'daocan',
};
const options = (doiText, isTc) => [
  {
    name: 'hanh_dong', type: 'string', required: false, description: 'Xem / Thức tỉnh / Tiến hóa / Danh mục / Chi tiết / Đổi Thiên Bảo (bỏ trống: xem)',
    choices: [
      { name: 'Xem hồ sơ', value: 'xem' },
      { name: 'Thức tỉnh (nâng giai đoạn)', value: 'thuctinh' },
      { name: isTc ? 'Tiến hóa Biến Dị (cần Viên Mãn; chọn muc_tieu để định hướng)' : 'Tiến hóa Linh Căn (cần thức tỉnh Lần III)', value: 'tienhoa' },
      ...(isTc ? [] : [{ name: 'Khai mở Đạo Căn (chọn muc_tieu)', value: 'daocan' }]),
      { name: isTc ? 'Danh mục 20 Biến Dị + Cộng Hưởng' : 'Danh mục 20 Đạo Căn + Cộng Hưởng', value: 'danhmuc' },
      { name: 'Chi tiết 1 mục (chọn muc_tieu)', value: 'chitiet' },
      { name: doiText, value: 'doi' },
    ],
  },
  { name: 'muc_tieu', type: 'string', required: false, description: isTc ? 'Biến Dị Thể Chất mục tiêu (định hướng / xem chi tiết)' : 'Đạo Căn mục tiêu (khai mở / xem chi tiết)', choices: (isTc ? T.VARIANTS.filter((v) => !v.legacy) : T.DAO_CAN).map((x) => ({ name: x.name.slice(0, 100), value: x.id })) },
  { name: 'so_luong', type: 'int', required: false, description: 'Số Thiên Bảo muốn đổi (mặc định 1, tối đa 50)' },
];

function make(which) {
  const isTc = which === 'tc';
  defineCommand({
    name: isTc ? 'thechat' : 'linhcan',
    description: isTc ? 'Thể Chất: xem thiên phú, thức tỉnh, biến dị, cộng hưởng' : 'Linh Căn: xem hành, độ tinh khiết, thức tỉnh, tiến hóa',
    needsCultivator: true,
    options: options(isTc ? 'Đổi Thiên Đạo Thạch → Thiên Bảo Thể Chất' : 'Đổi Đạo Nguyên Tinh → Thiên Bảo Linh Căn', isTc),
    async run(ctx) {
      const uid = ctx.user.id;
      const raw = String(ctx.args.hanh_dong || '').trim().toLowerCase();
      const act = ALIAS[raw] || (raw ? null : 'xem');
      if (!act) return ctx.send('❓ Hành động không hợp lệ. Dùng: `xem`, `thuctinh`, `tienhoa` hoặc `doi`.');
      let row = TO.ensure(uid);
      const tgtRaw = String(ctx.args.muc_tieu || '').trim();
      const tgt = tgtRaw ? V.resolveTarget(which, tgtRaw) : null;
      if (act === 'daocan' && isTc) return ctx.send('❓ Đạo Căn thuộc **/linhcan** (Thể Chất dùng `tienhoa`).');
      if (act === 'xem') { const note = require('../game/talentOps').announce(uid, row).trim(); return ctx.send({ embeds: [isTc ? V.theChat(row, note) : V.linhCan(row, note)] }); }
      if (act === 'danhmuc') return ctx.send({ embeds: [V.catalog(which, row)] });
      if (act === 'chitiet') return ctx.send({ embeds: [V.detail(which, row, tgt)] });
      if (tgtRaw && !tgt && (act === 'tienhoa' || act === 'daocan')) return ctx.send(`❓ Không tìm thấy mục tiêu \`${tgtRaw.slice(0, 40)}\`. Dùng \`danhmuc\` để xem danh sách.`);
      let r;
      if (act === 'thuctinh') r = isTc ? TO.awakenTheChat(uid) : TO.awakenLinhCan(uid);
      else if (act === 'daocan') { if (!tgt) return ctx.send('❓ Chọn `muc_tieu` là Đạo Căn muốn khai mở (xem `danhmuc`).'); r = TO.unlockDao(uid, tgt.id); }
      else if (act === 'tienhoa') r = isTc ? TO.evolveTheChat(uid, tgt ? tgt.id : '') : TO.evolveLinhCan(uid);
      else r = TO.exchange(uid, isTc ? 'thien_dao_thach' : 'dao_nguyen_tinh', Number(ctx.args.so_luong) || 1);
      row = Cu.getCultivator(uid);
      return ctx.send({ embeds: V.result(which, r, row) });
    },
  });
}
make('tc');
make('lc');
