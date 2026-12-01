# Cấu trúc và vòng đời file local

Lưu dữ liệu công việc và kết quả chạy dưới `.local/`. Thư mục `plan/` và `reports/` ở gốc repo là vị trí cũ. Cấu hình cá nhân `reporter.config*.local.json` ở gốc để `REPORTER_CONFIG` chọn được như trước. Trong Git, `examples/` chỉ chứa dữ liệu giả và `docs/` chỉ chứa hướng dẫn dùng chung.

| Vị trí | Dùng để lưu | Giữ đến khi |
| --- | --- | --- |
| `.local/snapshots/<project>/<YYYY-MM>/<scope>/` | Nguồn chuẩn hóa cho `pm:report`, đặt tên `pm.json`, `slack.json`, `drive.json` theo [schema snapshot](snapshots.md) | Kết thúc đối chiếu và còn cần tái tạo báo cáo. Khi chạy lại cùng phạm vi, cập nhật snapshot theo dữ liệu thực tế |
| `.local/plans/<project>/<YYYY-MM>/` | Kế hoạch còn dùng, nội dung dự kiến, cấu hình QA. Kịch bản `present:play` dùng `.local/plans/presentations/` | Có bản thay thế hoặc kế hoạch đã đóng và cần lưu vết |
| `.local/reports/<project>/<YYYY-MM>/` | Bản báo cáo để đọc, chia sẻ nội bộ hoặc tái tạo. Giữ `.md` và `.md.json` cùng nhau nếu `pm:report` sinh cả hai | Hết nhu cầu bàn giao và truy xuất theo kỳ |
| `.local/evidence/<project>/<YYYY-MM>/<work-item>/` | Bằng chứng được trích dẫn, ảnh QA, kết quả đọc lại sau cập nhật và biên nhận | Báo cáo hoặc quyết định liên quan còn cần đối chiếu |
| `.local/evidence/presentations/<run-id>/` | Metrics, ảnh và video Playwright của từng lần chạy presentation | Còn cần so sánh lần chạy hoặc giữ bằng chứng đã dùng |
| `.local/diagnostics/` | Kết quả chẩn đoán mới nhất của `chrome:check` hoặc `pm:ui` | Lần chạy tiếp theo ghi đè file cùng tên |
| `.local/tmp/<run-id>/` | Script dùng một lần, file trung gian, dữ liệu test và ảnh thử phục vụ lần chạy hiện tại | Dọn ngay sau khi xác minh đầu ra. Với lần chạy lỗi, giữ đúng phần cần để tái hiện rồi dọn sau khi xử lý |
| `.local/archive/<batch>/` | Dữ liệu lịch sử, bản sao trước khi ghi hoặc script cũ có giá trị đối chiếu. `migration-index.json` ghi đường dẫn trước/sau khi dọn nếu có đợt di chuyển | Sau khi xác định không còn phụ thuộc hoặc giá trị đối chiếu |
| `.local/demo/`, `.local/exports/` | Kết quả demo giả và bản nguồn sạch của `share:prepare` | Hết nhu cầu xem demo hoặc dùng bản xuất |
| `.local/chrome-automation/` | Profile do Chrome quản lý | Giữ nguyên, nằm ngoài mọi thao tác dọn file của Reporter |

Dùng slug dự án trong đường dẫn. Dùng `cross-project` cho báo cáo chung nhiều dự án, `sprint-1` hoặc tên tương đương cho phạm vi sprint, và `all` khi phạm vi thực sự là toàn dự án. Phân biệt các bộ lọc hoặc tập sprint nếu chúng cùng kỳ. Tên file dùng `kebab-case`; với tài liệu theo ngày, thêm `YYYY-MM-DD`, ví dụ `qa-review-2026-11-15.md`. Giữ đường dẫn chính thức ổn định cho công việc chạy lặp lại và dùng thư mục riêng cho lần chạy có bằng chứng cần giữ.

## Tra cứu qua INDEX.md

1. Mở `.local/INDEX.md`, theo link đến nhóm dữ liệu rồi chọn dự án, kỳ và phạm vi trong `INDEX.md` của từng cấp.
2. Đọc mục **Nên mở** hoặc **Ghi chú** để chọn bản chốt, file dữ liệu đi kèm hoặc bằng chứng phù hợp. Mở đúng file nguồn để xác minh nội dung hoặc số liệu cần dùng.
3. Nếu một file quan trọng chưa có trong index, bổ sung ghi chú và chạy `npm.cmd run local:index`. Lệnh đọc tên file và thư mục để làm mới mục **Danh mục**, gồm link tương đối đến file và `INDEX.md` cấp con. Phần ghi chú nằm ngoài hai marker `local-index:begin` và `local-index:end` được giữ nguyên.

