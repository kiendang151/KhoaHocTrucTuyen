# EduPrep VN — Project Môn Thương Mại Điện Tử (Đề tài 4)

Nền tảng TMĐT Khóa học trực tuyến & Tài liệu luyện thi theo gói thành viên — sử dụng **HTML/CSS/JS thuần** + **Node.js thuần (Kiến trúc Backend 4 tầng)**.

## Cách chạy dự án (Không cần `npm install`)
```bash
node server.js
```
Server chạy tại: `http://localhost:3000` (kiểm tra nhanh: `GET http://localhost:3000/api/health`).

---

## Kiến trúc Backend 4 tầng (`src/`)
1. **Tầng 1 — Routes (`src/routes/`):** Tiếp nhận request và định tuyến (`index.js` tổng hợp các module).
2. **Tầng 2 — Controllers (`src/controllers/`):** Đọc request, gọi Service và trả JSON/Stream.
3. **Tầng 3 — Services (`src/services/`):** Xử lý nghiệp vụ & bảo mật.
4. **Tầng 4 — Repositories (`src/repositories/`):** Đọc/ghi trực tiếp với `data/db.json`.

## API nền Giai đoạn 1 (Đã sẵn sàng trên `main`)
- `GET /api/health` — Kiểm tra server
- `POST /api/auth/register` & `POST /api/auth/login` — Đăng ký / Đăng nhập
- `GET /api/users/me?userId=...` — Lấy thông tin tài khoản, tiến độ & chứng chỉ
- `GET /api/courses` & `GET /api/courses/:id` — Danh sách khóa học lẻ, gói thành viên & chi tiết
- `POST /api/orders` & `GET /api/orders` — Mua khóa lẻ / gói Tháng / gói Năm & lịch sử đơn hàng

## Tài khoản mẫu trong `data/db.json` (Mật khẩu: `123456`)
- `admin@eduprep.vn` (Admin)
- `an@eduprep.vn` (Học viên — Gói Pro Năm)
- `binh@eduprep.vn` (Học viên — Mua lẻ IELTS)
- `chau@eduprep.vn` (Học viên — Chưa mua khóa)

## Cách thành viên 2 & 3 mở rộng module của mình
- Kéo `main` về và tạo nhánh riêng (`git checkout -b feat/...`).
- **Thành viên 2:** Code vào `src/*/marketing.*`, `public/css/style.css`, `public/index.html`, `mock-exam.*`, `affiliate.*`, `robots.txt`, `sitemap.xml` và đăng ký `handleMarketingRoutes` trong `src/routes/index.js`.
- **Thành viên 3:** Code vào `scripts/seed.js`, `src/*/analytics.*`, `public/dashboard.html`, `public/js/dashboard.js` và đăng ký `handleAnalyticsRoutes` trong `src/routes/index.js`.
