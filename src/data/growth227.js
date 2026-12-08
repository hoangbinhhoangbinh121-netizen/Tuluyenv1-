'use strict';
/**
 * BẢNG HỆ SỐ TĂNG TRƯỞNG KHI ĐỘT PHÁ theo 10 nhóm cảnh giới (mỗi nhóm một hệ số riêng).
 *
 *  tieuPct   : mỗi TIỂU cảnh giới thành công, mỗi chỉ số gốc tăng thêm `tieuPct` × (chỉ số gốc hiện có), có SÀN tuyệt đối `floorK`.
 *  majorPct0 + majorStep×(idx đại cảnh giới mới − from) : ĐẠI cảnh giới = + % Lực Chiến hiện tại, chia đều cho 4 chỉ số gốc (đúng cơ chế cũ, nhưng % tăng dần theo từng bậc).
 *  floorK    : (BASE_GAIN × floorK) là mức tối thiểu tuyệt đối — để người có chỉ số quá thấp so với cảnh giới vẫn "đuổi kịp" thay vì tăng gần như 0.
 *  Phàm Đạo dùng sàn tuyến tính 1 + 0,35×idx (khớp nhịp tăng cũ nhưng không còn tụt ở Linh Giới); Tiên Đạo trở lên dùng sàn nhân 1,5 mỗi cảnh giới.
 */
