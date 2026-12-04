# Album QR

Trang web tĩnh tải video trực tiếp lên kênh YouTube của bạn ở chế độ **Không công khai (Unlisted)**, sau đó tạo mã QR mở trang phát video toàn màn hình. Website chạy trên GitHub Pages, không cần máy chủ riêng.

## Cấu hình Google Cloud và YouTube

1. Tạo hoặc chọn một project trong [Google Cloud Console](https://console.cloud.google.com/).
2. Bật **YouTube Data API v3** cho project.
3. Cấu hình Google Auth Platform/OAuth consent screen và thêm scope `https://www.googleapis.com/auth/youtube.upload`.
4. Tạo OAuth Client ID loại **Web application**.
5. Thêm `https://nguyenvanduc28.github.io` vào **Authorized JavaScript origins** của OAuth Client ID. Khi phát triển local, thêm origin local riêng, ví dụ `http://localhost:8765`.
6. Nhập OAuth Client ID (đuôi `apps.googleusercontent.com`) trên website, chọn video và đăng nhập Google để cấp quyền tải lên.

**API key không thể tải video lên.** Việc tải video yêu cầu OAuth Client ID và người dùng phải đăng nhập/cấp quyền. Không nhập Client Secret vào trang web. OAuth Client ID là thông tin công khai; access token chỉ được giữ tạm trong bộ nhớ của tab và không được lưu vào localStorage.

Google có thể yêu cầu xác minh ứng dụng OAuth trước khi người dùng ngoài danh sách thử nghiệm được cấp quyền. Với ứng dụng đang ở trạng thái Testing, hãy thêm tài khoản Google của bạn làm test user trong OAuth consent screen.

## Tải video và tạo QR

Video được tải theo từng phần bằng YouTube resumable upload, hỗ trợ các video lớn hơn giới hạn của gói Cloudinary. YouTube áp dụng giới hạn dịch vụ/tài khoản và quota của project; trang không thể vượt qua các giới hạn đó.

Tài khoản YouTube cần được xác minh để tải video dài hơn 15 phút. Giới hạn tối đa của YouTube Data API là 256 GiB mỗi video; giới hạn thời lượng và quota của YouTube vẫn được áp dụng.

Quota mặc định của project là 100 lần tải video mỗi ngày; kiểm tra trang Quotas trong Google Cloud Console để xem hạn mức hiện tại của project.

Video được đặt ở chế độ **Unlisted**: không xuất hiện công khai trong kết quả tìm kiếm, nhưng bất kỳ ai có link hoặc QR đều có thể xem và chia sẻ lại. Đây không phải chế độ Private. QR mở trang GitHub Pages tối giản với trình phát nhúng YouTube.

Danh sách, QR và cấu hình Client ID chỉ được lưu trong trình duyệt hiện tại. Video thuộc về kênh YouTube đã cấp quyền. Xóa video khỏi danh sách chỉ xóa mục cục bộ, không xóa video trên YouTube. Nếu việc tải bị gián đoạn, giữ nguyên tab và nhấn **Tiếp tục tải lên** để kiểm tra phần YouTube đã nhận.

Các video Cloudinary đã tạo trước đây vẫn được hỗ trợ bằng đường dẫn QR cũ. Thư viện tạo QR và Google Identity Services được tải từ Internet.

## GitHub Pages

Workflow `.github/workflows/pages.yml` tự deploy khi có thay đổi trên nhánh `main`. Nguồn GitHub Pages cần đặt thành **GitHub Actions** trong **Settings → Pages → Build and deployment → Source**.

Website: `https://nguyenvanduc28.github.io/album-qr/`
