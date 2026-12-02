# BÁO CÁO V22.7.8 — Lệnh chẩn đoán `?chandoandotpha`

## Lý do
Người dùng báo sau V22.7.5–V22.7.7 chỉ số vẫn không đổi. Mình không thấy dữ liệu thật nên không thể khẳng định nguyên nhân. Các khả năng:
1. Chỉ số gốc của người đó đã **≥ trần 2e14** → đột phá vẫn cộng 0 (công thức chặn để không tràn số nguyên an toàn của JS). Tự bù cũng không có chỗ để bù.
2. Người đó **chưa có nhật ký đột phá** trong `bt227_log` (bot cũ hơn 22.7.0, hoặc chưa đột phá từ bản 22.7.0) → `?budotpha` không có gì để bù.
3. Bot trên host **chưa chạy bản mới** (chưa push/chưa restart).
4. Công tắc tự bù đang tắt.

## Thêm
`?chandoandotpha` (prefix `?` hoặc `!`, không tăng số slash): hiện phiên bản bot, trần, % chỉ số so với trần, Lực Chiến, nhật ký 5 lần đột phá gần nhất (gain từng chỉ số), số lần cần/đã bù, và **Kết luận** theo 4 khả năng trên. Chỉ đọc. Admin: `?chandoandotpha <ID>`.

## Kiểm thử
`test_breakthrough227.js` mục 21: chạm trần, chưa có nhật ký, còn bù được, quyền Admin, chỉ đọc. 1626 kiểm tra đạt.

## Giới hạn
- Chưa chạy trên Discord thật. Bản này KHÔNG sửa nguyên nhân (vì chưa biết nguyên nhân thật) — chỉ giúp xác định.
- Nếu kết luận là "vượt trần": cần quyết định hướng xử lý (nâng trần cần đổi cách lưu/tính Lực Chiến vì vượt số nguyên an toàn, hoặc hạ chỉ số gốc về mức chuẩn).
