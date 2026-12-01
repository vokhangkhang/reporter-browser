# Present Play

`present:play` chạy một kịch bản Playwright từ JSON, đọc lời dẫn bằng engine đã chọn, chờ xác nhận sau từng câu và có thể bật ghi hình Xbox Game Bar.

Engine đọc mặc định là `gtts` (`gTTS + pydub + simpleaudio`). Đặt `tts.pythonPath` trong cấu hình cá nhân theo virtualenv trên máy. MP3 được tạo trong thư mục tạm của hệ điều hành và tự xóa sau khi phát. Có thể đổi sang Edge TTS bằng `--tts-engine edge-tts`.

Chỉ cần cài Python và thư viện trợ giúp khi dùng lời dẫn. Với `gtts`, cài `gTTS`, `pydub`, `simpleaudio` trong môi trường Python đã chọn và cung cấp FFmpeg trên `PATH` để đọc MP3. Với `edge-tts`, cài `edge-tts` và cung cấp `ffplay.exe` trên `PATH`. Thêm nhóm sau vào cấu hình local và thay đường dẫn bằng Python trên máy của bạn.

```json
{
  "tts": {
    "pythonPath": "C:/path/to/venv/Scripts/python.exe",
    "engine": "gtts",
    "defaultRate": 0
  }
}
```

Đoạn ví dụ là phần `tts` để ghép vào file hiện có. Với Edge TTS có thể thêm `tts.voice`, ví dụ `vi-VN-HoaiMyNeural`.

## Chuẩn bị

1. Mở Chrome automation bằng `npm.cmd run chrome:start` và giữ cửa sổ đó mở.
2. Đăng nhập môi trường cần test.
3. Kiểm tra CDP bằng `npm.cmd run chrome:check`.
4. Kiểm tra voice Windows trong Settings nếu giọng đọc không phù hợp.

## Chạy

Sau khi clone, sao chép kịch bản mẫu sang thư mục local rồi thay `baseUrl` và các bước theo môi trường của bạn.

```powershell
New-Item -ItemType Directory -Path .local/plans/presentations -Force | Out-Null
$reporterPlan = '.local/plans/presentations/demo-presentation.json'
if (-not (Test-Path -LiteralPath $reporterPlan)) {
    Copy-Item -LiteralPath examples/presentation.plan.json -Destination $reporterPlan
}
```

```powershell
npm.cmd run present:play -- --plan .local/plans/presentations/demo-presentation.json --windows-recording
```

Nếu Xbox Game Bar không tạo được file, dùng video Playwright bằng Chrome profile tạm thời:

```powershell
npm.cmd run present:play -- --plan .local/plans/presentations/demo-presentation.json --playwright-video --no-confirm
```

Tạo kịch bản riêng trong `.local/plans/presentations/`. Mỗi lần chạy có `metrics.json`, ảnh theo từng bước và video `.webm` nếu dùng Playwright, tại `.local/evidence/presentations/<run-id>/`. Có thể đặt đường dẫn cụ thể dưới `.local/` bằng `--metrics`, `--video-dir`, `screenshot.path` hoặc `screenshotDir`. Xem [quy tắc lưu file local](local-data.md).

Thêm `--allow-silent` nếu muốn tiếp tục khi engine giọng đọc gặp lỗi. Metrics đánh dấu `speechEngine: "silent-unavailable"` cho câu không phát được.

Sau mỗi câu, chương trình đọc xong rồi hỏi `Đã phát xong câu này chưa?`. Nhấn Enter để tiếp tục hoặc nhập `stop` để dừng.

`--no-confirm` bỏ qua bước hỏi xác nhận. Nếu không đặt tốc độ ở kịch bản, CLI hoặc cấu hình, runner dùng tốc độ chuẩn. Với `gtts`, `--speech-rate 2` tương ứng khoảng 1.2x. Dùng `--fallback-speech` để cho phép đổi sang giọng Chrome khi engine đã chọn gặp lỗi.

## Định dạng plan

Các action hiện hỗ trợ: `goto`, `click`, `fill`, `press`, `upload`, `playAudio`, `expectText`, `expectUrl`, `wait`, `screenshot`.

Để so sánh staging/production, thêm các action `measurePage` và `inspectSeo` để ghi chỉ số tải trang, tài nguyên, metadata, canonical, hreflang, H1, JSON-LD, word count và ảnh thiếu `alt`.

Action `sitemapCompare` tự thu URL từ `/sitemap.xml`, giới hạn bằng `maxPages`, đo từng route trên cả hai origin và chụp screenshot từng trang.

Action `guidedCompare` trình bày các route được chọn, đọc lời dẫn trước/sau mỗi môi trường và đọc số liệu so sánh sau từng route.

Guided comparison mặc định scroll từ đầu đến cuối mỗi trang ở cả hai môi trường để kích hoạt reveal/animation và ghi `scrollDurationMs`, `scrollHeight`, `finalScrollY`.

Mỗi step có thể có `say`, `speechRate`, `timeout`, `waitUntil`. URL tương đối được ghép với `baseUrl`.

`upload` dùng `{ "selector": "input[type=file]", "path": "audio/demo.mp3" }`. `playAudio` dùng `{ "selector": "audio", "rate": 1.25, "path": "audio/demo.mp3", "deleteAfterPlay": true }`, chờ event `ended`, ghi `playCount`, `playbackRate` và `durationMs` vào metrics rồi xóa đúng file audio tạm. Chỉ bật `deleteAfterPlay` cho file tạm, không dùng với file gốc cần giữ lại.

## Ghi hình Windows

`--windows-recording` gửi phím tắt `Win+Alt+R` trước khi chạy và sau khi hoàn tất. Xbox Game Bar phải được bật và Windows phải cho phép ghi hình cửa sổ Chrome. Nếu Game Bar không bật, test vẫn chạy nhưng không có video Windows.

Runner chỉ tạo và đóng tab do chính nó tạo; không đóng Chrome hoặc các tab có sẵn.
