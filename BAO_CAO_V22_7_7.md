# BÁO CÁO V22.7.7 — Khởi động là quét bù ngay

## Vấn đề phát hiện
Trong `autocap227.run()` (chạy lúc khởi động), bước quét đột phá +0 nằm SAU điều kiện `if (!enabled()) return` của công tắc bù theo chuẩn cảnh giới (`?capchiso auto`). Nếu Admin tắt công tắc đó thì lúc khởi động bot bỏ qua luôn bước quét đột phá +0 (chỉ còn quét định kỳ sau 10 phút). Ngoài ra khi `?budotpha auto tat` có một lỗi nhỏ (`bp.aborted` trên null) làm log báo lỗi sai.

## Sửa
- `run()`: quét đột phá +0 ngay khi khởi động, chỉ phụ thuộc công tắc `autobudotpha`; phần bù theo chuẩn cảnh giới vẫn theo `autocapchiso` như cũ.
- Sửa kiểm tra null.

## Kiểm thử
`test_breakthrough227.js` mục 20: khởi động bù ngay; tắt `autocapchiso` vẫn bù; tắt `autobudotpha` thì không bù và không báo lỗi; bật lại thì bù tiếp. 1619 kiểm tra đạt.

## Giới hạn
Chưa chạy trên Discord thật. Chỉ chạy lại các test liên quan (không chạy hồi quy đầy đủ cho bản nhỏ này).
