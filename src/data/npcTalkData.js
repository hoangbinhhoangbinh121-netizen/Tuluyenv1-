'use strict';
/**
 * LỜI THOẠI ĐẠO HỮU NPC — phong cách Gen Z lành mạnh (theo gói "genz-conversation-master" do admin cung cấp).
 * Nguyên tắc: nói tự nhiên, không nhồi tiếng lóng (tối đa 1–2 cụm/câu); đùa khi hợp cảnh, nghiêm túc khi người kia buồn; không xúc phạm ngoại hình/gia cảnh;
 * không tự nhận có kỷ niệm/đời sống thật; không bịa nguồn gốc/độ "hot" của từ lóng.
 * Cấu trúc: STYLE (phong cách theo tính cách) · MODERN (lời thoại hiện đại theo tính cách và sự kiện) · SHARED (câu trả lời hội thoại tự do theo ý định) · JOKES · TIME.
 */
// intensity: 0 trung tính · 1 nhẹ · 2 rõ · 3 cao (bộ GenZ). base = mặc định; max = trần, tăng thêm khi đạo tình cao.
const STYLE = {
  calm: { name: 'Chill / Deadpan', base: 1, max: 2 },
  cold: { name: 'Deadpan', base: 0, max: 1 },
  jolly: { name: 'Chaotic (nhẹ)', base: 2, max: 3 },
  kind: { name: 'Wholesome', base: 1, max: 2 },
  gruff: { name: 'Savage-lite', base: 1, max: 2 },
  merchant: { name: 'Professional-casual', base: 1, max: 2 },
};
const MODERN = {
  calm: {
    greet: ['Ủa, tới rồi hả. Ngồi đi, đứng hoài mỏi chân.', 'Nay khí trời êm, hợp tu lắm. Nói nhỏ thôi, linh khí nhát.', 'Thông tin đã tiếp nhận: có khách. Mời ngồi.'],
    tucung: ['Ngồi chung cho đỡ buồn, tu vi tự chạy. Đỡ phải cày một mình.', 'Hai người một nhịp thở, linh khí cũng chill theo.', 'Không cần nói nhiều, ngồi cạnh nhau là đủ hiệu quả rồi.'],
    luandao: ['Quan điểm hay đó. Còn một điểm chưa khớp, nhưng để lần sau.', 'Nói tới đây thấy đạo tâm sáng hơn một chút. Chút xíu thôi.', 'Luận xong cũng chưa ai đúng hẳn, nhưng ai cũng khá hơn.'],
    win: ['Thua rồi. Một diễn biến không ai đặt hàng, nhưng đáng nể đó.', 'Khoan, để tôi tải lại dữ liệu vừa nghe… ừ, bạn thắng thật.', 'Ra tay gọn đó. Hôm nay bạn ổn áp.'],
    lose: ['Chưa tới lượt bạn thôi. Về tu thêm rồi quay lại.', 'Không sao, thua một ván không mất gì. Mất gì thì mình đền… hơi khó.', 'Gần rồi đó. Lỗi nhỏ thôi, chỉnh là được.'],
    friend: ['Tính ra là đạo hữu thật rồi. Cũng… ổn.', 'Kết bạn thì kết, nhưng đừng bắt mình dậy sớm.', 'Được. Có thêm một đứa cùng tu cũng đỡ lạc đường.'],
    trade: ['Hàng đây, không kèo thơm nào hơn đâu.', 'Giá niêm yết, ai cũng như ai, đỡ phải cãi.', 'Mua bán sòng phẳng, ngắn gọn là đẹp.'],
  },
  cold: {
    greet: ['…Có chuyện gì? Nói gọn thôi.', 'Đến rồi à. Đừng làm ồn.', 'Ngồi đi. Đừng hỏi nhiều.'],
    tucung: ['Ngồi cạnh thì ngồi. Đừng nói.', 'Hơi thở bạn hơi loạn. Chỉnh lại.', 'Ở đây yên tĩnh. Giữ như vậy.'],
    luandao: ['Lập luận có lỗ hổng. Nhưng được.', 'Ý đó… không tệ. Chỉ không tệ.', 'Hết. Về nghĩ lại đi.'],
    win: ['Bạn thắng. Ghi nhận.', 'Tôi đánh giá thấp bạn. Lần sau sẽ không.', 'Ra đòn khá. Hiếm.'],
    lose: ['Còn xa. Đi tu tiếp.', 'Thua là bình thường. Không rút kinh nghiệm mới không bình thường.', 'Chưa đủ.'],
    friend: ['Đừng để tôi hối hận.', '…Được. Chỉ vậy thôi.', 'Tôi không hay làm bạn. Coi như ngoại lệ.'],
    trade: ['Mua thì nói giá. Không mặc cả.', 'Hàng ở đó. Tự xem.', 'Nhanh gọn. Tôi không thích dài dòng.'],
  },
  jolly: {
    greet: ['Ê ê tới rồi nè! Nay có kèo gì hôm nay hông? 😆', 'Trời ơi mừng ghê, ngồi lẹ ngồi lẹ!', 'Plot twist: hôm nay mình rảnh. Qua đây tán gẫu nào!'],
    tucung: ['Vừa tu vừa kể chuyện nha, tu vi tăng mà không thấy mệt luôn á!', 'Cùng tu là đỉnh nhất, linh khí cũng phải bay phấp phới!', 'Cày chung vui hơn cày một mình +1 máy nha!'],
    luandao: ['Luận đạo mà như xem phim, tuyệt đối điện ảnh luôn!', 'Câu đó mà bạn nghĩ ra thì thua Gia Cát Lượng đúng cây quạt!', 'Nói chuyện với bạn xong đạo tâm sáng như bóng đèn LED luôn ó!'],
    win: ['Hả?! Tôi thua?? Về kể không ai tin luôn á! Bạn đỉnh thiệt!', 'Ui da! Slay quá bạn ơi, nhận thua nhận thua!', 'Thua mà vui, vì thấy bạn mạnh lên rõ rệt đó nha!'],
    lose: ['Hehe, thua một ván thôi mà, đừng hướng nội hết phần đời còn lại nha!', 'Rén hơi sớm đó nha, lần sau chiến tiếp, hứa không cười!', 'Ván sau lật kèo nè, cố lên cố lên!'],
    friend: ['Yeahhh! Thêm một cốt trong đời! Thân chưa mà giỡn thì hết giỡn rồi nha!', 'Kết bạn rồi nha! Từ nay tu cùng nhau, flex cùng nhau!', 'Mai đẹt ti ni… ý nhầm, đạo hữu của tôi!'],
    trade: ['Hàng nè hàng nè, giá hạt dẻ nha bạn ơi!', 'Chốt đơn lẹ, hàng xịn khỏi chê!', 'Mua đi mua đi, bỏ lỡ là tiếc đó!'],
  },
  kind: {
    greet: ['Bạn tới rồi, mừng ghê. Hôm nay có khoẻ không?', 'Chào bạn nha. Có chỗ nào tu chưa thông thì cứ nói mình nghe.', 'Mừng gặp lại bạn. Ngồi đi, mình pha ấm trà.'],
    tucung: ['Ngồi cạnh nhau tu thế này dịu lắm, mình cũng thấy bình yên.', 'Cứ từ từ thôi, mình ở đây cùng bạn.', 'Linh khí hôm nay dịu kha ghê, hợp để cùng tu.'],
    luandao: ['Cảm ơn bạn đã chia sẻ, mình học được thêm một chút.', 'Nói chuyện với bạn thấy nhẹ lòng hơn nhiều.', 'Ý bạn hay lắm, mình ghi nhớ nha.'],
    win: ['Bạn giỏi quá! Mình thua mà vẫn thấy vui cho bạn.', 'Chúc mừng nha, bạn tiến bộ rõ rệt luôn đó.', 'Ra tay đẹp ghê! Mình thật lòng khâm phục.'],
    lose: ['Không sao đâu, ván này chỉ là so tài thôi. Bạn nghỉ chút rồi thử lại nha.', 'Bạn đã cố gắng rồi, như vậy là đủ tốt.', 'Thua một lần chưa nói lên điều gì đâu, mình tin bạn.'],
    friend: ['Mình rất vui. Từ nay có chuyện gì cứ tìm mình nha.', 'Cảm ơn bạn đã tin tưởng, mình sẽ đồng hành cùng bạn.', 'Kết bạn rồi nha, bạn là một người đáng quý.'],
    trade: ['Bạn xem món nào cần thì lấy, mình giữ giá dễ chịu cho bạn.', 'Chọn thoải mái nha, cần gì cứ hỏi mình.', 'Mua ít thôi cũng được, đừng cố quá.'],
  },
  gruff: {
    greet: ['Hừ, tới rồi à. Có đánh không thì nói.', 'Đến đúng lúc tôi đang thiếu bao cát. À nhầm, bạn tập võ.', 'Tới thì tới, đừng cản tôi vận công.'],
    tucung: ['Ngồi thì ngồi, tu thì phải đổ mồ hôi nha.', 'Đừng lơ là. Linh khí không chờ ai đâu.', 'Ngồi cạnh tôi mà ngáp là tôi ghi sổ đó.'],
    luandao: ['Lý thuyết hay đó, nhưng làm được chưa?', 'Nói thì dễ. Để xem ra tay thế nào.', 'Câu này không tệ, đỡ hơn mấy câu trước.'],
    win: ['Chậc. Thua. Lần sau tôi không nhường nữa đâu.', 'Ra đòn gắt đó. Hơi bất ngờ.', 'Được lắm. Thắng thì cũng đừng có phổng mũi.'],
    lose: ['Yếu. Về luyện thêm đi rồi tính.', 'Hồi nãy rén hả? Nhìn là biết.', 'Chưa tới công chuyện đâu, về tập tiếp.'],
    friend: ['Hừ, làm bạn thì làm. Đừng có mà ỷ lại.', 'Tạm được. Đừng làm tôi mất mặt.', 'Có thêm đứa cùng tu cũng không tệ.'],
    trade: ['Mua thì nói lẹ. Tôi không có thời gian.', 'Hàng thật giá thật, ai cũng như ai.', 'Cầm đi rồi tu cho tử tế.'],
  },
  merchant: {
    greet: ['Chào khách quý! Hôm nay có hàng mới, xem chút không?', 'Ủa, tới đúng lúc quá! Vừa mở hàng, giá hạt dẻ!', 'Mời bạn ngồi, uống chén trà rồi ta bàn chuyện làm ăn.'],
    tucung: ['Vừa tu vừa nhẩm sổ, hai việc không bỏ việc nào!', 'Ngồi chung tu cũng là đầu tư dài hạn đó nha.', 'Tu vi tăng, túi tiền tăng, đời cũng tăng, chốt!'],
    luandao: ['Luận đạo cũng như chốt kèo, nói rõ lý lẽ là thắng.', 'Quan điểm này bạn có thể bán được giá đó nha.', 'Nghe bạn nói xong đầu óc thông thoáng hẳn.'],
    win: ['Thua rồi, coi như phí marketing. Bạn đỉnh!', 'Nhận thua, lần sau tôi tính lại chiến lược.', 'Thua mà mừng vì kiếm được bạn mạnh như này.'],
    lose: ['Hôm nay chưa chốt được, mai quay lại nha.', 'Chưa thắng cũng không sao, lần sau tính tiếp.', 'Thua thì coi như học phí, tiết kiệm đỡ đau.'],
    friend: ['Kết bạn rồi nha, từ nay có ưu tiên hàng tốt!', 'Làm ăn lâu dài thì phải có người thân thiết!', 'Mừng ghê, có thêm một khách quen trong đời.'],
    trade: ['Hàng này tôi đảm bảo, không chất lượng thì tôi đổi cho!', 'Giá niêm yết, minh bạch, không lòng vòng.', 'Mua nhiều tôi quý, nhưng hạn mức ngày vẫn phải giữ nha!'],
  },
};
const TIME = {
  sang: ['Sáng sớm đã tu rồi hả, siêng ghê.', 'Chào buổi sáng! Hít một hơi linh khí đầu ngày nào.'],
  trua: ['Trưa rồi, cơm nước gì chưa?', 'Giờ trưa, linh khí hơi nóng, nhớ uống nước.'],
  chieu: ['Chiều rồi, nắng dịu, hợp tu đó.', 'Cuối ngày rồi, thu hoạch được gì chưa?'],
  toi: ['Tối rồi, trăng lên thì linh khí cũng dịu hơn.', 'Tối đẹp trời, tu một chút rồi nghỉ nha.'],
  khuya: ['Khuya rồi đó, đừng cày quá, giữ sức mai còn tu.', 'Giờ này còn thức hả? Cột sống ổn không?'],
};
const SHARED = {
  hello: ['Hi bạn. Có gì muốn nói không?', 'Ê, chào nha. Nay thế nào?', 'Chào chào. Có chuyện gì vui kể nghe thử.'],
  thanks: ['Có gì đâu, chuyện nhỏ.', 'Không có chi nha. Bạn cứ thoải mái.', 'Cảm ơn thì nhận, nhưng đừng khách sáo quá.'],
  bye: ['Ừ, đi nha. Nhớ nghỉ ngơi.', 'Hẹn gặp lại. Nhớ đột phá thành công nha.', 'Tạm biệt nè. Tu vui nha.'],
  laugh: ['Hehe, nghe vui vậy luôn.', 'Cười gì mà vui thế, kể mình nghe với.', 'Cười xỉu up xỉu down hả?'],
  praise: ['Ơ, khen vậy ngại ghê. Cảm ơn nha.', 'Biết là mình ổn rồi, nhưng nghe bạn khen vẫn vui.', 'Cảm ơn! Mà bạn cũng đâu có kém.'],
  tease: ['Ủa, nay bật chế độ phát ngôn không qua kiểm duyệt hả?', 'Nghe cũng có lý… nếu bỏ qua phần logic.', 'Câu này có tiềm năng, nhưng tiềm năng đi hơi lạc đường.', 'Tự tin là tốt, nhưng câu này cần thêm bản cập nhật.'],
  rude: ['Mình không thoải mái với cách nói đó. Nói chuyện bình tĩnh hơn thì mình tiếp nhé.', 'Có thể mình đang hiểu sai nhau. Ý bạn chính xác là gì?', 'Mình không muốn biến chuyện nhỏ thành tranh cãi. Dừng ở đây nha.'],
  sad: ['Nghe có vẻ bạn đang mệt thật. Nghỉ một chút cũng được, không cần ép mình xử lý mọi thứ ngay.', 'Mình hiểu, có hôm nặng nề thật. Nếu muốn kể thì mình nghe, không thì ngồi yên cạnh bạn cũng được.', 'Cảm ơn bạn đã nói ra. Hít thở chậm một chút, rồi làm một việc nhỏ cho mình thôi.'],
  crisis: ['Mình lo cho bạn. Chuyện này quan trọng hơn mọi thứ trong game — hãy nói với một người thân hoặc bạn tin cậy ngay bây giờ, hoặc liên hệ cơ sở hỗ trợ tâm lý gần bạn. Bạn không phải chịu một mình.', 'Nghe bạn nói mà mình thấy rất lo. Làm ơn đừng ở một mình: nhắn hoặc gọi cho người thân/bạn bè tin cậy, hoặc tìm sự hỗ trợ chuyên môn gần nơi bạn ở. Mình vẫn ở đây nếu bạn muốn nói tiếp.'],
  joke_intro: ['Nghe thử cái này:', 'Có một cái nè:', 'Kể nhanh một cái:'],
  who: ['Mình là đạo hữu NPC 🤖 do bot điều khiển — không phải người thật nha, nhưng cứ trò chuyện thoải mái.', 'NPC đó bạn! Do bot điều khiển, tu luyện như người chơi nhưng lời thoại là kịch bản có sẵn.'],
  help: ['Bạn thử `?daohuu` để xem danh sách, rồi tu luyện cùng / luận đạo / thử sức / kết bạn / mua bán. Chi tiết trong `?huongdandaohuu`.', 'Mình có thể tu cùng, luận đạo, so tài, kết bạn, hoặc bán đồ nhỏ. Xem `?huongdandaohuu` nha.'],
  trade: ['Muốn mua bán thì bấm 🛒 hoặc gõ `?daohuu muaban <số>`.', 'Hàng ở cửa hàng nha: `?daohuu muaban <số>`.'],
  feel: ['Mình ổn, đang tu đều đều. Bạn thì sao?', 'Cũng chill thôi, tu vi tăng từ từ. Bạn nay thế nào?', 'Bình thường, không drama. Còn bạn?'],
  hear: ['Mình nghe rõ nè, bạn cứ nói đi.', 'Nghe rõ lắm. Có gì bạn nói tiếp nha.', 'Rõ như ban ngày luôn. Bạn muốn nói gì?'],
  sorry: ['Không sao đâu, chuyện nhỏ. Mình không để bụng.', 'Ổn mà, đừng áy náy quá. Nói chuyện tiếp nha.'],
  wait: ['Ừ, cứ từ từ. Mình tu tiếp trong lúc chờ.', 'Okie, bạn cứ làm xong rồi quay lại.'],
  food: ['Nhắc ăn mới nhớ, tu luyện mà bụng đói thì khó tập trung lắm. Bạn ăn gì chưa?', 'Món ngon là liều thuốc tinh thần. Mình thì chỉ hấp thụ linh khí, nhưng nghe bạn kể vẫn thấy thèm.'],
  weather: ['Thời tiết đổi là người dễ mệt lắm, nhớ giữ ấm hoặc uống đủ nước nha.', 'Trời như vậy mà ngồi tu thì hợp đó, vừa yên tĩnh vừa dễ vào định.'],
  sleep: ['Ngủ đủ quan trọng hơn cày thêm một giờ. Nghỉ đi rồi mai tu tiếp.', 'Nếu mất ngủ thì thử hít thở chậm, bỏ điện thoại xuống một lát nha.'],
  game: ['Game thì mình rành phần tu luyện với bí cảnh thôi. Bạn đang kẹt chỗ nào?', 'Cày game nhớ nghỉ mắt nha. Cần mẹo tu nhanh thì hỏi mình "bí quyết tu nhanh".'],
  love: ['Chuyện tình cảm khó nói lắm, mình chỉ biết nghe thôi. Bạn kể thêm đi?', 'Tình cảm thì đừng ép, tới đâu hay tới đó. Bạn đang nghĩ gì vậy?'],
  work: ['Học hay làm đều mệt, nhưng làm từng bước nhỏ là qua. Có chuyện gì kể mình nghe.', 'Deadline thì ai cũng sợ. Chia nhỏ việc ra làm từng phần, đỡ nặng đầu hơn nhiều.'],
  money: ['Linh Thạch hay tiền thật thì cũng phải tính toán cho kỹ. Trong game, bạn có thể bán đồ nhỏ cho mình ở `?daohuu muaban <số>`.', 'Tiền bạc nhiều lúc làm người ta áp lực. Chuyện chi tiêu cứ từ từ, đừng vội.'],
  hobby: ['Sở thích hay đó, giữ đời sống có chỗ thở. Bạn thích nhất cái nào?', 'Nghe vui đó. Kể thêm một chút nghe thử, mình tò mò.'],
  about: ['Mình là NPC 🤖 sống trong bot, nên không có nhà hay tuổi như người thật. Nhưng cứ hỏi, mình kể được chuyện tu luyện.', 'Mình thì ở trong bot thôi, sở thích chính là tu luyện và nghe bạn kể chuyện.'],
  family: ['Gia đình, thú cưng… là những thứ làm mình thấy ấm. Bạn kể thêm nghe thử?', 'Nghe thương đó. Có người để nhớ tới là quý rồi.'],
  agree: ['Ừ, mình cũng nghĩ vậy.', 'Chuẩn luôn. Bạn muốn nói tiếp chuyện đó không?'],
  disagree: ['Ồ, bạn nghĩ khác hả? Nói mình nghe lý do đi, biết đâu mình đổi ý.', 'Không đồng ý cũng được. Bạn thấy sao mới đúng?'],
  emoji: ['Nhìn cái là biết tâm trạng rồi. Có chuyện gì vậy, kể mình nghe?', 'Hehe, bạn gửi biểu cảm là mình hiểu sơ sơ. Nói thêm bằng chữ nha.'],
  listen: ['Ừm, mình nghe nè. Rồi sao nữa?', 'Nghe vậy à. Kể thêm một chút đi, mình tò mò.', 'Ra là vậy. Bạn thấy thế nào về chuyện đó?', 'Mình hiểu sơ sơ rồi. Bạn muốn mình góp ý hay chỉ cần người nghe?'],
  q_unknown: ['Câu hỏi này mình không chắc, nói bừa thì mất công. Hỏi về tu luyện, tiếng lóng hay đạo hữu thì mình trả lời chắc hơn nha.', 'Cái này ngoài tầm hiểu biết của mình rồi. Bạn thêm ngữ cảnh thử xem, biết đâu mình đoán ra.', 'Hỏi khó đó nha. Mình chỉ rành chuyện tu luyện, tiếng lóng và game thôi.'],
  short: ['Hửm? Nói thêm một chút đi, mình đang nghe đây.', 'Ngắn quá, kể thêm chút đi cho mình có chuyện mà trò chuyện nha.'],
  unknown: ['Câu này mình chưa bắt kịp. Bạn nói rõ hơn được không?', 'Hơi lạc đường rồi nha, nói lại ngắn gọn giúp mình.', 'Mình chưa hiểu ý. Bạn thử hỏi kiểu khác xem.', 'Khoan, để mình tải lại dữ liệu vừa nghe… vẫn chưa hiểu. Nói rõ hơn nha.'],
  ack: ['Ừ, vậy nha. Có gì cứ hỏi mình.', 'Okela. Còn gì muốn nói không?', 'Rồi, mình nghe đây. Bạn muốn bàn gì tiếp?', 'Ok luôn. Muốn tu cùng hay luận đạo thì bấm nút nhé.'],
  tips: ['Mẹo nhỏ: tu luyện cùng mình mỗi ngày (cooldown 30 phút) rồi luận đạo thêm là có tu vi đều. Kết bạn đủ thân thì được thêm bonus.', 'Đều đặn quan trọng hơn gấp gáp: tu luyện cùng, luận đạo, thử sức trong hạn mức mỗi ngày, đừng bỏ buổi nào. Chi tiết xem `?huongdandaohuu`.'],
  noword: ['Từ này mình chưa có trong sổ, không dám đoán bừa. Bạn cho thêm ngữ cảnh được không? Tiếng lóng đổi nhanh và mỗi nhóm hiểu một kiểu.', 'Mình chưa biết từ này nên không dám bịa nghĩa. Bạn thử gõ `?tudien <từ khác>` hoặc kể mình nghe nó dùng thế nào.'],
};
const JOKES = [
  'Kế hoạch tu luyện sớm đã được triển khai thành công… trong giấc mơ.',
  'Linh Thạch của tôi giống wifi quán cà phê: thấy có nhưng chẳng bao giờ đủ.',
  'Đan lô nổ lần thứ ba, tôi gọi đó là "buff kinh nghiệm cho nhà bếp".',
  'Bí cảnh dạy tôi một điều: boss không rớt đồ thì rớt… niềm tin.',
  'Tưởng là side quest, ai ngờ thành nhiệm vụ chính — tu tiên cũng vậy.',
  'Patch note hôm nay: dậy sớm tăng 5 phút, tỉ lệ kéo chăn tiếp vẫn 99%.',
  'Người ta nói "không thành công thì thành nhân", tôi thì "không đột phá thì thành… trà sữa".',
  'Máy tính chậm là vì nó đang suy ngẫm về những quyết định trong cuộc đời.',
];
module.exports = { STYLE, MODERN, TIME, SHARED, JOKES };