const GROUPS = [
  { key: 'phamdao', name: 'Phàm Đạo', emoji: '🌱', from: 0, to: 9, tieuPct: 0.015, majorPct0: 0.15, majorStep: 0.003, floor: { kind: 'lin', a: 1, b: 0.35 },
    omen: 'Linh khí quanh thân cuộn thành xoáy, mây trời hé mở một khe sáng.', color: 0x6FCF97, banner: 'phamdao' },
  { key: 'tiendao', name: 'Tiên Đạo', emoji: '☁️', from: 10, to: 13, tieuPct: 0.025, majorPct0: 0.18, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Tường vân năm sắc kết thành dải, tiên nhạc vang vọng từ chín tầng trời.', color: 0x56CCF2, banner: 'tiendao' },
  { key: 'vuongdao', name: 'Vương Đạo', emoji: '👑', from: 14, to: 15, tieuPct: 0.03, majorPct0: 0.24, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Vương khí bừng bừng, vạn thú cúi đầu, núi sông rung chuyển theo từng nhịp thở.', color: 0xF2C94C, banner: 'vuongdao' },
  { key: 'tondao', name: 'Tôn Đạo', emoji: '🔱', from: 16, to: 17, tieuPct: 0.035, majorPct0: 0.27, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Tôn quang chiếu rọi tam giới, sao trời đổi vị trí để chào đón một vị Tôn giả.', color: 0xBB6BD9, banner: 'tondao' },
  { key: 'dedao', name: 'Đế Đạo', emoji: '🐉', from: 18, to: 19, tieuPct: 0.04, majorPct0: 0.3, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Long ngâm chín tiếng, Đế khí xông thẳng Cửu Tiêu, thiên địa phải cúi mình.', color: 0xEB5757, banner: 'dedao' },
  { key: 'todao', name: 'Tổ Đạo', emoji: '🌌', from: 20, to: 21, tieuPct: 0.045, majorPct0: 0.33, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Hồng hoang chấn động, dấu tích thuở khai thiên hiện lên giữa hư không.', color: 0x9B51E0, banner: 'todao' },
  { key: 'daoto', name: 'Đạo Tổ', emoji: '☯️', from: 22, to: 23, tieuPct: 0.05, majorPct0: 0.36, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Đại Đạo cộng hưởng, vạn pháp quy nhất — mỗi hạt bụi đều ngân lên đạo âm.', color: 0x2D9CDB, banner: 'daoto' },
  { key: 'thiendao', name: 'Thiên Đạo', emoji: '⚡', from: 24, to: 25, tieuPct: 0.055, majorPct0: 0.39, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Thiên Đạo giáng lâm, quy tắc thiên địa tự viết lại theo ý chí của một người.', color: 0xF2994A, banner: 'thiendao' },
  { key: 'chiton', name: 'Chí Tôn', emoji: '💠', from: 26, to: 27, tieuPct: 0.06, majorPct0: 0.42, majorStep: 0.015, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Đại đạo ba nghìn đồng loạt quỳ lạy, chư thiên vạn giới đều nghe thấy một tiếng vọng.', color: 0x00C2A8, banner: 'chiton' },
  { key: 'sieuthoat', name: 'Siêu Thoát', emoji: '♾️', from: 28, to: 28, tieuPct: 0.07, majorPct0: 0.45, majorStep: 0.0, floor: { kind: 'geo', a: 2.0e4, r: 1.5, at: 10 },
    omen: 'Vượt ngoài luân hồi, ngoài thời gian — thiên địa chỉ còn lại một bóng hình bất diệt.', color: 0xFFFFFF, banner: 'sieuthoat',
    proclaim: {
      title: 'Siêu Thoát Cảnh',
      lines: [
        'Thiên địa mất tiếng, đại đạo nghịch chuyển. Vạn cổ nhân quả đồng loạt chấn động… Một tồn tại không còn nằm trong dòng chảy của vận mệnh, hôm nay chính thức xuất thế.',
        'Không cầu trường sinh, không tranh thiên mệnh, không cần đại đạo chứng nhận. Thiên Đạo không thể định đoạt ta, nhân quả không thể ràng buộc ta, luân hồi cũng chẳng thể lưu giữ chân thân của ta.',
        'Từ nay, quá khứ không thể truy tìm, tương lai không thể tiên đoán, hiện tại không thể định nghĩa. Ta đứng ngoài nhân quả, vượt khỏi thời không, không thuộc về bất kỳ quy tắc nào.',
        'Đại đạo có tận, thiên địa có cùng, vạn pháp có giới hạn. Duy chỉ có ta… đã không còn ở trong những giới hạn ấy.',
      ],
      tagline: 'Một bước siêu thoát, vạn cổ không thể lưu danh.',
    } },
];

/** Cảnh giới cột mốc: thông báo nổi bật, khung riêng. */
const MILESTONES = { 15: 'Tiên Vương', 17: 'Tiên Tôn', 19: 'Tiên Đế', 21: 'Tiên Tổ', 23: 'Đạo Tổ', 28: 'Siêu Thoát' };

/** Thưởng RIÊNG của Chứng Đạo Thành Đế (thay cho thưởng đại cảnh giới thường — KHÔNG cộng thêm): % Lực Chiến + hệ số nền tảng. */
const CHUNGDAO = { lcPct: 1.05, baseMult: 6 };

/** Thế giới: cùng một cảnh giới, thế giới càng cao linh khí càng dày → gần như cùng nhịp nhưng nhỉnh hơn một chút. */
const WORLD_FACTOR = [1.0, 1.1, 1.2, 1.35, 1.5, 1.7];

/** Hạn mức an toàn tuyệt đối của chỉ số GỐC — chỉ để chặn tràn số (Infinity/NaN) ở tài khoản bất thường, KHÔNG phải trần cân bằng.
 *  Tài khoản lên cao theo công thức cấp số nhân cũ hoặc Admin chỉnh tay có thể có chỉ số gốc 1e17–1e19 (Lực Chiến vượt cả số nguyên 64-bit); mọi trần thấp hơn làm họ nhận +0 khi đột phá.
 *  1e24: SQLite lưu số lớn dạng REAL (đã thử đọc/ghi lại 1e24 + Lực Chiến + Stat Snapshot đều khớp); người chơi bình thường không bao giờ chạm mức này.
 *  Trên 9e15 số JS không còn chính xác từng đơn vị (sai số tương đối ~1e-16) — chấp nhận được với chỉ số game. */
const STAT_CAP = 1e24;

const BASE_GAIN = { hp: 20, atk: 5, def: 5, spd: 3 };

module.exports = { GROUPS, MILESTONES, CHUNGDAO, WORLD_FACTOR, STAT_CAP, BASE_GAIN };
