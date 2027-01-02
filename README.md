# EduPrep VN — Nền tảng TMĐT Khóa học IELTS & Tài liệu Ôn thi (Đề tài 4)

Hệ thống Thương mại điện tử bán **Khóa học IELTS trực tuyến**, **Gói Thành Viên Pro (Subscription)** và **Kho 45 Tài liệu / Ebook PDF ôn thi** — xây dựng bằng **HTML5/CSS3/Vanilla JS**, **Node.js thuần (Kiến trúc Backend 4 tầng)**, **MySQL 8.0 (15 bảng InnoDB chuẩn ERD)** và **Apache ECharts 5 (Dashboard BI tương tác)**.

---

## 1. Tổng quan Mô hình TMĐT & Dữ liệu

| Thành phần | Mô tả thực tế trong hệ thống |
|---|---|
| **Mô hình TMĐT** | **B2C Digital Commerce** kết hợp **Subscription (Gói Pro Tháng/Năm)**, **Freemium (Học thử miễn phí)** và **Affiliate Marketing (hoa hồng 20%)** |
| **Danh mục sản phẩm số (52 SKUs)** | **5 Khóa học IELTS cốt lõi** (`Mất gốc`, `4.0`, `4.0–6.5`, `6.5–7.5`, `7.5+`) • **2 Gói Thành Viên Pro** (`790.000đ/tháng`, `5.990.000đ/năm`) • **45 Tài liệu, Ebook & Bộ đề PDF IELTS** (`49.000đ–299.000đ`) |
| **CSDL chính** | **MySQL 8.0 (`eduprep_db`)** với **15 bảng InnoDB** ([database/schema.sql](database/schema.sql)) + `data/db.json` làm seed/fallback |
| **Quy mô dữ liệu** | **306 users** (phân quyền `admin`/`student`), **459+ đơn hàng** theo chuỗi thời gian **6 tháng (`07/2026–12/2026`)**, **2.163+ event logs**, **229+ security logs**, **61 chứng chỉ QR**, **6 đối tác Affiliate**, **200+ email funnel logs** |

---

## 2. Tính năng & Cơ chế Bảo mật đã hoàn thiện

### A. Nghiệp vụ TMĐT, Thanh toán & Phân quyền
- **Đăng nhập bắt buộc theo phiên (`sessionStorage` + JWT HS256 24h)**, mật khẩu mã hóa bằng `crypto.scryptSync` + Salt 16 bytes + `timingSafeEqual`.
- **Tìm kiếm & lọc đa tiêu chí:** Khóa học (5 tiêu chí), Kho 45 tài liệu PDF (4 tiêu chí + phân trang 9 ấn phẩm/trang), Quản trị Admin (bộ lọc 5 tiêu chí cho đơn hàng & 2 tiêu chí cho khóa học).
- **Giỏ hàng, Voucher & Thanh toán VietQR Động (Napas 247):**
  - Áp mã giảm giá thật trên server: `HOCBONG20` (-20%), `IELTS10` (-10%), `CHAOHE500K` (-500.000đ cho đơn từ 2.500.000đ).
  - Tự tính giá phía server, ký `integrityHash` HMAC-SHA256 và chặn sửa giá (`400 PAYMENT_INTEGRITY_VIOLATION`).
  - **Chặn mua trùng (`409 ALREADY_OWNED`)** đồng bộ trên Frontend & Backend đối với khóa học, tài liệu PDF hoặc Gói Pro đã sở hữu.
- **Quản trị Admin CRUD:** Thêm/sửa/xóa khóa học, duyệt/hủy đơn hàng VietQR (hủy đơn bất thường tự ghi `security_logs`).

### B. Dịch vụ Bảo vệ Nội dung số & Chứng chỉ QR
- **Học thử miễn phí (Freemium):** Mở khóa miễn phí **2 bài đầu (`l1`, `l2`)** của 2 khóa nền tảng **`c1` (IELTS Mất gốc)** và **`c2` (IELTS 4.0)** cho cả Video & PDF; các bài còn lại và khóa `c3–c5` yêu cầu mua lẻ hoặc Gói Pro (`403`).
- **Phòng học trực tuyến bảo mật:**
  - Phát **Video bài giảng MP4 thật** (`media/sample-lesson.mp4`, hỗ trợ `206 Partial Content`) thông qua **Signed URL ký HMAC-SHA256 (hạn 60 giây)** — chặn `403` khi hết hạn hoặc giả mạo chữ ký.
  - **Khóa 1 thiết bị đồng thời (`409 DEVICE_CONFLICT`)** với heartbeat & tùy chọn chiếm phiên hợp lệ.
  - **23 Slide PDF bài học + 45 Tài liệu PDF** bảo vệ bằng JWT & kiểm tra quyền sở hữu (`403 PDF_ACCESS_DENIED`), kèm bộ từ vựng IPA phát âm và bài tập Quiz chấm điểm tức thì.
