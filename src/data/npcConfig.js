'use strict';
/** ĐẠO HỮU NPC 🤖 — dữ liệu & cân bằng. Mọi số là ĐỀ XUẤT, chỉnh ở đây hoặc bằng `?npc cauhinh`. */
const HOUR = 3600;
const CFG = {
  COUNT: 20,                       // số NPC mặc định (admin đặt lại bằng `?npc so <n>`)
  ID_BASE: '9100000000000000000',  // dải ID dành riêng (Discord snowflake không bao giờ tới đây); NPC thứ i = ID_BASE + i
  LABEL: '🤖',
  MAX_REALM: 3,                    // NPC tự tu luyện tới tối đa cảnh giới này (admin chỉnh `?npc canggioi <n>`); không bao giờ vượt qua để khỏi chiếm top người thật
  HOUR_PCT: 0.035,                 // mỗi giờ NPC tăng ~3,5% tu vi cần để đột phá × hệ số tính cách (≈ 1 tiểu cảnh giới / 1–1,5 ngày)
  TICK_MAX_HOURS: 6,               // một lần quét tối đa bù bấy nhiêu giờ (bot tắt lâu không "nhảy vọt")
  DAILY_REWARD_CAP: 8,             // số lần/ngày NHẬN THƯỞNG TU VI từ tu luyện cùng + luận đạo (tổng)
  TUCUNG: { pct: 0.01, cdSec: 30 * 60 },         // tu vi thưởng = 1% tu vi cần để đột phá (cạnh tranh được với tu luyện thường nhưng không phá cân bằng)
  LUANDAO: { pct: 0.005, cdSec: 20 * 60 },
  THUSUC: { cdSec: 30 * 60, dailyCap: 5, ltBase: 200 },   // Linh Thạch thắng = ltBase × (1 + bậc NPC)^2 × (1 + 0,1 × cấp đạo tình)
  BOND_STEPS: [0, 5, 15, 35, 70, 120],            // điểm đạo tình để lên cấp 0..5
  BOND_NAMES: ['Người lạ', 'Quen mặt', 'Đạo hữu', 'Tri kỷ', 'Sinh tử chi giao', 'Đạo lữ tâm giao'],
  FRIEND_MIN_BOND: 2, FRIEND_MAX: 5, FRIEND_COST_BASE: 1000, FRIEND_BONUS: 0.2,   // kết bạn cần CẤP đạo tình ≥ 2 (Đạo hữu); bạn bè +20% thưởng; kết bạn tốn 1000 × (1 + bậc NPC)^2 Linh Thạch; mỗi người chơi tối đa 5 đạo hữu NPC
  LEVEL_BONUS: 0.1,                // mỗi cấp đạo tình +10% thưởng
  GAP_PENALTY: 0.5,                // đạo hữu thấp hơn bạn > 1 bậc cảnh giới ⇒ chỉ giúp được một nửa
  SHOP: { sellMult: 1.4, buyBase: 1.0, buyPerLevel: 0.05, dailyUnits: 30, items: 3, itemsMerchant: 5 },   // bán = 1,4× giá niêm yết; mua lại = 1,0 + 5%/cấp (≤ 1,25 < 1,4 ⇒ không có vòng lời)
};
const PERSONAS = [
  ['Lục Thanh Vân', 'Kiếm Tu', 'calm', 1.0], ['Mộ Dung Tuyết', 'Băng Linh Tu', 'cold', 0.9], ['Hàn Phong', 'Lãng Khách', 'calm', 1.1],
  ['Diệp Vô Song', 'Đan Sư', 'kind', 0.8], ['Tiêu Dao Tử', 'Đạo Sĩ', 'jolly', 1.2], ['Bạch Liên Nhi', 'Thanh Tu', 'kind', 1.0],
  ['Thạch Cương', 'Thể Tu', 'gruff', 1.3], ['Tô Mặc Ly', 'Trận Pháp Sư', 'calm', 0.9], ['Lăng Hư Tử', 'Tán Tu', 'jolly', 1.0],
  ['Vân Hạc Chân Nhân', 'Đạo Trưởng', 'calm', 0.8], ['Hoa Mộ Dung', 'Linh Thực Sư', 'kind', 1.0], ['Cố Thiên Lang', 'Ma Tu', 'gruff', 1.2],
  ['Liễu Như Yên', 'Lưu Quang Nữ Tu', 'cold', 1.0], ['Âu Dương Minh', 'Thư Sinh Tu Tiên', 'jolly', 0.9], ['Thượng Quan Vũ', 'Lôi Tu', 'gruff', 1.1],
  ['Tư Đồ Kiếm', 'Kiếm Khách', 'cold', 1.1], ['Tiểu Thanh Thanh', 'Ngự Thú Sư', 'kind', 1.0], ['Dạ Vô Ưu', 'Ẩn Sĩ', 'calm', 0.8],
  ['Trương Huyền Đức', 'Thương Nhân Tu Sĩ', 'merchant', 1.0], ['Mạc Tử Yên', 'Luyện Khí Sư', 'merchant', 1.0],
].map(([name, title, tone, rate]) => ({ name, title, tone, rate }));
// lời thoại theo tính cách: greet · tucung · luandao · win (NPC thua) · lose (NPC thắng) · friend · trade
const LINES = {
  calm: { greet: ['Đạo hữu đến rồi. Ngồi xuống đi.', 'Gió hôm nay lặng, hợp để tu.'], tucung: ['Hai người cùng thở nhịp, linh khí tự lưu chuyển.', 'Cùng ngồi một chỗ, đạo tâm yên hơn hẳn.'], luandao: ['"Đạo vô thường, tâm hữu thường."', '"Nhanh quá thì vấp, chậm vừa thì vững."'], win: ['Bại rồi. Đạo hữu quả có bản lĩnh.', 'Một chiêu sai, cả ván thua. Ta nhận.'], lose: ['Chưa đủ lửa. Về luyện thêm rồi quay lại.', 'Thắng thua là thường, đừng nản.'], friend: ['Từ nay xin gọi nhau là đạo hữu.'], trade: ['Hàng ta không nhiều, nhưng đều là thứ ta tự dùng.'] },
  cold: { greet: ['Có chuyện gì? Nói gọn thôi.', '…Ngươi đến làm gì?'], tucung: ['Ta không nói nhiều, nhưng ngồi cùng cũng được.', 'Đừng làm ồn.'], luandao: ['"Yếu đuối là tội, nhưng biết mình yếu thì chưa muộn."', '"Kiếm chỉ có một chiêu: không do dự."'], win: ['…Ngươi mạnh hơn ta nghĩ.', 'Hừ. Lần sau không dễ vậy đâu.'], lose: ['Còn quá yếu.', 'Đừng khoe khoang.'], friend: ['…Cũng được. Đừng làm ta thất vọng.'], trade: ['Mua thì trả tiền, đừng mặc cả.'] },
  jolly: { greet: ['Ha ha, đạo hữu tới rồi! Lại đây, lại đây!', 'Hôm nay trời đẹp, đánh một ván chứ?'], tucung: ['Vừa tu vừa tán gẫu, linh khí cũng vui hơn!', 'Ngồi đây, ta kể chuyện, ngươi vận công!'], luandao: ['"Tu tiên mà không cười thì tu để làm gì?"', '"Ngộ đạo như uống rượu: say rồi mới tỉnh!"'], win: ['Ôi chao, thua rồi! Ta mời đạo hữu chén trà!', 'Ha ha, hay! Hay lắm!'], lose: ['Hà hà, may mắn thôi, lần sau ngươi thắng!', 'Hơi tiếc nhỉ? Đánh lại nào!'], friend: ['Thế là có thêm một bạn nhậu rồi, ha ha!'], trade: ['Mua nhiều ta giảm… à không, ta giữ giá, hà hà!'] },
  kind: { greet: ['Đạo hữu khoẻ chứ? Có cần giúp gì không?', 'Mừng gặp lại ngươi.'], tucung: ['Cùng tu cho vui, ta sẽ chỉ chỗ ngươi còn vướng.', 'Linh khí quanh đây dịu lắm, ngồi đi.'], luandao: ['"Giúp người cũng là giúp đạo tâm của mình."', '"Đừng vội, từng bước cũng tới đỉnh."'], win: ['Ngươi giỏi lắm. Ta tâm phục khẩu phục.', 'Thật tiến bộ nhanh!'], lose: ['Không sao, ngươi cố thêm chút nữa là được.', 'Ngươi còn tiềm năng lắm, đừng buồn.'], friend: ['Ta rất vui! Có chuyện gì cứ tìm ta.'], trade: ['Hàng này ta tự tay chuẩn bị, ngươi yên tâm.'] },
  gruff: { greet: ['Hừ, ngươi đến làm gì?', 'Có muốn đánh không thì nói.'], tucung: ['Ngồi cạnh thì ngồi, đừng có cản ta vận công.', 'Tu luyện là phải đổ mồ hôi.'], luandao: ['"Thân thể mạnh thì đạo mới vững."', '"Nói nhiều bằng đánh một trận."'], win: ['Mẹ nó, thua rồi! Lần sau ta sẽ thắng!', 'Được lắm, ngươi cũng có hai lạng.'], lose: ['Haha, còn non lắm!', 'Về luyện thêm đi!'], friend: ['Ừ, từ nay ta nhận ngươi là bạn.'], trade: ['Trả tiền rồi cút, ta bận.'] },
  merchant: { greet: ['Chào đạo hữu! Mua gì không? Hàng tốt giá hợp lý!', 'Khách quý đến, mời xem hàng!'], tucung: ['Vừa tu vừa tính sổ, hai việc đều không bỏ!', 'Ngồi đi, uống chén trà rồi ta cùng tu.'], luandao: ['"Có buôn có bán, có tu có tiến."', '"Tiền bạc là phù du, đạo hữu mới là vô giá!"'], win: ['Thua rồi, coi như ta lỗ vốn một lần!', 'Ngươi giỏi, lần sau ta sẽ tăng giá… à nhầm, tăng sức!'], lose: ['Hoà vốn thôi, ngươi cố lên!', 'Muốn thắng phải đầu tư thêm đó!'], friend: ['Khách quen thì ta ưu đãi, từ nay là bạn!'], trade: ['Hàng nào cũng niêm yết rõ, không giấu giếm!'] },
};
module.exports = { CFG, PERSONAS, LINES, HOUR };
