# StayHub – Website quản lý nhà trọ

StayHub là website giúp **chủ trọ** quản lý khu trọ, phòng, người thuê, hợp đồng, điện nước và hóa đơn trên cùng một hệ thống. Ngoài ra còn có **cổng người thuê**: người thuê xem phòng trống, gửi yêu cầu thuê, trao đổi với chủ trọ và theo dõi hợp đồng, hóa đơn của mình.

Một chủ trọ có thể quản lý nhiều khu trọ và nhiều phòng.

## 1. Mục tiêu

- Số hóa việc quản lý nhà trọ, thay cho sổ sách và bảng tính.
- Theo dõi tình trạng phòng và thông tin người thuê.
- Quản lý tiền phòng, điện, nước và tình trạng thanh toán.
- Phân quyền theo vai trò (chủ trọ / người thuê).

## 2. Vai trò trong hệ thống

| Vai trò | Quyền hạn |
|---|---|
| Chủ trọ (`landlord`) | Quản lý khu trọ, phòng, người thuê, hợp đồng, điện nước, hóa đơn; duyệt yêu cầu thuê và chat với người thuê. |
| Người thuê (`tenant`) | Xem phòng trống, gửi yêu cầu thuê, chat với chủ trọ, xem hợp đồng và hóa đơn của mình. |
| Khách (chưa đăng nhập) | Xem danh sách phòng đang đăng công khai và chi tiết phòng. |

Khi đăng ký, người dùng chọn một trong hai vai trò: Chủ trọ hoặc Người thuê.

## 3. Chức năng

### Chủ trọ
- **Tổng quan:** số liệu tổng hợp trên dashboard.
- **Khu trọ:** thêm, sửa khu trọ (địa chỉ, phường).
- **Phòng:** quản lý phòng, giá thuê, tiền cọc mặc định, trạng thái; bật "Đăng công khai" kèm ảnh để hiện cho người thuê.
- **Người thuê:** quản lý thông tin người thuê.
- **Hợp đồng:** tạo, sửa, kích hoạt, kết thúc, hủy; tự nhận biết hợp đồng sắp hết hạn (trong 30 ngày) và đã hết hạn.
- **Điện nước:** cấu hình dịch vụ, ghi chỉ số công tơ theo kỳ (có gợi ý chỉ số kỳ trước).
- **Hóa đơn:** tạo hóa đơn tiền phòng và dịch vụ, thêm/xóa khoản mục, ghi nhận thanh toán từng phần, hủy hóa đơn; trạng thái tự cập nhật theo tổng đã thu.
- **Yêu cầu thuê:** duyệt yêu cầu từ người thuê và chat trực tiếp.
- **Thông báo:** chuông thông báo; **Cài đặt:** sửa thông tin cá nhân, đổi mật khẩu.

### Người thuê (`/tenant`)
- Xem phòng trống ở Quận 8 (không cần đăng nhập), lọc theo phường và giá, xem chi tiết kèm bản đồ.
- Bấm "Tôi muốn thuê phòng này" để gửi yêu cầu; chat với chủ trọ (tải tin nhắn mới mỗi 3 giây).
- Sau khi chủ trọ lập hợp đồng: xem hợp đồng, hóa đơn và tình trạng thanh toán của mình.

> Phòng công khai hiện giới hạn ở **Quận 8** (Phường Chánh Hưng, Phú Định, Bình Đông), cấu hình trong `server/src/config/area.js`. Khu trọ cần chọn phường, phòng cần có giá và ít nhất 1 ảnh mới đăng công khai được.

## 4. Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Frontend | React 19, Vite, Ant Design 5, React Router 7, Axios, Sass |
| Backend | Node.js, Express 5, JWT, bcrypt |
| Cơ sở dữ liệu | MySQL 8.0.16+ (`mysql2`) |
| Lưu ảnh | Cloudinary (unsigned upload) |
| CI | GitHub Actions (build client, nạp schema + seed MySQL, gọi `/api/health`) |
| Triển khai | Client: Vercel (`client/vercel.json`). Server cần host Node.js và MySQL riêng. |

## 5. Cấu trúc thư mục

```
StayHub/
├── client/            React + Vite + Ant Design
│   └── src/           pages, components, layouts, routes, services, hooks, contexts
├── server/            Express + MySQL
│   ├── scripts/       initDb.js (tạo DB), seed.js (dữ liệu mẫu)
│   └── src/           config, controllers, routes, middleware, utils
└── database/
    ├── schema.sql     13 bảng + 2 view
    ├── seed.sql       dữ liệu mẫu dùng cho CI
    └── migrations/    update.sql (nâng cấp DB cũ)
```

Các bảng chính: `users`, `properties`, `rooms`, `room_images`, `tenants`, `contracts`, `services`, `utility_readings`, `invoices`, `invoice_items`, `payments`, `rental_requests`, `messages`; view `v_invoice_summary`, `v_room_overview`.

## 6. Cài đặt và chạy

Yêu cầu: Node.js 20+, MySQL 8.0.16+.

### Server

1. Tạo file `server/.env`:

   ```env
   PORT=5000
   CLIENT_URL=http://localhost:5173
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=stayhub
   JWT_SECRET=doi-thanh-chuoi-bi-mat-cua-ban
   JWT_EXPIRES_IN=1d
   # Chỉ bật khi gặp lỗi PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED trên máy local
   # DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true
   ```

2. Cài thư viện, tạo database và dữ liệu mẫu:

   ```bash
   cd server
   npm install
   npm run db:setup
   npm run dev
   ```

   API chạy tại http://localhost:5000, kiểm tra kết nối DB tại `/api/health`.

### Client

1. (Tùy chọn) Tạo file `client/.env`:

   ```env
   VITE_API_URL=http://localhost:5000/api
   VITE_CLOUDINARY_CLOUD_NAME=ten_cloud_cua_ban
   VITE_CLOUDINARY_UPLOAD_PRESET=ten_unsigned_preset
   ```

   Không đặt `VITE_API_URL` thì client mặc định gọi `http://localhost:5000/api`. Hai biến Cloudinary cần có để tải ảnh phòng lên.

2. Chạy:

   ```bash
   cd client
   npm install
   npm run dev
   ```

   Mở http://localhost:5173.

### Tài khoản demo (sau `npm run db:setup`)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Chủ trọ | `demo@stayhub.vn` | `123456` |
| Người thuê | `tenant@stayhub.vn` | `123456` |

### Nâng cấp database đã có

Nếu đã có database `stayhub` từ phiên bản cũ (chưa có cổng người thuê), chạy **một lần** `database/migrations/update.sql`. Cài mới hoàn toàn chỉ cần `schema.sql` (đã được `npm run db:setup` nạp sẵn).

## 7. Tình trạng dự án và hướng phát triển

Đã hoàn thành: quản lý khu trọ, phòng, người thuê, hợp đồng, điện nước, hóa đơn và thanh toán; cổng người thuê (đăng phòng công khai, yêu cầu thuê, chat, xem hợp đồng/hóa đơn); thông báo; giao diện responsive.

Chưa có, dự kiến phát triển thêm:
- Vai trò quản trị viên (quản lý tài khoản, phân quyền toàn hệ thống).
- Quản lý chi phí và báo cáo thu chi theo tháng.
- Xuất/in hóa đơn (PDF), xuất Excel.
- Quên mật khẩu qua email.
- Chat thời gian thực bằng WebSocket (hiện dùng tải lại mỗi 3 giây).
- Kiểm thử tự động cho phần tính hóa đơn.

## 8. Tác giả

NguyenTranAnhLuan_DH52301099
Trường Đại học Công nghệ Sài Gòn (STU)
