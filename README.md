This is my first serious project ,hope this thing gonna make me pass the course
# StayHub – Rental Property Management Website

## 1. Project Introduction

StayHub is a rental property management website designed to help landlords manage rental properties, rooms, tenant information, rental agreements, and income and expenses.

The system follows a model in which one landlord can manage multiple rental properties and multiple rooms on a single platform.

## 2. Project Objectives
- Digitize the rental property management process.
- Minimize errors caused by managing information through paper documents or spreadsheets.
- Support tracking room availability and tenant information.
- Manage rental fees, electricity, water bills, and payment statuses.
- Implement role-based access control for different types of users.

## 3. System Actors
| Actor | Role |
|---|---|
| Landlord | Manages rental properties, rooms, tenants, rental agreements, and invoices. |
| Tenant | Views room information, rental agreements, and payment statuses. |
| Administrator | Manages user accounts and system permissions. |

## 4. Planned Features
### Landlord
- Manage multiple rental properties.
- Manage room listings.
- Manage tenant information.
- Manage rental agreements.
- Manage invoices for rent, electricity, and water.
- Track payment statuses.

### Tenant
- View current rental room information.
- View rental agreement details.
- View invoices.
- Check payment statuses.

### Administrator
- Manage user accounts.
- Assign and manage user permissions.
- Monitor and manage the system.

## 5. Planned Technologies
- **Frontend:** HTML, CSS, JavaScript, ReactJS.
- **Backend:** Node.js, Express.js.
- **Database:** MySQL.
- **Version Control:** Git and GitHub.
- **Deployment:** Vercel.

## 6. Project Structure
```
StayHub/
├── client/            React + Vite + Ant Design
├── server/            Express + MySQL (mysql2)
│   ├── scripts/       initDb.js (tạo DB), seed.js (dữ liệu mẫu)
│   └── src/           config, controllers, routes, middleware, utils
└── database/          schema.sql (users, properties, rooms, tenants, contracts,
                       services, utility_readings, invoices, invoice_items, payments + 2 view)
```

### Chạy dự án
1. Bật MySQL 8.0.16+ và chỉnh `server/.env` (xem `server/.env.example`).
2. `cd server && npm install && npm run db:setup` (tạo DB + tài khoản demo `demo@stayhub.vn` / `123456`).
3. `npm run dev` (API: http://localhost:5000, kiểm tra DB tại `/api/health`).
4. `cd client && npm install && npm run dev` (http://localhost:5173).

## 7. Project Status
The project is currently in the analysis, design, and development planning phase.
Business requirements and system features will be implemented and updated progressively throughout each development phase.

## 8. Author
NguyenTranAnhLuan_DH52301099
Saigon Technology University (STU)


### Site người thuê (`/tenant`)
- Người thuê xem phòng trống ở Quận 8 (không cần đăng nhập), lọc theo phường/giá, xem chi tiết có bản đồ.
- Đăng ký tài khoản **Người thuê**, bấm "Tôi muốn thuê phòng này" → chủ trọ duyệt ở mục **Yêu cầu thuê**, hai bên chat (polling 3 giây).
- Sau khi chủ trọ lập hợp đồng, người thuê xem hợp đồng và hóa đơn của mình.
- Chủ trọ bật "Đăng công khai" ở trang Phòng (cần chọn phường cho khu trọ, có giá và ít nhất 1 ảnh).
- Ảnh tải lên Cloudinary: tạo `client/.env` từ `client/.env.example` (cloud name + unsigned upload preset).
- Database đã có sẵn: chạy `database/migrations/001_tenant_portal.sql` một lần. Cài mới: chỉ cần `schema.sql`.