- **Chứng chỉ điện tử QR:** Tự cấp mã `CERT-2026-xxxx` khi hoàn thành 100% bài học của khóa và tra cứu công khai tại `/xac-thuc-chung-chi`.

### C. Tiếp thị số (SEO, Phễu Email 3 bước & Affiliate)
- **Technical & On-page SEO:** Clean URLs, thẻ Meta/Open Graph, `robots.txt`, `sitemap.xml`, Schema JSON-LD (`Product`, `AggregateRating`, `Review`, `BreadcrumbList`, `Course`, `Quiz`, `FAQPage`).
- **3 Bộ đề Test Trình độ IELTS Đầu vào (8 câu phân cấp):** Chấm điểm tức thì, tự ước lượng Band (Mất gốc → 7.5+) và gợi ý khóa học + Gói Pro sát năng lực.
- **Phễu Email Nuôi dưỡng 3 bước tuần tự (`1 → 2 → 3`)** (có tùy chọn checkbox mô phỏng nhanh cả 3 bước) kèm **Hộp thư mô phỏng (Email Preview)** và nút áp tự động mã **`HOCBONG20`** vào giỏ hàng VietQR.
- **Hệ thống Affiliate 20% chống Click ảo:** Tạo link `?ref=CTV01`, chặn Bot User-Agent & rate-limit theo `IP:refCode`, tự cộng chuyển đổi & hoa hồng khi đơn chuyển `paid`.
- **Event Tracking tự xây dựng (`POST /api/events`):** Theo dõi trọn phễu `page_view` → `product_view` → `trial_start` → `add_to_cart` → `begin_checkout` → `purchase` gắn `utm_source`, `utm_campaign`, `ref_code`, `device_type`.

### D. Dashboard BI Tương tác (Chỉ dành cho Admin)
- Khóa chặt quyền truy cập **chỉ dành cho `role: 'admin'`** (học viên truy cập bị chặn `403 FORBIDDEN_ADMIN_ACCESS` và ghi `security_logs`).
- **5 biểu đồ tương tác Apache ECharts 5** kết nối trực tiếp MySQL:
  1. Doanh thu & Đơn hàng theo chuỗi thời gian 6 tháng (Time-series)
  2. Phễu học tập & chuyển đổi 4 tầng (`Đăng ký → Học thử → Mua gói → Hoàn thành khóa`)
  3. Tương quan Tiến độ học tập & Tỷ lệ gia hạn (tính hệ số tương quan Pearson `r`)
  4. Phân tích LTV & Doanh thu theo 5 nguồn Traffic (`seo`, `affiliate`, `email_funnel`, `direct`, `social_ads`)
  5. Giám sát An toàn vận hành — Security Ops (5 nhóm sự cố bảo mật)
- Hỗ trợ **Bộ lọc động 6 tiêu chí**, **Cross-filtering** trực tiếp trên biểu đồ và **6 chế độ Drill-down** xuống từng giao dịch/log.

---

## 3. Kiến trúc Backend 4 tầng & Cấu trúc Thư mục

```text
project/
├── server.js                      # Entry point HTTP server (cổng 3000)
├── database/
│   └── schema.sql                 # Schema MySQL 8.0 (15 bảng InnoDB chuẩn ERD)
├── src/
│   ├── routes/                    # Tầng 1: Định tuyến API (auth, course, order, video, certificate, marketing, analytics, admin, event)
│   ├── controllers/               # Tầng 2: Tiếp nhận request, kiểm tra JWT/RBAC, trả JSON/Stream
│   ├── services/                  # Tầng 3: Xử lý nghiệp vụ, bảo mật, Voucher, VietQR, BI, Email Funnel
│   ├── repositories/              # Tầng 4: Truy cập MySQL (mysql.adapter.js) & JSON fallback (db.repository.js)
│   └── utils/                     # http.js, security.js, env.js, placement-exams.js, study-materials.js
├── public/                        # Giao diện Frontend (login, index, course, mock-exam, verify, affiliate, dashboard, SEO files)
├── materials/                     # 23 file Slide PDF bài học thật (c1-l1.pdf .. c5-l5.pdf)
├── media/                         # Video bài giảng MP4 thật (sample-lesson.mp4)
├── data/db.json                   # Dữ liệu seed 6 tháng & dự phòng
└── scripts/
    ├── seed.js                    # Sinh dữ liệu mô phỏng 6 tháng
    ├── import-mysql.js            # Đồng bộ data/db.json vào MySQL eduprep_db
    ├── generate-pdfs.js           # Sinh 23 file PDF bài học
    └── test-e2e.js                # Bộ kiểm thử End-to-End tự động (9 ca test + đo độ trễ API)
```

