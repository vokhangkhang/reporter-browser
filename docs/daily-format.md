# Định dạng DAILY mặc định

Áp dụng khi người dùng yêu cầu viết hoặc chỉnh DAILY trong workspace này. Đọc cấu hình đang dùng trước khi viết; lấy danh tính từ `user.dailyCode`. Không ghi mã người dùng thật vào tài liệu này.

## Cấu trúc

Giữ đúng thứ tự năm mục dưới đây. Tiêu đề bài viết dùng mẫu `[DAILY] <user.dailyCode> | DD/MM/YYYY`. Tên mục in đậm, có dòng trống giữa các mục và giữa các dòng công việc.

```text
[DAILY] <user.dailyCode> | DD/MM/YYYY

✅ Yesterday

Work date: DD/MM/YYYY

• <Tên dự án theo PM> - #<Task ID> - <Tên task chính xác theo PM> (<giờ lũy kế>/<estimate>)(<giờ thực tế trong ngày>h)

⏳ Today

• <Tên dự án theo PM> - #<Task ID> - <Tên task chính xác theo PM> (<giờ lũy kế dự kiến>/<estimate>)(<giờ dự kiến hôm nay>h)

📌 Tomorrow

<Kế hoạch cho ngày làm việc tiếp theo hoặc N/A>

🚧 Blockers

<None hoặc blocker và thông tin cần hỗ trợ>

📝 Other Activities

<Tên hoạt động> | Actual: <số giờ>h
```

## Quy tắc nội dung và giờ

- Viết tiếng Việt có dấu; giữ nguyên tên dự án theo PM, tên task, Task ID và tên kỹ thuật. Mỗi task ghi thành một dòng riêng; không gộp nhiều ID hoặc nhiều task chung một số giờ.
- `Yesterday` là công việc đã thực hiện. Dùng số cuối trong `(<lũy kế>/<estimate>)(<giờ thực tế trong ngày>)` làm giờ thực tế của ngày đó; không ghi lại giờ lũy kế như giờ trong ngày.
- `Today` và `Tomorrow` là kế hoạch, không phải bằng chứng công việc đã hoàn tất. Với task có estimate, ghi `(<lũy kế dự kiến>/<estimate>)(<giờ dự kiến hôm nay>h)`.
- Không tự suy đoán hoặc tự điền estimate, giờ thực tế, tiến độ hay ngày làm việc. Nếu thiếu số liệu, để giờ/tiến độ là chưa xác nhận hoặc chưa ghi số đó; không điền `0`, `X`, số ước lượng hay cụm như “ước tính hồi cứu” để thay dữ liệu thực tế.
- Không suy ra giờ thực tế từ commit, ngày merge, trạng thái hiện tại hoặc kế hoạch trong DAILY trước đó. Chỉ dùng giờ/ngày do người dùng xác nhận hoặc nguồn báo cáo có căn cứ rõ ràng.
- Với code review qua PR, dùng ngày của bình luận do chính người viết DAILY gửi trong thread review. Mỗi bình luận của người đó tính một lượt review, gồm phản hồi xác nhận Done. Mỗi lượt tính 15 phút (0,25h). Cộng các lượt theo từng PR và ngày làm việc; bỏ qua tin nhắn nhờ review, bình luận của người khác và reaction.
- Trong `Yesterday`, mỗi PR ghi một dòng theo mẫu `Tên dự án - ### - Review PR #123 | Done | Actual: 0.5h`. Dùng `Chưa done` nếu review chưa hoàn tất tại cuối ngày làm việc. Dùng Task ID thật thay `###` nếu có. Giữ dòng review ngắn, gồm tên PR, trạng thái và tổng giờ theo số lượt.
- Trong `Today` và `Tomorrow`, kế hoạch review chỉ cần ghi tên PR. Ghi giờ kế hoạch khi đã có số giờ dự kiến.
- Không tự tính KPI point trong DAILY. Point chính thức được quản lý/hệ thống đối chiếu theo quy trình riêng.

## Task không có ID hoặc estimate

- Task không có Task ID trên PM dùng `###`, không tự tạo hoặc suy đoán ID.
- Task chưa có estimate nhưng có giờ thực tế đã xác nhận ghi theo mẫu `Tên dự án - ### - Tên task | Actual: 4h`. Với task đã có ID nhưng chưa có estimate, vẫn giữ ID và ghi `| Actual: 4h`.
- PR không phải Task ID. Ghi rõ `PR #<số>` trong tên task, và dùng `###` nếu công việc review không có Task ID riêng.
- `Other Activities` dành cho hoạt động ngoài task, như họp hoặc hoạt động nội bộ; ghi `| Actual: Xh`. Không chuyển task của dự án sang mục này chỉ vì task chưa có ID.

## Ngày làm việc, báo bù và nghỉ

- Trước khi soạn, đọc DAILY gần nhất đã đăng của đúng người cùng các phản hồi liên quan qua Slack connector. Bản nháp cục bộ không thay thế nội dung đã đăng.
- Phân biệt ngày đăng với ngày làm việc. Nếu báo bù hoặc `Yesterday` không phải ngày làm việc gần nhất theo lịch thông thường, ghi `Work date: DD/MM/YYYY` ngay dưới `Yesterday`.
- Nếu gửi nhiều DAILY cùng ngày để báo bù cho nhiều ngày làm việc, mỗi bài ghi rõ `Work date` riêng. Không gửi trùng một ngày làm việc; khi sửa thì chỉnh bài gốc.
- Ngày nghỉ không phải task hay giờ làm. Không tạo DAILY cho ngày nghỉ nếu người dùng yêu cầu bỏ ngày đó; nếu cần ghi một ngày nghỉ trong một DAILY khác, thể hiện nghỉ theo hướng dẫn và không cộng thành giờ thực tế.
- `Tomorrow` chưa có kế hoạch thì ghi `N/A`. `Blockers` ghi `None` khi đã xác nhận không có; nếu chưa rõ thì hỏi hoặc để chưa cập nhật. Không mang blocker cũ sang ngày mới nếu chưa xác nhận còn tồn tại.

## Gửi và chỉnh sửa

- Chỉ gửi DAILY khi người dùng yêu cầu gửi. Yêu cầu sửa một DAILY đã đăng trong phiên này là cho phép chỉnh chính bài đó, không đăng bản trùng.
- Sau khi gửi hoặc chỉnh, đọc lại bài qua Slack connector để xác nhận nội dung và trả permalink.
- Lưu snapshot/bằng chứng riêng tư trong `.local/`; không đưa dữ liệu cá nhân, mã nhân viên thật hoặc nội dung Slack riêng tư vào ví dụ công khai.

Đây là quy ước của workspace, không phải skill trong Template Gallery.