Mỗi thư mục lưu dữ liệu lâu dài có một `INDEX.md`. Với thư mục có dữ liệu cần phân biệt, ghi ngắn mục đích, dự án và kỳ, file nên mở trước, nguồn liên quan và trạng thái như `đầy đủ`, `chưa đủ` hoặc `lịch sử`. Chỉ ghi trạng thái sau khi kiểm tra, kèm mốc thu thập nếu đã có. Index của `tmp` và `exports` là đầu mối ở cấp nhóm. Thư mục làm việc tạm, thư mục bên trong bản xuất và profile Chrome nằm ngoài cây index tự sinh.

## Tạo mới và sửa file

| Loại file | Tên và cấu trúc cần giữ |
| --- | --- |
| Snapshot `.json` | `pm.json`, `slack.json`, `drive.json` theo [schema snapshot](snapshots.md). Chọn một thư mục riêng cho mỗi tổ hợp dự án, kỳ và phạm vi. |
| Báo cáo hoặc kế hoạch `.md` | `chu-de-yyyy-mm-dd.md` cho tài liệu theo ngày, hoặc tên ổn định như `sprint-2.md` cho đầu ra lặp lại. Ghi tiêu đề, kỳ/phạm vi, nội dung chính, nguồn và giới hạn. Giữ bản `.md.json` cùng tên nếu được script sinh ra. Nháp DAILY theo [mẫu DAILY](daily-format.md). |
| Bằng chứng và biên nhận | Tên mô tả nội dung như `task-123-readback-2026-11-15.json`. Với JSON tự tạo, ghi thời điểm thực tế, phạm vi, nguồn và kết quả, kèm lỗi nếu có. Đặt ảnh hoặc metrics của cùng lần chạy trong một thư mục chung và liên kết từ báo cáo. |
| Lịch sử và file tạm | `archive/<batch>` có ghi chú về nguồn gốc và mục đích lưu. `tmp/<run-id>` chứa các file do lần chạy tạo và có thể dọn riêng. |

Dùng chữ thường, số và dấu `-` cho tên mới, trừ tên chuẩn như `INDEX.md`, tên nguồn đã được cấu hình hoặc quy ước của công cụ. Tránh hậu tố `new`, `final-final` hoặc `copy`. Nếu cùng phạm vi và cùng mục đích, chỉnh file hiện có và cập nhật ghi chú trạng thái khi cần. Nếu đổi dự án, kỳ, sprint hoặc bộ lọc, tạo đường dẫn tương ứng. Nếu bản cũ đang được trích dẫn, lưu bản theo thời điểm và giữ link dẫn đến đúng phiên bản.

Khi thêm, đổi tên, di chuyển hoặc bỏ file, cập nhật config, link nguồn và ghi chú ở thư mục cũ lẫn mới trong cùng lần làm việc. Chạy `npm.cmd run local:index`, rồi mở các link đã sửa để kiểm tra.

## Khi bắt đầu một lần chạy

1. Đọc cấu hình đang dùng và chọn dự án, kỳ, phạm vi. Kiểm tra đường dẫn input/output trước khi tạo file.
2. Nếu cần file tạm, tạo một thư mục mới dưới `.local/tmp/` với tên duy nhất, ví dụ tạo bằng `mkdtemp`. Ghi đường dẫn file do lần chạy sở hữu. Dùng đường dẫn tuyệt đối hoặc `localPath()` trong script để tránh phụ thuộc thư mục hiện tại.
3. Chỉ lấy dữ liệu cần cho công việc. Với snapshot, lưu phạm vi, `collectedAt` và mức độ đầy đủ theo schema. File PM lịch sử hoặc chưa đủ phạm vi chỉ dùng làm bằng chứng của lần đọc đó.

## Khi kết thúc

1. Đọc lại báo cáo hoặc kết quả đã ghi. Chuyển tài liệu chốt và bằng chứng cần giữ từ `tmp/` sang `reports/`, `plans/` hoặc `evidence/`, cập nhật liên kết và config tới đường dẫn mới nếu có.
2. Xóa đúng các file tạm do lần chạy tạo trong `finally` hoặc hook dọn của test. Trước khi di chuyển hoặc xóa cả thư mục, xác minh đường dẫn thực nằm trong vùng dự kiến và kiểm tra junction/symlink. Với file nguồn đang dùng, dữ liệu duy nhất hoặc chưa rõ mục đích, lưu ở `archive/` cùng ghi chú để tra lại.
3. Nếu lần chạy bị ngắt và để lại `tmp/<run-id>`, xác minh lần chạy đã dừng và rà nhanh nội dung trước khi dọn riêng thư mục đó. Các lệnh Reporter không quét xóa chung `.local/`. `present:play` giữ metrics của cả lần thành công và lần lỗi. `npm.cmd test` dọn thư mục fixture của từng lần chạy.

Giữ link nguồn hoặc biên nhận đủ để đối chiếu. Không lưu token, mật khẩu, URL tải xuống có chữ ký hoặc bản sao dữ liệu phiên đăng nhập. File trong `archive/` là hồ sơ theo thời điểm, có thể chứa đường dẫn cũ. Nếu cần chạy lại một script cũ, đọc và cập nhật đường dẫn, phạm vi cũng như quyền ghi trước khi chạy.
