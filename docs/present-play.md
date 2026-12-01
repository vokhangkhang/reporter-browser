# Present Play

`present:play` chạy một flow Playwright định nghĩa trong JSON, đọc lời thuyết minh bằng Windows Speech Synthesis, chờ người dùng xác nhận sau từng câu và có thể bật/tắt ghi hình Xbox Game Bar.

Engine đọc mặc định là `gtts`, đúng bộ thư viện trong `stupid.py`: `gTTS + pydub + simpleaudio`. Runner dùng `tts.pythonPath` trong `reporter.config.local.json`, hiện đã trỏ tới virtualenv của `stupid.py`: `D:\code_python\myenv\Scripts\python.exe`. MP3 được tạo trong thư mục tạm, phát đồng bộ và tự xóa sau khi phát xong. Có thể đổi sang Edge TTS bằng `--tts-engine edge-tts`.

## Chuẩn bị

1. Mở Chrome automation bằng `npm.cmd run chrome:start` và giữ cửa sổ đó mở.
2. Đăng nhập môi trường cần test.
3. Kiểm tra CDP bằng `npm.cmd run chrome:check`.
4. Kiểm tra voice Windows trong Settings nếu giọng đọc không phù hợp.

## Chạy

```powershell
npm.cmd run present:play -- --plan plan/demo-presentation.json --windows-recording --metrics plan/results/demo-metrics.json
```

Nếu Xbox Game Bar không tạo được file, dùng video Playwright bằng Chrome profile tạm thời:

```powershell
npm.cmd run present:play -- --plan plan/demo-presentation.json --playwright-video --no-confirm --metrics plan/results/demo-metrics.json
```

Video sẽ được ghi tại `plan/results/video/` dưới dạng `.webm`. Chế độ này không dùng hoặc đóng profile Chrome automation hiện tại.

Nếu máy chưa có voice Windows/Chrome, thêm `--allow-silent` để vẫn quay thao tác browser nhưng metrics sẽ đánh dấu `speechEngine: "silent-unavailable"`.

Sau mỗi câu, chương trình đọc xong rồi hỏi `Đã phát xong câu này chưa?`. Nhấn Enter để tiếp tục hoặc nhập `stop` để dừng.

`--no-confirm` bỏ qua bước hỏi xác nhận. Mặc định hiện là **2.5x**, giống `speakfalse()` trong `stupid.py` (`tts.defaultRate: 15`). Có thể ghi đè bằng `--speech-rate 0` để về 1.0x hoặc `--speech-rate 2` để chạy khoảng 1.2x. Nếu engine TTS lỗi, runner dừng để tránh dùng nhầm giọng. Chỉ dùng `--fallback-speech` nếu muốn cho phép fallback sang voice cũ của Chrome.

## Định dạng plan

Các action hiện hỗ trợ: `goto`, `click`, `fill`, `press`, `upload`, `playAudio`, `expectText`, `expectUrl`, `wait`, `screenshot`.

Plan so sánh staging/production mẫu nằm ở `plan/laztar-comparison.json`; thêm các action `measurePage` và `inspectSeo` để ghi chỉ số tải trang, tài nguyên, metadata, canonical, hreflang, H1, JSON-LD, word count và ảnh thiếu `alt`.

Để chạy toàn bộ URL có trong sitemap của hai môi trường, dùng `plan/laztar-full-comparison.json`. Action `sitemapCompare` tự thu URL từ `/sitemap.xml`, giới hạn bằng `maxPages`, đo từng route trên cả hai origin và chụp screenshot từng trang.

Để trình bày trực tiếp từng trang chính và chỉ một project detail, dùng `plan/laztar-guided-comparison.json`. Action `guidedCompare` sẽ đọc lời dẫn trước/sau mỗi môi trường và đọc các số liệu so sánh sau từng route.

Guided comparison mặc định scroll từ đầu đến cuối mỗi trang ở cả hai môi trường để kích hoạt reveal/animation và ghi `scrollDurationMs`, `scrollHeight`, `finalScrollY`.

Mỗi step có thể có `say`, `speechRate`, `timeout`, `waitUntil`. URL tương đối được ghép với `baseUrl`.

`upload` dùng `{ "selector": "input[type=file]", "path": "audio/demo.mp3" }`. `playAudio` dùng `{ "selector": "audio", "rate": 1.25, "path": "audio/demo.mp3", "deleteAfterPlay": true }`, chờ event `ended`, ghi `playCount`, `playbackRate` và `durationMs` vào metrics rồi xóa đúng file audio tạm. Chỉ bật `deleteAfterPlay` cho file tạm, không dùng với file gốc cần giữ lại.

## Ghi hình Windows

`--windows-recording` gửi phím tắt `Win+Alt+R` trước khi chạy và sau khi hoàn tất. Xbox Game Bar phải được bật và Windows phải cho phép ghi hình cửa sổ Chrome. Nếu Game Bar không bật, test vẫn chạy nhưng không có video Windows.

Runner chỉ tạo và đóng tab do chính nó tạo; không đóng Chrome hoặc các tab có sẵn.
