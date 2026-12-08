# Tự gộp cảnh theo nhân vật — thiết kế ngắn

## Ý định
Video `1_ok.mp4` chỉ có 3 nhân vật (bé gái, bà, chó) nhưng quét ra 10 thẻ: cùng một bé lúc nghiêng, khóc, mờ thành thẻ riêng. Người dùng không rành CNTT phải tự bấm "Gộp" nhiều lần và nhìn 10 thẻ rối. Muốn: màn hình chỉ còn các nhân vật chính, chọn 1 ảnh cho mỗi nhân vật là xong. Mọi trạng thái (khóc, nghiêng) dùng chung 1 ảnh — FaceFusion giữ biểu cảm của video, không cần ảnh riêng cho từng trạng thái.

## Mục tiêu / không làm / thất bại
- Mục tiêu: gán ảnh cho 1 thẻ → các thẻ cùng người tự vào nhân vật đó; thẻ phụ không gán ảnh thu gọn.
- Không làm: AI tự đoán số nhân vật; đổi ngưỡng gom nhóm của engine.
- Thất bại dù "chạy được": gộp nhầm người khác vào nhân vật → mặt mới dán lên người lạ (spec: "đổi nhầm người"). Phần tự gộp luôn phải thấy và bỏ được.

## Các cách đã cân nhắc
1. **Tự gộp quanh thẻ đã gán ảnh (chọn).** Chỉ dùng cặp gợi ý engine đã có (< 0,41, không bao giờ cùng khung), cộng điều kiện "láng giềng gần nhất". Ít đổi, an toàn, người dùng quyết định ai là nhân vật.
2. Nhập "video có mấy nhân vật" rồi chia k nhóm: trên dữ liệu thật chia sai (thẻ mờ n6, bé khóc n7 dính nhóm chó).
3. Hạ ngưỡng gom chung: dính người lạ, ảnh hưởng mọi video.

## Thiết kế
- Engine: `quet.json` thêm `cung_khung: [[a, b], ...]` — cặp thẻ từng xuất hiện cùng một khung (chắc chắn khác người). `PHIEN_BAN` 3 (quét lại một lần).
- Quy tắc tự gộp (renderer, tính lại mỗi lần, không lưu):
  - Chỉ thẻ **chưa gán ảnh**, chưa nằm trong nhóm gộp tay, chưa bị người dùng bỏ, mới được tự gộp.
  - Lặp đến khi không đổi: thẻ c vào nhóm G (nhóm có thẻ đã gán ảnh) khi cạnh gợi ý gần nhất của c (trong `goi_y_gop`, chỉ tính cạnh tới thẻ chưa bị loại) nối tới một thành viên của G, và c không `cung_khung` với thành viên nào của G.
  - Hai thẻ đều đã gán ảnh không bao giờ tự gộp vào nhau.
- Hiển thị: "thẻ chính" = thẻ đã gán ảnh, hoặc thẻ không bị tự gộp có số lần ≥ 3% tổng số lần. Các thẻ còn lại vào mục thu gọn "Người khác — giữ nguyên mặt (k)", mở ra vẫn gán ảnh được.
- Thẻ nhân vật ghi "Tự gộp N cảnh giống" với ảnh nhỏ từng cảnh; nút bỏ từng cảnh (thẻ đó không tự gộp lại nữa cho tới khi quét video khác).
- Chạy (`taoThamSoDoi`), cảnh báo trước khi chạy, chọn ảnh: dùng nhóm hiệu lực = gộp tay + tự gộp.

## Kết quả mong đợi trên `1_ok.mp4` (số đo thật)
Gán ảnh cho n1 (bé) và n2 (bà): n4, n7, n9 tự vào bé; không gì vào bà; thẻ chính: n1, n2, n3 (chó); thu gọn: n5, n6, n8, n10.

## Để người xây quyết
Bố cục mục thu gọn, chữ ghi cụ thể trên thẻ.
