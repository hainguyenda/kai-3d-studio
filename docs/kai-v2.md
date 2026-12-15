# Kai 3D Studio 2.0

Dùng **Mẫu V2** để thử 8 cảnh trong [giấc mơ của Kai](../tap-thu/kai_v2_demo.json). Lưu .kai trước khi đổi kịch bản. Khi dựng tập mới, chọn JSON → Kiểm tra JSON → Áp dụng JSON. Dùng bảng phân cảnh để kiểm tra bố cục, chọn ảnh để tua đến cảnh. Bật vùng an toàn khi xem dọc. Đường viền chỉ hiện trên màn hình dựng.

## Trường tùy chọn trong từng beat

```json
{
  "scene": "science_lab",
  "cameraPreset": "front_medium",
  "characterAction": "hold_object",
  "emotion": "thoughtful",
  "prop": "thermometer",
  "actionSpeed": 0.8,
  "cameraMotion": {"type": "dolly_in", "duration": 2, "startZoom": 1, "endZoom": 1.2, "easing": "easeInOut"},
  "transition": "manga",
  "soundEffects": [{"name": "pop", "at": 0.15, "volume": 0.32}]
}
```

Giữ id riêng cho mỗi beat, lời ja_narration, vi_note, hudStart và hudEnd như mẫu. Thời gian tính bằng giây từ đầu beat. Âm thanh có volume từ 0 đến 1. Mốc nằm ngoài cảnh sẽ bị bỏ qua. Dùng sfx cho chữ manga và soundEffects cho âm thanh tổng hợp. actionSpeed chỉ thay đổi tốc độ động tác mới, không tác động giọng. Mỗi cảnh dùng một đạo cụ, chọn động tác phù hợp như eat_drink với noodles hoặc check_watch với watch. Chọn Kai mặc định để dùng biểu cảm.

| Nhóm | Giá trị mới |
|---|---|
| scene | japanese_home, shibuya_crossing, science_lab, shinkansen, konbini, future_city, human_body, dinosaur_world |
| cameraPreset gợi ý | front_medium, front_close, wide_street, side_low |
| cameraMotion.type | dolly_in, pull_out, orbit, follow, pov, dive, punch, shake |
| characterAction | walk, run, panic_run, trip_fall, crawl, swim, climb, sit, sleep, wake_up, panic_head, thinking, laugh, exhausted, check_watch, hold_object, push_object, eat_drink |
| emotion | laughing, crying, panic, angry, dizzy, sleepy, thoughtful, confident |
| prop | phone, watch, backpack, cup, noodles, ball, umbrella, telescope, thermometer, oxygen |
| soundEffects.name | whoosh, boom, boing, scratch, heartbeat, tick, pop, splash, error, sparkle |

Các cảnh là minh họa cách điệu. Dùng orbit, follow và pov ở cảnh có Kai. Với cảnh thiên văn, ưu tiên góc chuyên dụng và zoom nhẹ. Động tác chạy, đi, bò, bơi và leo có di chuyển vị trí trong 8 cảnh mới. Tránh dùng prop cùng gậy chỉ biểu đồ.

## Trước khi đăng

Tạo giọng, nghe lại cách đọc, kiểm tra credit, xem cảnh có cảnh báo rồi chọn Xuất thử 15s hoặc Xuất cảnh hiện tại. Khi xuất riêng, đồng hồ hoạt ảnh chạy lại từ đầu cảnh. Xuất video MP4 để lấy toàn bộ tập. Nếu trình duyệt không có H.264, dùng Chrome hoặc Edge có hỗ trợ mã hóa.

Lưu .kai để mang theo ảnh cục bộ, giọng đã tạo, nhạc, thông số xuất. Âm thanh được lưu dạng WAV PCM 16 bit nên tệp có thể lớn. Không lưu mật khẩu, khóa API hoặc cấu hình dịch vụ giọng. Chọn lại đúng người đọc khi cần tạo thêm lời hoặc sao chép credit. Sau khi tải lại trang hãy mở lại .kai để phục hồi đủ tài nguyên. Chỉ mở dự án từ nguồn tin cậy.