---

## 4. Hướng dẫn Cài đặt & Chạy Dự án

### Yêu cầu môi trường
- **Node.js** `>= 18` (khuyến nghị `20+` / `24`)
- **MySQL 8.0** (hoặc chạy chế độ dự phòng không cần MySQL bằng `DB_CLIENT=json`)

### Các bước chạy với MySQL 8.0 (Khuyến nghị)
1. **Clone repo và cài thư viện (`mysql2`):**
   ```bash
   git clone https://github.com/kiendang151/KhoaHocTrucTuyen.git
   cd KhoaHocTrucTuyen
   npm install
   ```
2. **Tạo file `.env` từ file mẫu `.env.example`:**
   ```bash
   copy .env.example .env
   ```
   Mở `.env` và điền mật khẩu MySQL trên máy bạn (`DB_PASSWORD=...`).
3. **Đồng bộ dữ liệu mẫu 6 tháng lên MySQL (`eduprep_db` — 15 bảng):**
   ```bash
   npm run db:sync-mysql
   ```
4. **Khởi động server:**
   ```bash
   npm start
   ```
   Server chạy tại `http://localhost:3000` (tự chuyển về trang Đăng nhập `/login.html`).

### Chạy nhanh không cần cài MySQL (Chế độ JSON dự phòng)
```powershell
$env:DB_CLIENT="json"
node server.js
```

---

## 5. Đường dẫn Giao diện, Tài khoản Demo & Mã Voucher

### Các đường dẫn thân thiện (Clean URLs)
- `/` hoặc `/dang-nhap` — Trang Đăng nhập / Đăng ký
- `/khoa-hoc` — Trang chủ: Gói Pro, 5 Khóa học IELTS & Kho 45 Tài liệu PDF
- `/phong-hoc` — Phòng học trực tuyến (Video MP4 Signed URL, PDF, Từ vựng IPA, Quiz)
- `/thi-thu` hoặc `/thi-thu/de-thi-thu-ielts-dau-vao-2026` — Test trình độ IELTS SEO & Phễu Email 3 bước *(mở công khai cho SEO & Lighthouse)*
- `/xac-thuc-chung-chi` — Cổng xác thực Chứng chỉ QR *(mở công khai, mã mẫu: `CERT-2026-8801`)*
- `/cong-tac-vien` — Cổng Cộng tác viên Affiliate 20% (`CTV01`..`CTV06`)
- `/bang-dieu-khien` — Dashboard BI 5 biểu đồ *(chỉ tài khoản `admin`)*

### Tài khoản Demo (Mật khẩu chung: `123456`)
| Email | Vai trò | Gói / Quyền hiện tại |
|---|---|---|
| `admin@eduprep.vn` | **Admin** | Toàn quyền Quản trị CRUD + Dashboard BI + tất cả khóa/tài liệu |
| `an@eduprep.vn` | Học viên | **Gói Pro Năm** (mở khóa toàn bộ 5 khóa IELTS & 45 tài liệu PDF) |
| `binh@eduprep.vn` | Học viên | **Gói Mua lẻ** (đã mua khóa `c1`; học thử miễn phí 2 bài đầu `c2`) |
| `chau@eduprep.vn` | Học viên | **Gói Mua lẻ** (chưa mua khóa; dùng để test học thử, mua khóa & áp Voucher) |

### Mã giảm giá (Voucher) hợp lệ tại Giỏ hàng VietQR
- `HOCBONG20` — Giảm **20%** (tự động áp từ Email Bước 3)
- `IELTS10` — Giảm **10%** cho học viên mới
- `CHAOHE500K` — Giảm thẳng **500.000đ** cho đơn từ **2.500.000đ**

---

## 6. Kiểm thử End-to-End & Đo Thực nghiệm

Khi server đang chạy tại `http://localhost:3000`, mở terminal khác và chạy:
```bash
node scripts/test-e2e.js
```
Bộ test tự động kiểm tra **9 nhóm ca kiểm thử cốt lõi** (Health & SEO, JWT & RBAC, 52 SKUs & bảo vệ PDF tài liệu, Học thử 2 bài đầu & chặn `403`, Video MP4 `206`/chữ ký `403`/hết hạn `403`/đa thiết bị `409`, Chống sửa giá `400`/Voucher/Chặn mua trùng `409`/Chống Bot Affiliate, Phễu Email tuần tự `1 → 2 → 3`, và Dashboard BI chỉ Admin `403`/`200` kèm 6 chế độ Drill-down) cùng báo cáo **độ trễ trung bình (ms)**.
