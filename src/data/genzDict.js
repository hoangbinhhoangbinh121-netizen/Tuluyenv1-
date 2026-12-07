'use strict';
/**
 * TỪ ĐIỂN GEN Z (tiếng lóng giới trẻ / internet / game) — dùng cho Đạo Hữu NPC trả lời "X là gì?" và lệnh ?tudien.
 * Mỗi mục: [từ, [biến thể/viết tắt], nghĩa, sắc thái/lưu ý, ví dụ, nguồn, nhóm].
 * Nguồn: 'bộ GenZ' = gói genz-conversation-master do admin cung cấp · tên báo = bài đã đọc (Kênh14, Ngôi Sao, Báo Lâm Đồng, Hoàng Hà Mobile, Tiền Phong, Vietcetera) ·
 *        'thường dùng' = cách dùng phổ biến, không gắn với một bài cụ thể.
 * Nguyên tắc (theo bộ GenZ): tiếng lóng đổi nhanh, nghĩa tuỳ cộng đồng — KHÔNG khẳng định từ nào "đang hot"; từ chưa có trong sổ thì nói thật là chưa có.
 */
const E = 'bộ GenZ'; const K14 = 'Kênh14/Hoàng Hà Mobile/Báo Lâm Đồng 2025'; const NS = 'Ngôi Sao 2025'; const VC = 'Vietcetera'; const TP = 'Tiền Phong'; const C = 'thường dùng';
const RAW = [
  // --- phản ứng hằng ngày
  ['ủa alo', ['ua alo', 'ủa alô'], 'Ngạc nhiên hoặc không tin nổi điều vừa nghe.', 'Có thể nghe hơi gắt nếu nói nghiêm.', '"Ủa alo, nay mới nói là sao?"', E, 'phản ứng'],
  ['trời ơi', ['troi oi', 'trời ạ'], 'Thốt lên khi ngạc nhiên, bực hoặc buồn cười.', 'Rất phổ biến, đừng lạm dụng.', '"Trời ơi, lại rớt đồ nữa."', E, 'phản ứng'],
  ['hết cứu', ['het cuu'], 'Tình huống tưởng như vô phương hoặc quá vô lý.', 'Thường là nói quá cho vui.', '"Kế hoạch này hết cứu rồi."', E, 'phản ứng'],
  ['cạn lời', ['can loi'], 'Không còn gì để nói vì quá bất ngờ/ngán ngẩm.', 'Có thể nghe như coi thường người đối diện.', '"Nghe xong cạn lời luôn."', E, 'phản ứng'],
  ['khó đỡ', ['kho do'], 'Khó phản ứng nổi vì quá lố hoặc quá buồn cười.', 'Thường nhẹ nhàng.', '"Màn này khó đỡ thật."', E, 'phản ứng'],
  ['xỉu ngang', ['xiu ngang'], 'Quá bất ngờ hoặc choáng váng.', 'Nói quá.', '"Thấy giá xong xỉu ngang."', E, 'phản ứng'],
  ['xỉu up xỉu down', ['xiu up xiu down', 'xỉu up'], 'Cười/xúc động/choáng đến mức "xỉu lên xỉu xuống".', 'Nói quá, vui là chính.', '"Cười xỉu up xỉu down."', C, 'phản ứng'],
  ['báo quá', ['bao qua'], 'Ai/cái gì đang gây rắc rối hoặc làm trò.', 'Dùng với bạn bè thì ổn.', '"Ông này báo quá."', E, 'phản ứng'],
  ['rén', ['ren', 'rén ngang'], 'Chùn lại, e dè hoặc hơi sợ.', 'Thân mật.', '"Thấy boss là rén."', E, 'phản ứng'],
  ['căng', ['cang'], 'Gay cấn, khó, hoặc ấn tượng — tuỳ ngữ cảnh.', 'Nghĩa phụ thuộc câu.', '"Trận này căng ghê."', E, 'phản ứng'],
  ['gắt', ['gat'], 'Mạnh, dữ dội hoặc ấn tượng.', 'Tuỳ ngữ cảnh.', '"Combo này gắt."', E, 'phản ứng'],
  ['đỉnh', ['dinh'], 'Xuất sắc, ấn tượng.', 'Trung tính, tích cực.', '"Đỉnh thật sự."', E, 'khen'],
  ['keo', ['keo lỳ'], 'Phong cách, cuốn hút, ấn tượng.', 'Tiếng lóng, nghĩa tuỳ ngữ cảnh.', '"Outfit này keo ghê."', E, 'khen'],
  ['flex', ['phlex'], 'Khoe thành tích/đồ xịn.', 'Có thể khen hoặc trêu.', '"Đột phá xong flex liền."', E, 'khen'],
  ['tới công chuyện', ['toi cong chuyen'], 'Chuyện sắp căng, sắp có biến.', 'Thường hài hước.', '"Tới công chuyện rồi bà con."', E, 'phản ứng'],
  ['trộm vía', ['trom via'], 'Nói thêm sau khi khen để "tránh xui", đồng thời là lời khen.', 'Quen thuộc ở nhiều thế hệ.', '"Con bé xinh quá, trộm vía."', C, 'khen'],
  ['ét o ét', ['sos', 'ét ô ét'], 'Kêu cứu, nhờ giúp gấp (đọc kiểu SOS).', 'Hài hước.', '"Ét o ét, ai giải giúp bài này."', C, 'phản ứng'],
  ['slay', ['sley'], 'Quá đỉnh, quá chất, làm rất xuất sắc.', 'Nghĩa tích cực; cách dùng ở Việt Nam còn khác nhau giữa các nhóm.', '"Slay luôn bạn ơi."', TP, 'khen'],
  ['khum', ['hong', 'hổng'], 'Cách nói "không" dễ thương, thân mật.', 'Dùng với người thân quen.', '"Khum đâu nha."', VC, 'chat'],
  ['j dz tr', ['gì vậy trời', 'gi vay troi'], 'Viết tắt "Gì vậy trời?", nhại giọng miền Nam; ngạc nhiên hoặc khó hiểu.', 'Đôi khi nghe gắt.', '"J dz tr, sao lại vậy?"', VC, 'chat'],
  ['u là tr', ['ơi là trời', 'u là trời', 'oi la troi'], 'Viết tắt "Ơi là trời"; than, bất lực, bực.', 'Giống "omg" nhưng chán/bất lực hơn.', '"U là tr, lại sập server."', VC, 'phản ứng'],
  ['ủa em', ['ua em', 'ủa em?'], 'Kiểu "em bị sao vậy?", thất vọng về cách làm/ứng xử.', 'Thêm dấu hỏi khi nhắn dễ thành căng.', '"Ủa em, bản này chưa test à?"', VC, 'phản ứng'],
  ['cột sống', ['cot song'], 'Chơi chữ "cuộc sống" → "cột sống": than mệt mỏi, đau lưng do ngồi nhiều.', 'Hài hước.', '"Cột sống ơi, hôm nay cày quá."', VC, 'chat'],
  ['gòy soq', ['goy soq', 'rồi xong', 'roi xong'], 'Phản ứng tuyệt vọng khi gặp rắc rối lớn (kiểu "rồi xong").', 'Hài hước.', '"Gòy soq, quên nộp bài."', VC, 'phản ứng'],
  ['chằm zn', ['chằm kẽm', 'cham zn', 'trầm cảm kẽm'], 'Chơi chữ "trầm cảm" với "Zn" (kẽm): mệt mỏi, kiệt sức — không phải trầm cảm thật.', 'Đừng dùng khi ai đó thật sự đang buồn nặng.', '"Deadline làm tôi chằm zn."', VC, 'chat'],
  // --- danh sách top từ lóng 2025
  ['to6', ['toxic', 'tô sáu'], 'Biến thể của "toxic": hành vi, thái độ hoặc mối quan hệ độc hại.', 'Dùng khi nhận xét hành vi, tránh gán nhãn người.', '"Mối quan hệ này to6 quá."', K14, '2025'],
  ['bốc trúng sít rịt', ['sít rịt', 'sit rit'], 'Gặp chuyện bất ngờ/hiếm — thường là may; "sít rịt" từ "secret" (blind box).', 'Có khi dùng cho cả vận đen tuỳ câu.', '"Hôm nay bốc trúng sít rịt, boss rớt đồ hiếm."', K14, '2025'],
  ['hướng nội hết phần đời còn lại', ['huong noi het phan doi con lai'], 'Xấu hổ đến mức muốn biến mất, chẳng muốn gặp ai.', 'Nói quá cho hài.', '"Kể chuyện cười không ai cười… hướng nội hết phần đời còn lại."', K14, '2025'],
  ['thua gia cát lượng đúng cây quạt', ['gia cát lượng', 'gia cat luong'], 'Lời khen ai đó rất thông minh, mưu mẹo, chỉ thiếu cây quạt là thành quân sư.', 'Khen vui, hay gặp ở bình luận.', '"Nghĩ ra cách này thì thua Gia Cát Lượng đúng cây quạt."', K14, '2025'],
  ['tuyệt đối điện ảnh', ['absolute cinema', 'tuyet doi dien anh'], 'Việt hoá "Absolute Cinema": khen khoảnh khắc/khung hình đẹp như phim.', 'Khen nghiêm túc hoặc đùa đều được.', '"Pha né kiếp này tuyệt đối điện ảnh."', K14, '2025'],
  ['lốp trưởng', ['lop truong', 'lốp dự phòng'], 'Người luôn quan tâm, hỗ trợ nhưng không được "chính thức" — chỉ là lựa chọn dự phòng.', 'Trêu nhẹ; cẩn thận kẻo chạm nỗi buồn của người ta.', '"Rep tin nhắn 24/7 mà vẫn là lốp trưởng."', K14, '2025'],
  ['vuýp', ['vip', 'vuyp'], 'Kéo dài từ "VIP", thốt lên khen/ngưỡng mộ hài hước.', 'Vui.', '"Vuýp quá bạn ơi!"', K14, '2025'],
  ['nấu xói', ['nau xoi', 'nói lái nói xấu'], 'Nói lái của "nói xấu": bàn tán, trêu nhẹ chuyện drama, không ác ý.', 'Vẫn nên tránh nói xấu người thật.', '"Tối nay nấu xói group chat."', K14, '2025'],
  ['thân chưa mà giỡn', ['than chua ma gion'], 'Nhắc khéo khi ai đó đùa quá trớn lúc chưa đủ thân.', 'Nhẹ nhàng nhưng giữ ranh giới.', '"Thân chưa mà giỡn đó nha."', K14, '2025'],
  ['cốt', ['chí cốt', 'chi cot'], 'Rút gọn "chí cốt": bạn thân gắn bó lâu năm.', 'Thân mật.', '"Cốt của tôi đó."', K14, '2025'],
  ['về kể không ai tin', ['ve ke khong ai tin'], 'Chuyện quá bất ngờ/khó tin, kể lại cũng chẳng ai tin.', 'Phản ứng sốc ngắn gọn.', '"Boss rớt ba món liền, về kể không ai tin."', K14, '2025'],
  ['cơm nước gì chưa người đẹp', ['com nuoc gi chua'], 'Câu hỏi thăm thân mật, hài, lan từ TikTok (giọng miền Tây).', 'Chỉ nên dùng với người quen.', '"Cơm nước gì chưa người đẹp?"', K14, '2025'],
  ['+1 máy', ['cộng 1 máy', '+1 may', 'plus one máy'], 'Nghĩa "tôi cũng vậy" khi nhập hội cùng một cảnh.', 'Vui, đồng cảm.', '"+1 máy bị deadline dí."', K14, '2025'],
  ['tôi là nạn nhân của', ['toi la nan nhan cua'], 'Mở đầu kể khổ hài hước: biết sai mà vẫn làm (săn sale, thức khuya…).', 'Tự trào.', '"Tôi là nạn nhân của việc cày đêm."', K14, '2025'],
  ['mọi thứ hóa điên với chồng ngày hôm nay', ['hoa dien voi chong'], 'Than một ngày rối ren, quá tải, theo cách hài hước; có thể thay "chồng" bằng "tôi/mình".', 'Từ video TikTok.', '"Mọi thứ hóa điên với tôi ngày hôm nay."', NS, '2025'],
  ['mời đoàn mình di chuyển lên núi', ['di chuyen len nui'], 'Cách nói lịch sự quá mức để rủ rê hoặc chữa ngượng, tạo hiệu ứng hài.', 'Vui.', '"Hết chỗ rồi, mời đoàn mình di chuyển xuống biển giúp em."', NS, '2025'],
  ['giảm sức mạnh con tướng này giúp em', ['giam suc manh con tuong nay'], 'Khen ai quá nổi trội đến mức xin "nerf" bớt; gốc từ ngôn ngữ game.', 'Khen vui.', '"Đẹp trai lại giỏi, giảm sức mạnh con tướng này giúp em."', NS, '2025'],
  ['ra đường tôi nể mỗi bạn', ['ra duong toi ne moi ban', 'ra đường em nể mình anh'], 'Khen/tâng bốc hài hước, không quá nghiêm túc; gốc từ đoạn chat tâng bốc để vay tiền.', 'Dùng đùa với bạn thân.', '"Ra đường tôi nể mỗi bạn."', NS, '2025'],
  ['trốn nợ thoải mái', ['tron no thoai mai'], 'Đùa ai đó thay đổi ngoại hình quá nhiều, người quen khó nhận ra.', 'Chỉ trêu khi thân; tránh bình phẩm ngoại hình người lạ.', '"Đổi kiểu tóc xong trốn nợ thoải mái."', NS, '2025'],
  ['flop quá thì ghi tên anh vào', ['flop qua thi ghi ten anh vao'], 'Meme rủ nhau gọi tên một nghệ sĩ để kéo tương tác cho bài đăng ít người xem (theo bài báo là meme do fan chế).', 'Không phải phát ngôn chính thức của ai.', '"Bài này flop quá thì ghi tên anh vào."', NS, '2025'],
  ['8386', ['tám ba tám sáu', '8386 mãi đỉnh'], 'Con số chúc "phát tài phát lộc".', 'Lời chúc vui.', '"Chúc anh chị em 8386!"', TP, '2025'],
  ['manifest', ['mani', 'manifest điều tốt'], 'Nghĩ và hình dung mục tiêu liên tục tin rằng nó sẽ thành hiện thực.', 'Mang tính tinh thần, không phải bảo chứng.', '"Manifest đột phá thành công."', TP, '2025'],
  ['dịu kha', ['diu kha'], 'Thay cho "dịu dàng/đằm thắm": nhẹ nhàng, dễ chịu, có sức hút riêng.', 'Khen.', '"Chị này dịu kha ghê."', TP, '2025'],
  ['đỉnh nóc kịch trần bay phấp phới', ['dinh noc kich tran', 'bay phap phoi'], 'Vui sướng, phấn khích tột độ; cụm bắt nguồn từ NSND Tự Long trong chương trình "Anh trai vượt ngàn chông gai".', 'Rất hào hứng.', '"Đột phá xong, đỉnh nóc kịch trần bay phấp phới."', TP, '2025'],
  ['hay ra dẻ quá à', ['hay ra de qua a'], 'Nói lái "hay ra vẻ quá à", châm biếm người làm màu.', 'Có thể làm phật lòng; chỉ nên đùa với bạn thân.', '"Hay ra dẻ quá à nha."', TP, '2025'],
  ['lemỏn', ['lemon', 'lemỏn chảnh'], 'Ghép "lemon" + "chảnh": chỉ người kiêu kỳ, chảnh.', 'Trêu nhẹ.', '"Hôm nay bạn lemỏn quá."', TP, '2025'],
  ['mai đẹt ti ni', ['my destiny', 'mai dett ti ni'], 'Phiên âm "My destiny" kiểu giọng Thái: "anh là định mệnh của em".', 'Trêu/đùa tình cảm.', '"Mai đẹt ti ni."', TP, '2025'],
  ['xu cà na', ['xu ca na'], 'Nói lái "xui" + "cà na" (quả chua): xui xẻo, mệt, chua chát.', 'Than vui.', '"Hôm nay xu cà na quá."', TP, '2025'],
  ['in tư', ['in 4', 'in4', 'information'], 'Viết tắt "in 4"/information: xin hoặc hỏi thông tin cá nhân, thông tin về ai đó.', 'Đừng dò hỏi đời tư người khác khi họ không muốn.', '"Cho xin in tư game này."', TP, '2025'],
  // --- mạng & game
  ['pov', ['point of view'], 'Góc nhìn/kịch bản đặt mình vào một tình huống.', 'Dùng làm câu mở meme.', '"POV: bạn định ngủ sớm."', E, 'internet'],
  ['fyp', ['for you page'], 'Trang "dành cho bạn" (TikTok): nội dung được đề xuất.', 'Viết tắt.', '"Video lên fyp rồi."', E, 'internet'],
  ['irl', ['in real life'], 'Ngoài đời thật.', 'Viết tắt.', '"Gặp irl chưa?"', E, 'internet'],
  ['afk', ['away from keyboard'], 'Rời máy, tạm không có mặt.', 'Game/Discord.', '"Đợi tí, tôi afk."', E, 'game'],
  ['gg', ['good game'], 'Chơi hay lắm / kết thúc ván.', 'Có khi dùng mỉa.', '"GG, ván này khó thật."', E, 'game'],
  ['npc', ['non-player character'], 'Nhân vật do máy điều khiển; trên mạng còn chỉ người có hành vi lặp lại, dễ đoán.', 'Trêu thì nhẹ tay.', '"Hôm nay làm NPC mãi."', E, 'game'],
  ['lore', [], 'Bối cảnh/câu chuyện đằng sau một nhân vật hay sự việc.', 'Dùng đùa cả với chuyện nhỏ.', '"Lore của con bot này dài lắm."', E, 'internet'],
  ['canon event', ['canon'], 'Sự kiện được coi là "định sẵn" phải xảy ra (thường nói đùa).', 'Hài.', '"Quên mang ví, canon event rồi."', E, 'internet'],
  ['plot twist', ['plot'], 'Tình tiết bất ngờ.', 'Vui.', '"Plot twist: boss tự đầu hàng."', E, 'internet'],
  ['side quest', ['nhiệm vụ phụ'], 'Việc phụ làm lạc khỏi mục tiêu chính.', 'Game hoá đời thường.', '"Đi mua nước mà thành side quest."', E, 'game'],
  ['main character energy', ['main character', 'nhân vật chính'], 'Phong thái tự tin như nhân vật chính.', 'Khen/đùa.', '"Hôm nay main character energy."', E, 'khen'],
  ['aura', ['aura farming'], 'Khí chất/độ "ngầu" mà người khác cảm nhận.', 'Thường nói vui.', '"Câu đó mất aura."', E, 'khen'],
  ['w', ['win', 'chiến thắng'], 'Thắng/điều tích cực.', 'Đối lập với L.', '"Rớt đồ hiếm, W lớn."', E, 'game'],
  ['l', ['loss', 'thua'], 'Thua/điều tiêu cực.', 'Đối lập với W.', '"Đột phá hụt, L rồi."', E, 'game'],
  ['cooked', ['bị nấu', 'toang'], 'Gặp rắc rối lớn, kiệt sức hoặc bị đánh bại.', 'Hài.', '"Hết giờ mà chưa làm, cooked."', E, 'phản ứng'],
  ['no cap', ['nocap'], 'Nói thật, không nói dối.', 'Tiếng Anh mượn.', '"No cap, trận này hay thật."', E, 'internet'],
  ['fr', ['for real'], 'Thật sự / đúng vậy.', 'Viết tắt.', '"Fr luôn."', E, 'internet'],
  ['iykyk', ['if you know you know'], 'Ai biết thì tự biết — chuyện chỉ nhóm hiểu mới thấy buồn cười.', 'Meme.', '"Chuyện hồi đó, iykyk."', E, 'internet'],
  ['cringe', ['cringe quá'], 'Ngượng ngùng, khó coi.', 'Có thể làm người khác tổn thương nếu chê thẳng.', '"Tấm ảnh cũ cringe ghê."', E, 'internet'],
  ['based', [], 'Dám nói thẳng quan điểm của mình, thường mang ý tán thành.', 'Nghĩa khác nhau tuỳ cộng đồng.', '"Ý kiến này based."', E, 'internet'],
  ['sus', ['sus quá'], 'Đáng ngờ.', 'Từ game Among Us.', '"Ông này sus."', E, 'game'],
  ['rizz', ['rizz up'], 'Sức hút/tài tán tỉnh.', 'Dùng cẩn thận, hợp độ tuổi.', '"Rizz max level."', E, 'internet'],
  ['delulu', ['delu'], 'Ảo tưởng (thường tự trêu mình).', 'Hài.', '"Tôi đang delulu về kỳ thi."', E, 'internet'],
  ['brainrot', ['brain rot'], 'Nội dung/hài hước vô nghĩa, lặp lại, "thối não" của internet.', 'Hài.', '"Lướt brainrot cả đêm."', E, 'internet'],
  ['patch note', ['patch notes'], 'Mẫu meme: mô tả thay đổi đời thường như bản cập nhật game.', 'Meme.', '"Patch note hôm nay: dậy sớm 5 phút."', E, 'meme'],
  ['expectation vs reality', ['kỳ vọng và thực tế', 'ky vong thuc te'], 'Meme đối lập kỳ vọng với thực tế.', 'Meme.', '"Expectation: đột phá. Reality: rớt đan."', E, 'meme'],
  ['nobody me', ['nobody / me', 'nobody'], 'Mẫu meme: "không ai làm gì / còn tôi thì phản ứng quá lố".', 'Meme.', '"Nobody: … Me: lên kế hoạch tu cả năm."', E, 'meme'],
  ['starter pack', ['starter'], 'Meme gom đặc điểm/đồ vật gắn với một kiểu người.', 'Meme.', '"Starter pack người mới tu."', E, 'meme'],
  ['lore reveal', ['tiết lộ lore'], 'Coi một chi tiết nhỏ như bí mật lớn của nhân vật.', 'Meme.', '"Lore reveal: tôi từng bỏ cuộc 3 lần."', E, 'meme'],
  ['carry', ['gánh team', 'gánh'], 'Gánh cả đội đi tới thắng.', 'Game.', '"Hôm nay bạn carry cả bang."', E, 'game'],
  ['nerf', ['giảm sức mạnh'], 'Làm yếu đi một nhân vật/kỹ năng trong game.', 'Game.', '"Công pháp này bị nerf rồi."', E, 'game'],
  ['buff', ['tăng sức mạnh'], 'Tăng sức mạnh/hiệu ứng tốt.', 'Game.', '"Uống đan này được buff."', E, 'game'],
  ['meta', ['meta game'], 'Lối chơi/lựa chọn mạnh nhất thịnh hành hiện tại.', 'Game; thay đổi theo bản cập nhật.', '"Meta bây giờ là tu thể."', E, 'game'],
  ['clutch', ['clutch kèo'], 'Lật kèo/giữ bình tĩnh ghi điểm ở phút quyết định.', 'Game.', '"Cú clutch đỉnh quá."', E, 'game'],
  ['headcanon', ['head canon'], 'Giả thuyết cá nhân của fan, không phải chính thức.', 'Fandom.', '"Headcanon của tôi là boss rất cô đơn."', E, 'fandom'],
  ['ship', ['shipping'], 'Ghép đôi nhân vật trong lòng fan.', 'Fandom.', '"Tôi ship hai người này."', E, 'fandom'],
  ['filler', ['tập filler'], 'Phần/tập kéo dài không thuộc cốt truyện chính.', 'Anime.', '"Arc này toàn filler."', E, 'fandom'],
  // --- chính tả chat
  ['gòi', ['goi'], 'Cách viết "rồi" kiểu dễ thương.', 'Chỉ dùng khi chat thân mật.', '"Xong gòi nha."', E, 'chat'],
  ['thui', [], '"Thôi" viết kiểu nhí nhảnh.', 'Thân mật.', '"Thui đừng khóc."', E, 'chat'],
  ['zậy', ['zay'], '"Vậy" viết kiểu Gen Z.', 'Thân mật.', '"Sao zậy?"', E, 'chat'],
  ['nè', ['ne'], 'Tiểu từ thân mật để chỉ/nhấn.', 'Tự nhiên khi chat.', '"Của bạn nè."', E, 'chat'],
  ['nha', [], 'Tiểu từ mềm hoá lời nói.', 'Tự nhiên.', '"Nhớ nha."', E, 'chat'],
  ['red flag', ['cờ đỏ', 'co do'], 'Dấu hiệu đáng lo/không lành mạnh.', 'Tiếng Anh mượn.', '"Hay hứa rồi quên là red flag."', C, 'internet'],
  ['green flag', ['cờ xanh', 'co xanh'], 'Dấu hiệu tích cực, đáng tin.', 'Đối lập red flag.', '"Biết xin lỗi là green flag."', C, 'internet'],
  ['đu trend', ['du trend', 'bắt trend'], 'Chạy theo xu hướng đang được bàn tới.', 'Trung tính.', '"Cũng đu trend một chút."', C, 'internet'],
  ['gato', ['ghen tị', 'gato quá'], 'Ghen tị (thường nói vui).', 'Nhẹ nhàng.', '"Thấy bạn rớt đồ hiếm mà gato."', C, 'phản ứng'],
  ['mlem', ['mờ lem', 'm lem'], 'Diễn tả ngon/thèm.', 'Hay dùng khi nói đồ ăn.', '"Nhìn là mlem."', C, 'khen'],
  ['chill', ['chill phết'], 'Thư giãn, thoải mái, nhẹ nhàng.', 'Tích cực.', '"Tối nay chill thôi."', C, 'khen'],
  ['crush', ['cờ rắt'], 'Người mình thầm thích.', 'Chuyện riêng — đừng tiết lộ crush của người khác.', '"Crush rep tin nhắn rồi."', C, 'internet'],
];
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9+\s]/g, ' ').replace(/\s+/g, ' ').trim();
const DICT = RAW.map(([t, alias, meaning, note, ex, src, group]) => ({ t, alias, meaning, note, ex, src, group, keys: [t, ...alias].map(fold).filter(Boolean) }));
/** Tìm từ: trùng hoàn toàn → trùng biến thể → cụm có chứa từ khoá (từ ≥ 2 ký tự và nằm đúng ranh giới từ). */
function find(query, limit = 3) {
  const q = fold(query); if (!q) return [];
  const exact = DICT.filter((e) => e.keys.includes(q)); if (exact.length) return exact.slice(0, limit);
  const padded = ` ${q} `;
  const hit = DICT.filter((e) => e.keys.some((k) => k.length >= 4 && padded.includes(` ${k} `))).sort((a, b) => Math.max(...b.keys.map((k) => k.length)) - Math.max(...a.keys.map((k) => k.length)));
  if (hit.length) return hit.slice(0, limit);
  const part = DICT.filter((e) => e.keys.some((k) => k.length >= 4 && (k.includes(q) && q.length >= 3)));
  return part.slice(0, limit);
}
const byGroup = (g) => DICT.filter((e) => e.group === g);
const dayIndex = (d = new Date()) => Math.floor((d.getTime() + 7 * 3600e3) / 86400e3);
const wordOfDay = (d = new Date()) => DICT[dayIndex(d) % DICT.length];
const sources = () => [...new Set(DICT.map((e) => e.src))];
module.exports = { DICT, find, byGroup, wordOfDay, sources, fold, count: DICT.length };
