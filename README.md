# Album QR

Trang web tĩnh để tải video lên Cloudinary và tạo mã QR dẫn đến trang phát video. Ứng dụng chạy trên GitHub Pages; không cần máy chủ riêng.

## Cấu hình Cloudinary

1. Tạo tài khoản Cloudinary và lấy **Cloud name** trong Cloudinary Console.
2. Vào **Settings → Upload → Upload presets**, tạo preset và đặt **Signing Mode** thành **Unsigned**.
3. Nên giới hạn loại tệp video và dung lượng tối đa trong preset.
4. Mở trang web, nhập Cloud name cùng tên preset. Hai giá trị được lưu trong `localStorage` của trình duyệt đang dùng.

Không nhập API Secret vào ứng dụng. Mã frontend và mọi thông tin cấu hình trên trang GitHub Pages đều công khai; unsigned preset là phương thức tải trực tiếp không cần API Secret.

## Sử dụng

Chọn video rồi nhấn **Tải video & tạo QR**. Sau khi tải thành công, trang tạo QR riêng và lưu danh sách video trên thiết bị. Có thể mở video, sao chép đường dẫn, tải ảnh QR PNG hoặc xóa một video khỏi danh sách cục bộ.

Mã QR mở chính trang GitHub Pages với đường dẫn Cloudinary trong tham số URL. Video được phục vụ từ Cloudinary; danh sách lịch sử chỉ nằm trên trình duyệt đã tải video lên. Xóa mục trong danh sách không xóa video khỏi Cloudinary.

Thư viện tạo QR được tải từ jsDelivr, vì vậy cần Internet để tạo mã QR. Google Fonts cũng được dùng để hiển thị kiểu chữ của trang.

## GitHub Pages

Workflow trong `.github/workflows/pages.yml` tự build và deploy trang khi có thay đổi trên nhánh `main`. Trong repository settings, đặt **Settings → Pages → Build and deployment → Source** thành **GitHub Actions**.

Sau khi deploy, trang có địa chỉ:

`https://nguyenvanduc28.github.io/album-qr/`