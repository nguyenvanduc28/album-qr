# Album QR

Trang web tĩnh để thêm link video YouTube không công khai vào album và tạo mã QR mở trình phát toàn màn hình. Video được người dùng tự tải lên kênh YouTube; website không tải hay lưu trữ video.

## Sử dụng

1. Tải video lên YouTube Studio và đặt chế độ hiển thị là **Không công khai (Unlisted)**.
2. Mở video, chọn **Chia sẻ → Sao chép đường liên kết**.
3. Mở [Album QR](https://nguyenvanduc28.github.io/album-qr/), dán link YouTube. Có thể nhập tên hiển thị trong album.
4. Chọn **Thêm video & tạo QR**. Tải riêng mã QR hoặc tải **ảnh khung** PNG gồm ảnh thu nhỏ video với biểu tượng play trang trí ở trên và mã QR ở dưới.

Hỗ trợ link `youtube.com/watch?v=...`, `youtu.be/...`, YouTube Shorts, livestream và link nhúng YouTube. Không cần Google Cloud project, API key, OAuth hay quyền tải video.

**Lưu ý quyền riêng tư:** Unlisted không xuất hiện trong tìm kiếm công khai nhưng bất kỳ ai có link hoặc QR đều có thể xem và chia sẻ lại. Không dùng link Unlisted cho video cần giữ riêng tư; hãy chọn **Private** nếu chỉ muốn những tài khoản được chỉ định xem.

Ảnh khung chỉ là ảnh PNG để tải xuống/in; biểu tượng play là hình trang trí, không phải nút phát. Khi quét QR, video YouTube tự chạy ở chế độ im lặng; chạm **Bật tiếng** để nghe âm thanh. Trình duyệt thường không cho phép video tự phát có tiếng. YouTube vẫn có thể hiển thị nhận diện hoặc thành phần giao diện riêng mà website không thể loại bỏ hoàn toàn.

Danh sách QR được lưu trong trình duyệt đang dùng; nó không đồng bộ giữa các thiết bị. Xóa một mục trong danh sách không xóa video trên YouTube. Các QR Cloudinary đã tạo trước đây vẫn phát được.

Thư viện QR được tải từ jsDelivr, vì vậy cần Internet để tạo mã QR. Trình phát video nhúng được phục vụ bởi YouTube.

## GitHub Pages

Workflow `.github/workflows/pages.yml` tự deploy khi có thay đổi trên nhánh `main`. Website: `https://nguyenvanduc28.github.io/album-qr/`.
