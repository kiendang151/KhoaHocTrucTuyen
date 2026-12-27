/**
 * scripts/seed.js — Thành viên 3 (Dữ liệu 6 tháng & Dashboard BI)
 *
 * Sinh bộ dữ liệu chuẩn 6 tháng (07/2026 – 12/2026) vào data/db.json:
 *  - 72 sản phẩm (42 khóa học trực tuyến + 30 tài liệu luyện thi) thuộc 5 danh mục
 *  - 244 tài khoản (giữ nguyên 4 tài khoản mẫu gốc + 240 học viên đa nguồn UTM)
 *  - 440 đơn hàng trải đều 6 tháng có xu hướng tăng trưởng doanh thu rõ ràng
 *  - 1.700+ eventLogs (đủ bước phễu, utmSource, utmCampaign, deviceType)
 *  - 195+ securityLogs (5 nhóm an toàn vận hành: thanh toán, đăng nhập, 409, 403, hủy đơn)
 *  - Dữ liệu progress & certificates nhất quán để tính tương quan tiến độ ↔ gia hạn
 *
 * Chạy: node scripts/seed.js
 */

const crypto = require('crypto');
const { writeDB } = require('../src/repositories/db.repository');
const { hashPassword } = require('../src/utils/security');

const PAYMENT_HMAC_SECRET = process.env.PAYMENT_HMAC_SECRET || 'eduprep-payment-integrity-2026';

// ==================== DETERMINISTIC PRNG (MULBERRY32) ====================

function createRng(seed = 20260701) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20260701);

function randInt(min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function pickWeighted(items) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function pad(num, len = 2) {
  return String(num).padStart(len, '0');
}

function randomDateInMonth(year, month, maxDayLimit = null) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const maxDay = maxDayLimit ? Math.min(daysInMonth, maxDayLimit) : daysInMonth;
  const day = randInt(1, maxDay);
  const hour = randInt(7, 23);
  const minute = randInt(0, 59);
  const second = randInt(0, 59);
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
}

function computeOrderIntegrityHash({ id, userId, type, itemId, amount }) {
  const payload = `${id}:${userId}:${type}:${itemId}:${amount}`;
  return crypto.createHmac('sha256', PAYMENT_HMAC_SECRET).update(payload).digest('hex');
}

function buildVietQR({ orderId, amount }) {
  const transferContent = `EDUPREP ${orderId}`;
  return {
    bankId: 'MB',
    accountNo: '0388123456',
    accountName: 'EDUPREP VN',
    amount,
    transferContent,
    vietqrUrl:
      `https://img.vietqr.io/image/MB-0388123456-compact2.png` +
      `?amount=${encodeURIComponent(amount)}` +
      `&addInfo=${encodeURIComponent(transferContent)}` +
      `&accountName=${encodeURIComponent('EDUPREP VN')}`
  };
}

// ==================== 1. DANH MỤC 72 SẢN PHẨM (KHÓA HỌC + TÀI LIỆU) ====================

function buildMemberships() {
  return [
    {
      id: 'monthly',
      name: 'Gói Thành Viên Pro (Tháng)',
      price: 299000,
      durationDays: 30,
      features: [
        'Mở khóa toàn bộ khóa học trực tuyến',
        'Tải tài liệu luyện thi PDF không giới hạn',
        'Cấp chứng chỉ điện tử có mã QR xác thực'
      ]
    },
    {
      id: 'yearly',
      name: 'Gói Thành Viên Pro (Năm)',
      price: 1990000,
      durationDays: 365,
      features: [
        'Tiết kiệm 45% so với gói tháng',
        'Mở khóa toàn bộ khóa học & kho đề thi VIP',
        'Ưu tiên chấm chữa bài thi thử & hỗ trợ 1-1'
      ]
    }
  ];
}

function makeLessons(courseTitle, count, productType) {
  const courseTopics = [
    'Tổng quan cấu trúc đề & chiến lược đạt điểm tối đa',
    'Kỹ thuật phân tích câu hỏi bẫy thường gặp',
    'Thực chiến bài tập cốt lõi theo chủ đề trọng tâm',
    'Tối ưu tốc độ làm bài & quản lý thời gian phòng thi',
    'Chữa đề mô phỏng chuẩn mới nhất 2026',
    'Tổng kết lỗi sai kinh điển & bí quyết bứt phá điểm số'
  ];
  const docTopics = [
    'Hướng dẫn khai thác bộ tài liệu & lộ trình tự ôn 30 ngày',
    'Bộ đề chuẩn cấu trúc kèm ma trận phân bổ kiến thức',
    'Đáp án chi tiết & phân tích từng phương án nhiễu',
    'Checklist tổng ôn cấp tốc trước kỳ thi 7 ngày'
  ];
  const sourceList = productType === 'document' ? docTopics : courseTopics;
  const lessons = [];
  for (let i = 0; i < count; i++) {
    const mins = productType === 'document' ? randInt(10, 18) : randInt(15, 34);
    const secs = pad(randInt(0, 59));
    lessons.push({
      id: `l${i + 1}`,
      title: `Bài ${i + 1}: ${sourceList[i % sourceList.length]}`,
      duration: `${mins}:${secs}`
    });
  }
  return lessons;
}

function buildCourses() {
  // Giữ nguyên 3 khóa học gốc của Thành viên 1 (c1, c2, c3)
  const baseCourses = [
    {
      id: 'c1',
      title: 'IELTS Intensive 7.5+ (Luyện thi toàn diện)',
      category: 'Ngoại ngữ',
      productType: 'course',
      price: 1290000,
      instructor: 'ThS. Hoàng Minh',
      description: 'Lộ trình chinh phục IELTS 4 kỹ năng với bộ đề dự đoán sát thực tế.',
      lessons: [
        { id: 'l1', title: 'Bài 1: Chiến lược Reading Skimming & Scanning', duration: '18:20' },
        { id: 'l2', title: 'Bài 2: Cấu trúc Writing Task 2 ăn trọn điểm Coherence', duration: '24:10' },
        { id: 'l3', title: 'Bài 3: Luyện nghe Listening Section 3-4 tốc độ cao', duration: '21:45' },
        { id: 'l4', title: 'Bài 4: Thực chiến Speaking Part 2 & 3 theo chủ đề', duration: '19:30' }
      ]
    },
    {
      id: 'c2',
      title: 'TOEIC 800+ Cấp tốc & Giải đề ETS',
      category: 'Ngoại ngữ',
      productType: 'course',
      price: 890000,
      instructor: 'Cô Lan Anh',
      description: 'Tổng hợp mẹo giải nhanh Part 5-6-7 và luyện nghe phản xạ Part 1-4.',
      lessons: [
        { id: 'l1', title: 'Bài 1: Bẫy thường gặp trong TOEIC Listening Part 2', duration: '15:00' },
        { id: 'l2', title: 'Bài 2: Từ loại và thì động từ trong Part 5', duration: '20:15' },
        { id: 'l3', title: 'Bài 3: Chiến thuật phân bổ thời gian đọc hiểu Part 7', duration: '26:40' }
      ]
    },
    {
      id: 'c3',
      title: 'Toán Tư Duy & Giải Đề THPT Quốc Gia',
      category: 'Luyện thi ĐH',
      productType: 'course',
      price: 990000,
      instructor: 'Thầy Quốc Bảo',
      description: 'Chuyên đề vận dụng cao Hàm số, Tích phân, Số phức và Hình học Oxyz.',
      lessons: [
        { id: 'l1', title: 'Bài 1: Cực trị hàm số chứa dấu giá trị tuyệt đối', duration: '28:00' },
        { id: 'l2', title: 'Bài 2: Kỹ thuật ghép trục giải nhanh bài toán hàm hợp', duration: '32:10' },
        { id: 'l3', title: 'Bài 3: Ứng dụng tích phân tính diện tích & thể tích', duration: '25:50' }
      ]
    }
  ];

  const catalogSpecs = [
    // Ngoại ngữ (13 thêm -> tổng 15)
    ['Ngoại ngữ', 'course', 'IELTS Writing Task 1 & 2 Band 7.0+', 1190000, 'ThS. Hoàng Minh'],
    ['Ngoại ngữ', 'course', 'IELTS Speaking Thực Chiến Theo Bộ Đề Quý', 1050000, 'Cô Thảo Vy'],
    ['Ngoại ngữ', 'course', 'IELTS Foundation 5.0 -> 6.5 Cho Người Mất Gốc', 950000, 'Cô Thảo Vy'],
    ['Ngoại ngữ', 'course', 'TOEIC 4 Kỹ Năng (Listening, Reading, Speaking, Writing)', 1150000, 'Cô Lan Anh'],
    ['Ngoại ngữ', 'course', 'Tiếng Anh Giao Tiếp Công Sở & Phỏng Vấn Quốc Tế', 790000, 'Mr. Daniel Nguyen'],
    ['Ngoại ngữ', 'course', 'Luyện Thi VSTEP B1-B2-C1 Cấp Tốc', 690000, 'ThS. Minh Tâm'],
    ['Ngoại ngữ', 'course', 'Tiếng Trung HSK 4 Toàn Diện 4 Kỹ Năng', 890000, 'Cô Kim Ngân'],
    ['Ngoại ngữ', 'course', 'Tiếng Nhật JLPT N3 Ngữ Pháp & Đọc Hiểu', 920000, 'Thầy Nhật Quang'],
    ['Ngoại ngữ', 'course', 'Tiếng Hàn TOPIK II (Cấp 3-4) Thực Chiến', 880000, 'Cô Hải Yến'],
    ['Ngoại ngữ', 'document', 'Bộ Tài Liệu 40 Đề Dự Đoán IELTS Reading 2026 (PDF)', 249000, 'ThS. Hoàng Minh'],
    ['Ngoại ngữ', 'document', 'Ebook 1.500 Collocations IELTS Band 8.0+ Kèm Audio', 199000, 'Cô Thảo Vy'],
    ['Ngoại ngữ', 'document', 'Tuyển Tập 15 Bộ Đề ETS TOEIC Giải Chi Tiết (PDF)', 229000, 'Cô Lan Anh'],
    ['Ngoại ngữ', 'document', 'Sổ Tay Ngữ Pháp & Paraphrase IELTS Writing (PDF)', 179000, 'ThS. Minh Tâm'],

    // Luyện thi ĐH (14 thêm -> tổng 15)
    ['Luyện thi ĐH', 'course', 'Vật Lý 12 & Luyện Đề THPT QG Mục Tiêu 9+', 940000, 'Thầy Đức Anh'],
    ['Luyện thi ĐH', 'course', 'Hóa Học Hữu Cơ & Vô Cơ Vận Dụng Cao', 920000, 'Cô Mai Phương'],
    ['Luyện thi ĐH', 'course', 'Tiếng Anh THPT Quốc Gia Chinh Phục 9.5+', 850000, 'Cô Thu Trang'],
    ['Luyện thi ĐH', 'course', 'Ngữ Văn Nghị Luận Xã Hội & Phân Tích Tác Phẩm', 760000, 'Cô Thanh Hằng'],
    ['Luyện thi ĐH', 'course', 'Luyện Thi Đánh Giá Năng Lực ĐHQG Hà Nội (HSA)', 1190000, 'Thầy Quốc Bảo'],
    ['Luyện thi ĐH', 'course', 'Luyện Thi Đánh Giá Năng Lực ĐHQG TP.HCM (APT)', 1190000, 'Thầy Hữu Phước'],
    ['Luyện thi ĐH', 'course', 'Luyện Thi Đánh Giá Tư Duy Bách Khoa (TSA)', 1250000, 'TS. Tuấn Kiệt'],
    ['Luyện thi ĐH', 'course', 'Sinh Học Di Truyền & Tiến Hóa Chuyên Sâu', 820000, 'Cô Ngọc Diệp'],
    ['Luyện thi ĐH', 'course', 'Lịch Sử & Địa Lý Tư Duy Sơ Đồ Hệ Thống', 680000, 'Thầy Trọng Nghĩa'],
    ['Luyện thi ĐH', 'document', 'Bộ 50 Đề Minh Họa Toán THPT QG Chuẩn Cấu Trúc Mới', 269000, 'Thầy Quốc Bảo'],
    ['Luyện thi ĐH', 'document', 'Sổ Tay Công Thức Giải Nhanh Vật Lý 12 (PDF)', 159000, 'Thầy Đức Anh'],
    ['Luyện thi ĐH', 'document', 'Kho 30 Đề Đánh Giá Năng Lực HSA Có Đáp Án Chi Tiết', 299000, 'Thầy Hữu Phước'],
    ['Luyện thi ĐH', 'document', 'Tuyển Tập 100 Bài Văn Mẫu Nghị Luận Điểm 9+ (PDF)', 189000, 'Cô Thanh Hằng'],
    ['Luyện thi ĐH', 'document', 'Bộ Đề Trắc Nghiệm Hóa Học 8-9-10 Điểm (PDF)', 219000, 'Cô Mai Phương'],

    // CNTT & Lập trình (14 sản phẩm)
    ['CNTT & Lập trình', 'course', 'Python Từ Cơ Bản Đến Xử Lý Dữ Liệu Thực Tế', 1290000, 'ThS. Quang Huy'],
    ['CNTT & Lập trình', 'course', 'SQL & Thiết Kế Cơ Sở Dữ Liệu Cho Data Analyst', 990000, 'ThS. Quang Huy'],
    ['CNTT & Lập trình', 'course', 'JavaScript ES6 & Node.js Backend 4 Tầng Thực Chiến', 1390000, 'KS. Gia Bảo'],
    ['CNTT & Lập trình', 'course', 'Phân Tích Dữ Liệu Với Power BI & ECharts BI Dashboard', 1190000, 'ThS. Minh Khôi'],
    ['CNTT & Lập trình', 'course', 'HTML5, CSS3 & UI Responsive Chuyên Nghiệp', 890000, 'KS. Bảo Trâm'],
    ['CNTT & Lập trình', 'course', 'Cấu Trúc Dữ Liệu & Giải Thuật Luyện Thi Phỏng Vấn IT', 1490000, 'TS. Thành Đạt'],
    ['CNTT & Lập trình', 'course', 'Java Spring Boot & Xây Dựng RESTful API Chuẩn Doanh Nghiệp', 1590000, 'KS. Gia Bảo'],
    ['CNTT & Lập trình', 'course', 'An Toàn Thông Tin Web & Phòng Chống Lỗ Hổng OWASP', 1350000, 'ThS. Công Vinh'],
    ['CNTT & Lập trình', 'course', 'Nhập Môn Machine Learning & Ứng Dụng AI Với Python', 1690000, 'TS. Thành Đạt'],
    ['CNTT & Lập trình', 'document', 'Ebook 120 Câu Hỏi Phỏng Vấn SQL & Data Analytics (PDF)', 249000, 'ThS. Quang Huy'],
    ['CNTT & Lập trình', 'document', 'Cẩm Nang Kiến Trúc Backend & System Design (PDF)', 299000, 'KS. Gia Bảo'],
    ['CNTT & Lập trình', 'document', 'Bộ Lab Thực Hành Bảo Mật JWT & HMAC-SHA256 (PDF)', 219000, 'ThS. Công Vinh'],
    ['CNTT & Lập trình', 'document', 'Cheat-Sheet Python Pandas, NumPy & Visualization (PDF)', 169000, 'ThS. Minh Khôi'],
    ['CNTT & Lập trình', 'document', 'Bộ 25 Đề Thi Chứng Chỉ AWS Cloud Practitioner (PDF)', 329000, 'TS. Thành Đạt'],

    // Kinh tế & Văn phòng (14 sản phẩm)
    ['Kinh tế & Văn phòng', 'course', 'Excel Ứng Dụng Tài Chính & Dashboard Báo Cáo Tự Động', 790000, 'Cô Khánh Linh'],
    ['Kinh tế & Văn phòng', 'course', 'Luyện Thi Chứng Chỉ Tin Học Văn Phòng MOS (Word/Excel/PPT)', 690000, 'Thầy Trung Kiên'],
    ['Kinh tế & Văn phòng', 'course', 'Digital Marketing & SEO Thực Chiến Cho Doanh Nghiệp TMĐT', 1290000, 'ThS. Việt Hoàng'],
    ['Kinh tế & Văn phòng', 'course', 'Phân Tích Hành Vi Khách Hàng & Tối Ưu Tỷ Lệ Chuyển Đổi CRO', 1150000, 'ThS. Việt Hoàng'],
    ['Kinh tế & Văn phòng', 'course', 'Kế Toán Doanh Nghiệp & Đọc Hiểu Báo Cáo Tài Chính', 1090000, 'Cô Phương Thảo'],
    ['Kinh tế & Văn phòng', 'course', 'Quản Trị Dự Án Agile/Scrum & Luyện Thi PMP Cơ Bản', 1390000, 'ThS. Anh Tuấn'],
    ['Kinh tế & Văn phòng', 'course', 'Google Analytics 4 & Tracking Phễu Tiếp Thị Số', 950000, 'ThS. Việt Hoàng'],
    ['Kinh tế & Văn phòng', 'course', 'Kỹ Năng Thuyết Trình & Thiết Kế Slide Báo Cáo Điều Hành', 650000, 'Cô Khánh Linh'],
    ['Kinh tế & Văn phòng', 'document', 'Bộ 30 Mẫu Dashboard Excel & Tài Chính Doanh Nghiệp', 259000, 'Cô Khánh Linh'],
    ['Kinh tế & Văn phòng', 'document', 'Ngân Hàng 400 Câu Hỏi Luyện Thi MOS Excel Expert (PDF)', 199000, 'Thầy Trung Kiên'],
    ['Kinh tế & Văn phòng', 'document', 'Playbook Xây Dựng Phễu Email & Affiliate Marketing (PDF)', 239000, 'ThS. Việt Hoàng'],
    ['Kinh tế & Văn phòng', 'document', 'Bộ Checklist Technical SEO & Tối Ưu Core Web Vitals (PDF)', 189000, 'ThS. Việt Hoàng'],
    ['Kinh tế & Văn phòng', 'document', 'Tài Liệu Ôn Thi Chứng Chỉ Đại Lý Thuế & Kế Toán (PDF)', 279000, 'Cô Phương Thảo'],
    ['Kinh tế & Văn phòng', 'document', 'Sổ Tay KPI & Chỉ Số LTV/CAC Trong TMĐT (PDF)', 219000, 'ThS. Anh Tuấn'],

    // Tài liệu luyện thi tổng hợp (14 sản phẩm)
    ['Tài liệu luyện thi', 'document', 'Combo Full Bộ Đề Thi Thử IELTS 4 Kỹ Năng 2026 (PDF + Audio)', 399000, 'Ban Học Thuật EduPrep'],
    ['Tài liệu luyện thi', 'document', 'Kho 60 Đề Thi Thử THPT QG Khối A00 (Toán - Lý - Hóa)', 349000, 'Ban Học Thuật EduPrep'],
    ['Tài liệu luyện thi', 'document', 'Kho 60 Đề Thi Thử THPT QG Khối D01 (Toán - Văn - Anh)', 349000, 'Ban Học Thuật EduPrep'],
    ['Tài liệu luyện thi', 'document', 'Bộ Đề Luyện Thi Chứng Chỉ Tiếng Anh B1-B2 Khung 6 Bậc', 249000, 'ThS. Minh Tâm'],
    ['Tài liệu luyện thi', 'document', 'Bộ Đề Sát Hạch Tin Học Cơ Bản & Nâng Cao (IC3 / CNTT)', 189000, 'Thầy Trung Kiên'],
    ['Tài liệu luyện thi', 'document', 'Tuyển Tập Đề Thi Học Sinh Giỏi Tiếng Anh THPT (PDF)', 229000, 'Cô Thu Trang'],
    ['Tài liệu luyện thi', 'document', 'Bộ Flashcard 3.000 Từ Vựng Học Thuật IELTS & SAT (PDF)', 199000, 'Cô Thảo Vy'],
    ['Tài liệu luyện thi', 'document', 'Cẩm Nang Tự Luyện SAT Digital 1450+ (Math & Reading)', 379000, 'Mr. Daniel Nguyen'],
    ['Tài liệu luyện thi', 'document', 'Bộ 20 Đề Thi Thử Đánh Giá Tư Duy TSA Kèm Lời Giải Video', 329000, 'TS. Tuấn Kiệt'],
    ['Tài liệu luyện thi', 'document', 'Tài Liệu Luyện Thi Chứng Chỉ Google Data Analytics (PDF)', 289000, 'ThS. Minh Khôi'],
    ['Tài liệu luyện thi', 'course', 'Workshop Giải Đề Thực Chiến IELTS & Chữa Bài Trực Tiếp', 590000, 'ThS. Hoàng Minh'],
    ['Tài liệu luyện thi', 'course', 'Khóa Tổng Ôn Cấp Tốc 14 Ngày Trước Kỳ Thi THPT QG', 650000, 'Thầy Quốc Bảo'],
    ['Tài liệu luyện thi', 'document', 'Bộ Đề Luyện Thi Công Chức & Viên Chức Kiến Thức Chung', 259000, 'ThS. Anh Tuấn'],
    ['Tài liệu luyện thi', 'document', 'Tuyển Tập Đề Luyện Thi TOEIC Reading Part 5-6-7 Chuyên Sâu', 219000, 'Cô Lan Anh']
  ];

  const allCourses = [...baseCourses];
  catalogSpecs.forEach(([category, productType, title, price, instructor], idx) => {
    const id = `c${idx + 4}`;
    const lessonCount = productType === 'document' ? 4 : randInt(4, 6);
    allCourses.push({
      id,
      title,
      category,
      productType,
      price,
      instructor,
      description:
        productType === 'document'
          ? `Tài liệu luyện thi chuẩn hóa 2026 danh mục ${category}, biên soạn bởi ${instructor} kèm đáp án chi tiết.`
          : `Khóa học trực tuyến chuyên sâu danh mục ${category} cùng ${instructor}, tích hợp bài tập thực chiến và cấp chứng chỉ QR.`,
      lessons: makeLessons(title, lessonCount, productType)
    });
  });

  return allCourses; // 3 + 69 = 72 sản phẩm
}

// ==================== 2. HỆ THỐNG AFFILIATE & MOCK EXAMS ====================

function buildAffiliates() {
  return [
    { refCode: 'CTV01', partnerName: 'Lê Minh Quân (Reviewer Edu)', clicks: 410, conversions: 0, commissionRate: 0.2, totalEarned: 0 },
    { refCode: 'CTV02', partnerName: 'Nhóm Ôn Thi ĐH 247', clicks: 355, conversions: 0, commissionRate: 0.2, totalEarned: 0 },
    { refCode: 'CTV03', partnerName: 'IELTS Fighter Community', clicks: 290, conversions: 0, commissionRate: 0.2, totalEarned: 0 },
    { refCode: 'CTV04', partnerName: 'CLB Sinh Viên CNTT PTIT/BK', clicks: 245, conversions: 0, commissionRate: 0.2, totalEarned: 0 },
    { refCode: 'CTV05', partnerName: 'Kênh TikTok Học Tiếng Anh Mỗi Ngày', clicks: 320, conversions: 0, commissionRate: 0.18, totalEarned: 0 },
    { refCode: 'CTV06', partnerName: 'Blog Chia Sẻ Tài Liệu Miễn Phí', clicks: 215, conversions: 0, commissionRate: 0.18, totalEarned: 0 }
  ];
}

function buildMockExams() {
  return [
    {
      id: 'exam-ielts-01',
      title: 'Đề thi thử IELTS Reading & Grammar Mini-Test 2026',
      slug: 'de-thi-thu-ielts-2026',
      seoDescription: 'Làm đề thi thử IELTS miễn phí có đáp án chi tiết và chấm điểm tức thì.',
      questions: [
        {
          id: 'q1',
          question: 'Despite ____ hard, he could not finish the test on time.',
          options: ['work', 'working', 'to work', 'worked'],
          answerIndex: 1,
          explanation: "Sau giới từ 'Despite' ta dùng danh từ hoặc V-ing."
        },
        {
          id: 'q2',
          question: 'The number of students enrolling in online courses ____ increased significantly.',
          options: ['have', 'has', 'are', 'were'],
          answerIndex: 1,
          explanation: "Cụm 'The number of + N số nhiều' đi với động từ chia số ít ('has')."
        },
        {
          id: 'q3',
          question: 'Had she studied earlier, she ____ the scholarship.',
          options: ['will win', 'would win', 'would have won', 'won'],
          answerIndex: 2,
          explanation: 'Đảo ngữ câu điều kiện loại 3 diễn tả giả thiết trái với quá khứ.'
        }
      ]
    },
    {
      id: 'exam-toeic-01',
      title: 'Đề thi thử TOEIC Part 5 Ngữ Pháp Công Sở 2026',
      slug: 'de-thi-thu-toeic-2026',
      seoDescription: 'Kiểm tra nhanh trình độ TOEIC Part 5 với lời giải chi tiết và gợi ý lộ trình.',
      questions: [
        {
          id: 'q1',
          question: 'All quarterly financial reports must be submitted ____ Friday afternoon.',
          options: ['by', 'until', 'since', 'during'],
          answerIndex: 0,
          explanation: "'by + mốc thời gian' mang nghĩa trước hoặc chậm nhất vào thời điểm đó."
        },
        {
          id: 'q2',
          question: 'Ms. Linh was promoted because of her ____ performance throughout the year.',
          options: ['exception', 'exceptional', 'exceptionally', 'except'],
          answerIndex: 1,
          explanation: "Trước danh từ 'performance' cần tính từ 'exceptional'."
        },
        {
          id: 'q3',
          question: 'The marketing team will launch the new campaign ____ the budget is approved.',
          options: ['as soon as', 'despite', 'because of', 'whereas'],
          answerIndex: 0,
          explanation: "'as soon as' nối mệnh đề thời gian chỉ hành động diễn ra ngay khi ngân sách được duyệt."
        }
      ]
    }
  ];
}

// ==================== 3. SINH DỮ LIỆU 6 THÁNG (USERS, ORDERS, PROGRESS, LOGS) ====================

const MONTHS = [
  { year: 2026, month: 7, key: '2026-07', newUsers: 36, ordersTarget: 48, maxDay: 31 },
  { year: 2026, month: 8, key: '2026-08', newUsers: 42, ordersTarget: 58, maxDay: 31 },
  { year: 2026, month: 9, key: '2026-09', newUsers: 48, ordersTarget: 70, maxDay: 30 },
  { year: 2026, month: 10, key: '2026-10', newUsers: 54, ordersTarget: 80, maxDay: 31 },
  { year: 2026, month: 11, key: '2026-11', newUsers: 58, ordersTarget: 92, maxDay: 30 },
  { year: 2026, month: 12, key: '2026-12', newUsers: 62, ordersTarget: 102, maxDay: 27 }
];

const LAST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
const MIDDLE_NAMES = ['Văn', 'Thị', 'Minh', 'Hoàng', 'Gia', 'Thanh', 'Quốc', 'Ngọc', 'Phương', 'Anh', 'Đức', 'Khánh', 'Hải', 'Thu'];
const FIRST_NAMES = ['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hà', 'Huy', 'Hương', 'Khoa', 'Lan', 'Linh', 'Long', 'Mai', 'Nam', 'Ngân', 'Nhi', 'Phong', 'Phúc', 'Quân', 'Quỳnh', 'Sơn', 'Tâm', 'Thảo', 'Trang', 'Trung', 'Tú', 'Tuấn', 'Vy', 'Yến'];

const SOURCE_CONFIG = {
  seo: {
    weight: 30,
    trialProb: 0.85,
    buyProb: 0.72,
    yearlyWeight: 48,
    monthlyWeight: 18,
    courseWeight: 34,
    docShare: 0.12,
    campaigns: ['seo_de_thi_ielts_2026', 'seo_de_thi_thpt_2026', 'seo_blog_toeic', 'seo_organic_search']
  },
  affiliate: {
    weight: 22,
    trialProb: 0.80,
    buyProb: 0.65,
    yearlyWeight: 36,
    monthlyWeight: 22,
    courseWeight: 42,
    docShare: 0.18,
    campaigns: ['ctv_reviewer_edu', 'ctv_onthi_247', 'ctv_tiktok_ielts', 'ctv_student_club']
  },
  email_funnel: {
    weight: 16,
    trialProb: 0.76,
    buyProb: 0.60,
    yearlyWeight: 28,
    monthlyWeight: 28,
    courseWeight: 44,
    docShare: 0.25,
    campaigns: ['funnel_step1_exam_lead', 'funnel_step2_study_plan', 'funnel_step3_promo_20']
  },
  direct: {
    weight: 12,
    trialProb: 0.70,
    buyProb: 0.54,
    yearlyWeight: 20,
    monthlyWeight: 30,
    courseWeight: 50,
    docShare: 0.34,
    campaigns: ['direct_homepage', 'direct_returning', 'direct_referral_word']
  },
  social_ads: {
    weight: 20,
    trialProb: 0.65,
    buyProb: 0.48,
    yearlyWeight: 8,
    monthlyWeight: 36,
    courseWeight: 56,
    docShare: 0.58,
    campaigns: ['fb_ads_ielts_q3', 'fb_ads_thpt_q4', 'tiktok_ads_toeic', 'youtube_ads_python']
  }
};

function removeDiacritics(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function randomIp() {
  const prefixes = ['113.161', '14.232', '171.244', '27.72', '42.118', '118.70', '103.199'];
  return `${pick(prefixes)}.${randInt(1, 254)}.${randInt(1, 254)}`;
}

function runSeed() {
  const memberships = buildMemberships();
  const courses = buildCourses();
  const affiliates = buildAffiliates();
  const mockExams = buildMockExams();

  // Dùng 1 hash scrypt chuẩn cho các học viên seed (mật khẩu đều là '123456') để chạy cực nhanh
  const sharedStudentHash = hashPassword('123456');

  // 4 tài khoản gốc của Member 1 (giữ nguyên ID, email, hash scrypt)
  const users = [
    {
      id: 'u0',
      name: 'Quản Trị Viên EduPrep',
      email: 'admin@eduprep.vn',
      password:
        'scrypt:3e16a6f0e5dffe3a7cc0070863f2e4d1:eedc66df50dbe93f6d0f223b7fcf3d0b35e4c4bac83198b281b1235a629f6cf21991c21e162c1e8ec6185f32a07c25369f4dd42104ebb65a8f8785d1e22b2a3e',
      role: 'admin',
      membership: 'yearly',
      purchasedCourses: ['c1', 'c2', 'c3'],
      activeDeviceId: null,
      lastHeartbeat: 0,
      source: 'direct',
      trialStarted: true,
      hasRenewed: true,
      renewalCount: 1,
      createdAt: '2026-07-01T08:00:00.000Z'
    },
    {
      id: 'u1',
      name: 'Nguyễn Văn An',
      email: 'an@eduprep.vn',
      password:
        'scrypt:ee0502eeeb6e715d57826970080d90fa:e03790b78a7ea59791c887526926e893e07a9c0677672f71b9c11ed3dbcd8d69edb441ca25a464c94deced1c4978937a6ea31829cf6e877efdbe8462732fab5a',
      role: 'student',
      membership: 'yearly',
      purchasedCourses: ['c1', 'c2'],
      activeDeviceId: null,
      lastHeartbeat: 0,
      source: 'seo',
      trialStarted: true,
      hasRenewed: true,
      renewalCount: 1,
      createdAt: '2026-10-01T08:00:00.000Z'
    },
    {
      id: 'u2',
      name: 'Trần Thị Bình',
      email: 'binh@eduprep.vn',
      password:
        'scrypt:6361a6b56e90951c1240a8300fad5478:f30d437df8d1754c44eac17131033e1bf8ba3e766d695073164de067d08c4d4996b4ab4a4a51b916851cfe8042d0ceaf71f90e55b736bc25cf94ecd20f800b3b',
      role: 'student',
      membership: 'none',
      purchasedCourses: ['c1'],
      activeDeviceId: null,
      lastHeartbeat: 0,
      source: 'affiliate',
      trialStarted: true,
      hasRenewed: false,
      renewalCount: 0,
      createdAt: '2026-10-05T09:30:00.000Z'
    },
    {
      id: 'u3',
      name: 'Lê Minh Châu',
      email: 'chau@eduprep.vn',
      password:
        'scrypt:0f569eecda0f8d663c852fbe92d3fe5d:44dfdc63ee1df7bff16cde319e9407bde3ef3f691a5938a46fa5063f903a805ab117c2f678c5c74a863425501de65314bdb4cf5022bd9bd769bd0c57a66f6823',
      role: 'student',
      membership: 'none',
      purchasedCourses: [],
      activeDeviceId: null,
      lastHeartbeat: 0,
      source: 'direct',
      trialStarted: true,
      hasRenewed: false,
      renewalCount: 0,
      createdAt: '2026-10-12T14:15:00.000Z'
    }
  ];

  // Sinh thêm 300 học viên trải đều 6 tháng (u4 .. u303)
  let userSeq = 4;
  const sourceWeights = Object.entries(SOURCE_CONFIG).map(([key, cfg]) => ({
    value: key,
    weight: cfg.weight
  }));

  // Lưu metadata nội bộ để ghép đơn & tiến độ nhất quán
  const userProfileMeta = new Map();

  for (let mIdx = 0; mIdx < MONTHS.length; mIdx++) {
    const m = MONTHS[mIdx];
    for (let i = 0; i < m.newUsers; i++) {
      const fullName = `${pick(LAST_NAMES)} ${pick(MIDDLE_NAMES)} ${pick(FIRST_NAMES)}`;
      const slug = removeDiacritics(fullName).toLowerCase().replace(/\s+/g, '.');
      const source = pickWeighted(sourceWeights);
      const cfg = SOURCE_CONFIG[source];
      const createdAt = randomDateInMonth(m.year, m.month, m.maxDay);
      const trialStarted = rng() < cfg.trialProb;
      const willBuy = trialStarted && rng() < cfg.buyProb;
      const refCode = source === 'affiliate' ? pick(affiliates).refCode : null;

      // Xác định nhóm tiến độ học (engagement bucket) & khả năng gia hạn tương ứng
      const engBoost = source === 'seo' ? 8 : source === 'affiliate' ? 4 : source === 'social_ads' ? -6 : 0;
      const bucket = pickWeighted([
        { value: '0-25', weight: Math.max(12, 24 - engBoost) },
        { value: '26-50', weight: 25 },
        { value: '51-75', weight: 25 },
        { value: '76-100', weight: Math.max(16, 26 + engBoost) }
      ]);

      const renewProbByBucket = { '0-25': 0.14, '26-50': 0.34, '51-75': 0.63, '76-100': 0.87 };
      const willRenew = willBuy && rng() < renewProbByBucket[bucket];

      const u = {
        id: `u${userSeq}`,
        name: fullName,
        email: `${slug}.${userSeq}@eduprep.vn`,
        password: sharedStudentHash,
        role: 'student',
        membership: 'none',
        purchasedCourses: [],
        activeDeviceId: null,
        lastHeartbeat: 0,
        source,
        refCode,
        trialStarted,
        hasRenewed: false,
        renewalCount: 0,
        createdAt: createdAt.toISOString()
      };
      users.push(u);
      userProfileMeta.set(u.id, { monthIdx: mIdx, willBuy, bucket, willRenew });
      userSeq++;
    }
  }

  // ==================== ORDERS (450 ĐƠN HÀNG TRẢI ĐỀU 6 THÁNG) ====================

  const orders = [];

  // Giữ nguyên 2 đơn gốc của Member 1
  const ord1001Base = {
    id: 'ORD-1001',
    userId: 'u1',
    type: 'yearly',
    itemId: 'yearly',
    itemName: 'Gói Thành Viên Pro (Năm)',
    category: 'Gói thành viên',
    productType: 'membership',
    amount: 1990000,
    status: 'paid',
    paymentMethod: 'vietqr',
    refCode: null,
    utmSource: 'seo',
    isRenewal: false,
    vietqr: buildVietQR({ orderId: 'ORD-1001', amount: 1990000 }),
    createdAt: '2026-10-01T08:05:00.000Z',
    paidAt: '2026-10-01T08:09:00.000Z'
  };
  orders.push({ ...ord1001Base, integrityHash: computeOrderIntegrityHash(ord1001Base) });

  const ord1002Base = {
    id: 'ORD-1002',
    userId: 'u2',
    type: 'course',
    itemId: 'c1',
    itemName: 'IELTS Intensive 7.5+ (Luyện thi toàn diện)',
    category: 'Ngoại ngữ',
    productType: 'course',
    amount: 1290000,
    status: 'paid',
    paymentMethod: 'vietqr',
    refCode: 'CTV01',
    utmSource: 'affiliate',
    isRenewal: false,
    vietqr: buildVietQR({ orderId: 'ORD-1002', amount: 1290000 }),
    createdAt: '2026-10-05T09:40:00.000Z',
    paidAt: '2026-10-05T09:46:00.000Z'
  };
  orders.push({ ...ord1002Base, integrityHash: computeOrderIntegrityHash(ord1002Base) });

  const coursesByCategory = {};
  const docsOnly = courses.filter(c => c.productType === 'document');
  const coursesOnly = courses.filter(c => c.productType === 'course');
  for (const c of courses) {
    if (!coursesByCategory[c.category]) coursesByCategory[c.category] = [];
    coursesByCategory[c.category].push(c);
  }
  const categoryWeights = [
    { value: 'Ngoại ngữ', weight: 30 },
    { value: 'Luyện thi ĐH', weight: 25 },
    { value: 'CNTT & Lập trình', weight: 19 },
    { value: 'Kinh tế & Văn phòng', weight: 14 },
    { value: 'Tài liệu luyện thi', weight: 12 }
  ];

  const studentUsers = users.filter(u => u.role === 'student');
  let orderSeq = 1003;

  function pickOrderItem(buyer, monthIdx, isRenewal) {
    const cfg = SOURCE_CONFIG[buyer.source] || SOURCE_CONFIG.direct;
    const yearlyBoost = monthIdx * 2 + (isRenewal ? 10 : 0);
    const orderType = pickWeighted([
      { value: 'course', weight: cfg.courseWeight },
      { value: 'monthly', weight: cfg.monthlyWeight },
      { value: 'yearly', weight: cfg.yearlyWeight + yearlyBoost }
    ]);

    if (orderType === 'yearly') {
      return {
        type: 'yearly',
        itemId: 'yearly',
        itemName: memberships[1].name,
        category: 'Gói thành viên',
        productType: 'membership',
        amount: memberships[1].price
      };
    }
    if (orderType === 'monthly') {
      return {
        type: 'monthly',
        itemId: 'monthly',
        itemName: memberships[0].name,
        category: 'Gói thành viên',
        productType: 'membership',
        amount: memberships[0].price
      };
    }

    let chosenCourse;
    if (rng() < cfg.docShare) {
      chosenCourse = pick(docsOnly);
    } else {
      const cat = pickWeighted(categoryWeights);
      const pool = (coursesByCategory[cat] || coursesOnly).filter(c => c.productType === 'course');
      chosenCourse = pool.length ? pick(pool) : pick(coursesOnly);
    }
    return {
      type: 'course',
      itemId: chosenCourse.id,
      itemName: chosenCourse.title,
      category: chosenCourse.category,
      productType: chosenCourse.productType,
      amount: chosenCourse.price
    };
  }

  function createOrderRecord(buyer, monthIdx, status, isRenewal) {
    const m = MONTHS[monthIdx];
    const item = pickOrderItem(buyer, monthIdx, isRenewal);
    const userCreated = new Date(buyer.createdAt);
    let orderDate = randomDateInMonth(m.year, m.month, m.maxDay);
    if (orderDate < userCreated) {
      orderDate = new Date(userCreated.getTime() + randInt(15, 720) * 60000);
      if (orderDate.getUTCMonth() + 1 !== m.month) {
        orderDate = new Date(Date.UTC(m.year, m.month - 1, m.maxDay, 21, randInt(10, 55), 0));
      }
    }

    const orderId = `ORD-${orderSeq++}`;
    const refCode =
      buyer.source === 'affiliate'
        ? buyer.refCode || pick(affiliates).refCode
        : null;

    const orderBase = {
      id: orderId,
      userId: buyer.id,
      type: item.type,
      itemId: item.itemId,
      itemName: item.itemName,
      category: item.category,
      productType: item.productType,
      amount: item.amount,
      status,
      paymentMethod: 'vietqr',
      refCode,
      utmSource: refCode ? 'affiliate' : buyer.source || 'direct',
      isRenewal,
      vietqr: buildVietQR({ orderId, amount: item.amount }),
      createdAt: orderDate.toISOString()
    };

    if (status === 'paid') {
      orderBase.paidAt = new Date(orderDate.getTime() + randInt(2, 18) * 60000).toISOString();
      buyer.trialStarted = true;
      if (item.type === 'yearly') buyer.membership = 'yearly';
      else if (item.type === 'monthly' && buyer.membership !== 'yearly') buyer.membership = 'monthly';
      else if (item.type === 'course' && !buyer.purchasedCourses.includes(item.itemId)) {
        buyer.purchasedCourses.push(item.itemId);
      }
      if (isRenewal) {
        buyer.hasRenewed = true;
        buyer.renewalCount = (buyer.renewalCount || 0) + 1;
      }
    } else if (status === 'cancelled') {
      const reasons = [
        'Đổi ý muốn chuyển sang gói Năm',
        'Quá hạn thanh toán VietQR',
        'Nhập nhầm khóa học',
        'Chưa đủ số dư tài khoản',
        'Hủy đơn bất thường nhiều lần liên tiếp'
      ];
      orderBase.cancelledAt = new Date(orderDate.getTime() + randInt(5, 90) * 60000).toISOString();
      orderBase.cancelReason = pick(reasons);
    }

    orders.push({
      ...orderBase,
      integrityHash: computeOrderIntegrityHash(orderBase)
    });
  }

  // Bước A: Tạo đơn đầu tiên (paid) cho mọi học viên có willBuy = true ngay trong tháng đăng ký
  const monthOrderCount = [0, 0, 0, 2, 0, 0]; // Tháng 10 (index 3) đã có ORD-1001, ORD-1002
  for (const u of studentUsers) {
    const meta = userProfileMeta.get(u.id);
    if (!meta || !meta.willBuy) continue;
    createOrderRecord(u, meta.monthIdx, 'paid', false);
    monthOrderCount[meta.monthIdx]++;
  }

  // Bước B: Tạo đơn gia hạn / mua thêm (paid, isRenewal=true) cho các học viên willRenew = true
  // (Ưu tiên học viên SEO / Affiliate mua thêm nhiều hơn để phản ánh đúng LTV cao)
  const renewingUsers = studentUsers.filter(u => {
    const meta = userProfileMeta.get(u.id);
    return meta && meta.willRenew;
  });

  for (const u of renewingUsers) {
    const meta = userProfileMeta.get(u.id);
    const renewMonthIdx = Math.min(MONTHS.length - 1, meta.monthIdx + randInt(0, 2));
    createOrderRecord(u, renewMonthIdx, 'paid', true);
    monthOrderCount[renewMonthIdx]++;

    // Học viên kênh SEO / Affiliate thuộc nhóm 76-100% có thể nâng cấp/mua thêm đơn thứ 3
    if ((u.source === 'seo' || u.source === 'affiliate') && meta.bucket === '76-100' && rng() < 0.42) {
      const thirdMonthIdx = Math.min(MONTHS.length - 1, renewMonthIdx + randInt(0, 1));
      createOrderRecord(u, thirdMonthIdx, 'paid', true);
      monthOrderCount[thirdMonthIdx]++;
    }
  }

  // Bước C: Bổ sung đủ target 450 đơn theo đường tăng trưởng 6 tháng (gồm paid thêm cho user đã gia hạn,
  // và các đơn cancelled / pending thực tế)
  const highCancelUsers = studentUsers.slice(10, 24);
  for (let mIdx = 0; mIdx < MONTHS.length; mIdx++) {
    const target = MONTHS[mIdx].ordersTarget;
    const eligibleRenewers = renewingUsers.filter(u => userProfileMeta.get(u.id).monthIdx <= mIdx);
    const eligibleAny = studentUsers.filter(u => u.createdAt.slice(0, 7) <= MONTHS[mIdx].key);

    // Đảm bảo mỗi tháng có 5–9 đơn cancelled + 2–7 đơn pending
    const cancelTarget = randInt(5, 9);
    const pendingTarget = mIdx === 5 ? 7 : randInt(2, 4);

    for (let c = 0; c < cancelTarget; c++) {
      const canceller =
        rng() < 0.52 && highCancelUsers.some(u => u.createdAt.slice(0, 7) <= MONTHS[mIdx].key)
          ? pick(highCancelUsers.filter(u => u.createdAt.slice(0, 7) <= MONTHS[mIdx].key))
          : pick(eligibleAny);
      createOrderRecord(canceller, mIdx, 'cancelled', false);
      monthOrderCount[mIdx]++;
    }

    for (let p = 0; p < pendingTarget; p++) {
      createOrderRecord(pick(eligibleAny), mIdx, 'pending', false);
      monthOrderCount[mIdx]++;
    }

    // Nếu vẫn thấp hơn target của tháng -> thêm đơn paid cho các học viên willRenew (ưu tiên SEO/Affiliate)
    while (monthOrderCount[mIdx] < target) {
      const preferred = eligibleRenewers.filter(u => u.source === 'seo' || u.source === 'affiliate' || u.source === 'email_funnel');
      const pool = preferred.length ? preferred : eligibleRenewers.length ? eligibleRenewers : eligibleAny;
      const buyer = pick(pool);
      const isRen = userProfileMeta.get(buyer.id)?.willRenew || false;
      createOrderRecord(buyer, mIdx, 'paid', isRen);
      monthOrderCount[mIdx]++;
    }
  }

  // Sắp xếp đơn hàng theo thời gian tăng dần
  orders.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  // Cập nhật chính xác conversions & totalEarned của Affiliates từ các đơn paid
  const affiliateMap = new Map(affiliates.map(a => [a.refCode, a]));
  for (const ord of orders) {
    if (ord.status === 'paid' && ord.refCode && affiliateMap.has(ord.refCode)) {
      const aff = affiliateMap.get(ord.refCode);
      aff.conversions += 1;
      aff.totalEarned += Math.round(ord.amount * aff.commissionRate);
    }
  }

  // ==================== 4. TIẾN ĐỘ HỌC (PROGRESS), GIA HẠN & CHỨNG CHỈ ====================
  // Đồng bộ 100% với bucket đã gán -> tương quan dương mạnh giữa % tiến độ học và tỷ lệ gia hạn!

  const progress = {
    u1: {
      c1: ['l1', 'l2', 'l3', 'l4'],
      c2: ['l1']
    },
    u2: {
      c1: ['l1', 'l2']
    }
  };

  const certificates = [
    {
      certCode: 'CERT-2026-8801',
      userId: 'u1',
      userName: 'Nguyễn Văn An',
      courseId: 'c1',
      courseTitle: 'IELTS Intensive 7.5+ (Luyện thi toàn diện)',
      issuedAt: '2026-11-15T10:00:00.000Z'
    }
  ];

  const courseMap = new Map(courses.map(c => [c.id, c]));
  const paidOrdersByUser = new Map();
  for (const ord of orders) {
    if (ord.status !== 'paid') continue;
    if (!paidOrdersByUser.has(ord.userId)) paidOrdersByUser.set(ord.userId, []);
    paidOrdersByUser.get(ord.userId).push(ord);
  }

  let certSeq = 8802;

  for (const u of studentUsers) {
    if (u.id === 'u1' || u.id === 'u2' || u.id === 'u3') continue;

    const userOrders = paidOrdersByUser.get(u.id) || [];
    const hasPaid = userOrders.length > 0;

    if (!hasPaid) {
      if (u.trialStarted && rng() < 0.55) {
        const sampleCourse = pick(courses.slice(0, 15));
        progress[u.id] = { [sampleCourse.id]: ['l1'] };
      }
      continue;
    }

    const meta = userProfileMeta.get(u.id) || { bucket: '26-50', willRenew: false };
    const enrolledIds = [...u.purchasedCourses];
    if (enrolledIds.length === 0) {
      enrolledIds.push(pick(coursesOnly).id);
      if (u.membership === 'yearly' || rng() < 0.4) {
        const second = pick(coursesOnly).id;
        if (!enrolledIds.includes(second)) enrolledIds.push(second);
      }
    }

    progress[u.id] = {};
    for (let cIdx = 0; cIdx < enrolledIds.length; cIdx++) {
      const course = courseMap.get(enrolledIds[cIdx]);
      if (!course || !course.lessons.length) continue;
      const totalLessons = course.lessons.length;

      let completedCount = 0;
      if (meta.bucket === '0-25') {
        completedCount = totalLessons >= 4 ? (rng() < 0.5 ? 0 : 1) : 0;
      } else if (meta.bucket === '26-50') {
        // Đảm bảo > 25% và <= 50% (ví dụ 2/4=50%, 2/5=40%, 2/6=33% hoặc 3/6=50%)
        const minC = Math.floor(totalLessons * 0.25) + 1;
        const maxC = Math.max(minC, Math.floor(totalLessons * 0.5));
        completedCount = randInt(minC, maxC);
      } else if (meta.bucket === '51-75') {
        // Đảm bảo > 50% và <= 75% (ví dụ 3/4=75%, 3/5=60%, 4/6=67%)
        const minC = Math.floor(totalLessons * 0.5) + 1;
        const maxC = Math.max(minC, Math.floor(totalLessons * 0.75));
        completedCount = randInt(minC, maxC);
      } else {
        // Nhóm 76-100%: hoàn thành 100% khóa chính để nhận chứng chỉ QR
        const minC = Math.floor(totalLessons * 0.75) + 1;
        completedCount = cIdx === 0 ? totalLessons : randInt(minC, totalLessons);
      }

      completedCount = Math.max(0, Math.min(totalLessons, completedCount));
      progress[u.id][course.id] = course.lessons.slice(0, completedCount).map(l => l.id);

      if (completedCount === totalLessons) {
        const lastOrderDate = new Date(userOrders[userOrders.length - 1].createdAt);
        const issuedDate = new Date(
          Math.min(
            Date.UTC(2026, 11, 27, 12, 0, 0),
            lastOrderDate.getTime() + randInt(7, 26) * 86400000
          )
        );
        certificates.push({
          certCode: `CERT-2026-${certSeq++}`,
          userId: u.id,
          userName: u.name,
          courseId: course.id,
          courseTitle: course.title,
          issuedAt: issuedDate.toISOString()
        });
      }
    }
  }

  // ==================== 5. EMAIL FUNNEL LOGS ====================

  const emailFunnelLogs = [
    {
      id: 'EF-001',
      email: 'hocvien.test@gmail.com',
      stage: 'exam_lead',
      subject: '[EduPrep] Kết quả Đề thi thử & Đáp án chi tiết của bạn',
      sentAt: '2026-12-20T09:00:00.000Z'
    }
  ];
  let efSeq = 2;
  const emailStages = [
    { stage: 'exam_lead', subject: '[EduPrep] Kết quả Đề thi thử & Đáp án chi tiết của bạn' },
    { stage: 'nurture_plan', subject: '[EduPrep] Lộ trình 30 ngày tăng 1.5 band cá nhân hóa cho bạn' },
    { stage: 'promo_offer', subject: '[EduPrep] Ưu đãi 20% nâng cấp Gói Thành Viên Pro Năm' }
  ];
  for (const u of studentUsers) {
    if (u.source === 'email_funnel' || (u.source === 'seo' && rng() < 0.45)) {
      const stepsToSend = u.purchasedCourses.length > 0 || u.membership !== 'none' ? 3 : randInt(1, 2);
      const baseTime = new Date(u.createdAt).getTime();
      for (let s = 0; s < stepsToSend; s++) {
        emailFunnelLogs.push({
          id: `EF-${pad(efSeq++, 3)}`,
          email: u.email,
          stage: emailStages[s].stage,
          subject: emailStages[s].subject,
          sentAt: new Date(Math.min(Date.UTC(2026, 11, 27, 11, 0, 0), baseTime + (s * 2 + 1) * 86400000)).toISOString()
        });
      }
    }
  }

  // ==================== 6. EVENT LOGS (1.700+ SỰ KIỆN ĐỦ PHỄU + UTM + DEVICE) ====================

  const eventLogs = [];
  let evtSeq = 1;
  const deviceWeights = [
    { value: 'desktop', weight: 54 },
    { value: 'mobile', weight: 38 },
    { value: 'tablet', weight: 8 }
  ];

  function pushEvent(evt) {
    eventLogs.push({
      id: `EVT-${pad(evtSeq++, 5)}`,
      eventName: evt.eventName,
      userId: evt.userId || null,
      courseId: evt.courseId || null,
      orderId: evt.orderId || null,
      amount: evt.amount !== undefined ? evt.amount : null,
      utmSource: evt.utmSource || 'direct',
      utmCampaign: evt.utmCampaign || null,
      refCode: evt.refCode || null,
      deviceType: evt.deviceType || pickWeighted(deviceWeights),
      path: evt.path || '/',
      createdAt: evt.createdAt
    });
  }

  // (a) Ghi nhận begin_checkout & purchase tương ứng với toàn bộ 440 đơn hàng thật
  for (const ord of orders) {
    const src = ord.utmSource || 'direct';
    const campaign = pick((SOURCE_CONFIG[src] || SOURCE_CONFIG.direct).campaigns);
    const device = pickWeighted(deviceWeights);
    const courseId = ord.type === 'course' ? ord.itemId : null;
    const checkoutTime = new Date(new Date(ord.createdAt).getTime() - randInt(2, 12) * 60000);

    pushEvent({
      eventName: 'add_to_cart',
      userId: ord.userId,
      courseId,
      orderId: null,
      amount: ord.amount,
      utmSource: src,
      utmCampaign: campaign,
      refCode: ord.refCode,
      deviceType: device,
      path: courseId ? `/course.html?courseId=${courseId}` : '/',
      createdAt: new Date(checkoutTime.getTime() - randInt(2, 15) * 60000).toISOString()
    });

    pushEvent({
      eventName: 'begin_checkout',
      userId: ord.userId,
      courseId,
      orderId: ord.id,
      amount: ord.amount,
      utmSource: src,
      utmCampaign: campaign,
      refCode: ord.refCode,
      deviceType: device,
      path: '/api/orders',
      createdAt: ord.createdAt
    });

    if (ord.status === 'paid') {
      pushEvent({
        eventName: 'purchase',
        userId: ord.userId,
        courseId,
        orderId: ord.id,
        amount: ord.amount,
        utmSource: src,
        utmCampaign: campaign,
        refCode: ord.refCode,
        deviceType: device,
        path: `/api/orders/${ord.id}/confirm`,
        createdAt: ord.paidAt || ord.createdAt
      });
    }
  }

  // (b) Ghi nhận page_view, product_view, mock_exam_start, mock_exam_submit, video_play trải đều 6 tháng
  const monthlyTopEvents = [75, 92, 108, 126, 145, 168]; // Tổng +714 sự kiện -> tổng cộng ~1.900+ eventLogs
  MONTHS.forEach((m, idx) => {
    const count = monthlyTopEvents[idx];
    const monthUsers = studentUsers.filter(u => u.createdAt.slice(0, 7) <= m.key);

    for (let i = 0; i < count; i++) {
      const eventName = pickWeighted([
        { value: 'page_view', weight: 30 },
        { value: 'product_view', weight: 28 },
        { value: 'video_play', weight: 20 },
        { value: 'mock_exam_start', weight: 12 },
        { value: 'mock_exam_submit', weight: 10 }
      ]);

      const user = monthUsers.length && rng() < 0.78 ? pick(monthUsers) : null;
      const src = user ? user.source : pickWeighted(sourceWeights);
      const campaign = pick((SOURCE_CONFIG[src] || SOURCE_CONFIG.direct).campaigns);
      const course = pick(courses);
      const ts = randomDateInMonth(m.year, m.month, m.maxDay).toISOString();

      let pathUrl = '/';
      if (eventName === 'product_view') pathUrl = `/course.html?courseId=${course.id}`;
      else if (eventName === 'video_play') pathUrl = `/course.html?courseId=${course.id}`;
      else if (eventName.startsWith('mock_exam')) pathUrl = '/mock-exam.html';

      pushEvent({
        eventName,
        userId: user ? user.id : null,
        courseId: ['product_view', 'video_play'].includes(eventName) ? course.id : null,
        orderId: null,
        amount: null,
        utmSource: src,
        utmCampaign: campaign,
        refCode: src === 'affiliate' ? pick(affiliates).refCode : null,
        deviceType: pickWeighted(deviceWeights),
        path: pathUrl,
        createdAt: ts
      });
    }
  });

  eventLogs.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  // ==================== 7. SECURITY LOGS (195+ BẢN GHI — 5 NHÓM AN TOÀN VẬN HÀNH) ====================

  const securityLogs = [];
  let secSeq = 1;

  function pushSecLog({ type, severity, userId = null, email = null, ip = null, path = '/', detail = '', createdAt }) {
    securityLogs.push({
      id: `SEC-${pad(secSeq++, 4)}`,
      type,
      severity,
      userId,
      email,
      ip: ip || randomIp(),
      path,
      detail,
      createdAt
    });
  }

  // (a) Ghi log hủy đơn khớp với các đơn cancelled trong db.orders (~44 đơn)
  const cancelTally = {};
  for (const ord of orders) {
    if (ord.status !== 'cancelled') continue;
    const u = users.find(x => x.id === ord.userId);
    cancelTally[ord.userId] = (cancelTally[ord.userId] || 0) + 1;
    const isAbnormal = cancelTally[ord.userId] >= 2;
    pushSecLog({
      type: isAbnormal ? 'ABNORMAL_ORDER_CANCELLATION' : 'ORDER_CANCELLED',
      severity: isAbnormal ? 'high' : 'low',
      userId: ord.userId,
      email: u ? u.email : null,
      path: `/api/orders/${ord.id}/cancel`,
      detail: `Hủy đơn ${ord.id} (lý do: ${ord.cancelReason || 'Người dùng tự hủy'}). Tổng đơn hủy của user: ${cancelTally[ord.userId]}.`,
      createdAt: ord.cancelledAt || ord.createdAt
    });
  }

  // (b) Sinh 155 sự cố an ninh vận hành trải đều 6 tháng (tổng ~195+ securityLogs)
  // Bao phủ đủ 5 nhóm: Thanh toán (PAYMENT_INTEGRITY_VIOLATION), Đăng nhập/Truy cập trái phép,
  // Xung đột đa thiết bị 409, Giả mạo/Hết hạn Signed URL 403, và Đơn hủy bất thường
  const secMonthlyTargets = [20, 23, 25, 28, 30, 34]; // 160 + ~44 cancel logs = ~204 logs
  MONTHS.forEach((m, idx) => {
    const count = secMonthlyTargets[idx];
    const eligibleUsers = studentUsers.filter(u => u.createdAt.slice(0, 7) <= m.key);

    for (let i = 0; i < count; i++) {
      const scenario = pickWeighted([
        { value: 'PAYMENT_INTEGRITY_VIOLATION', weight: 16 },
        { value: 'LOGIN_FAILED', weight: 22 },
        { value: 'INVALID_JWT', weight: 6 },
        { value: 'FORBIDDEN_ADMIN_ACCESS', weight: 6 },
        { value: 'CONCURRENT_DEVICE_BLOCKED', weight: 16 },
        { value: 'CONCURRENT_DEVICE_KICKED', weight: 10 },
        { value: 'SIGNED_URL_TAMPERED', weight: 12 },
        { value: 'SIGNED_URL_EXPIRED', weight: 8 },
        { value: 'VIDEO_ACCESS_DENIED', weight: 4 }
      ]);

      const u = eligibleUsers.length ? pick(eligibleUsers) : users[1];
      const course = pick(courses);
      const ts = randomDateInMonth(m.year, m.month, m.maxDay).toISOString();
      const devA = `DEV-${pad(randInt(100, 999), 3)}A`;
      const devB = `DEV-${pad(randInt(100, 999), 3)}B`;

      if (scenario === 'PAYMENT_INTEGRITY_VIOLATION') {
        const fakeAmt = Math.max(10000, Math.round(course.price * 0.1));
        pushSecLog({
          type: 'PAYMENT_INTEGRITY_VIOLATION',
          severity: 'high',
          userId: u.id,
          email: u.email,
          path: '/api/orders',
          detail: `Client gửi số tiền ${fakeAmt} khác giá hệ thống ${course.price} cho course:${course.id}.`,
          createdAt: ts
        });
      } else if (scenario === 'LOGIN_FAILED') {
        pushSecLog({
          type: 'LOGIN_FAILED',
          severity: 'medium',
          userId: u.id,
          email: u.email,
          path: '/api/auth/login',
          detail: 'Đăng nhập thất bại: sai mật khẩu nhiều lần từ IP lạ.',
          createdAt: ts
        });
      } else if (scenario === 'INVALID_JWT') {
        pushSecLog({
          type: 'INVALID_JWT',
          severity: 'high',
          userId: null,
          email: null,
          path: '/api/users/me',
          detail: 'JWT không hợp lệ (INVALID_SIGNATURE) khi truy vấn hồ sơ học viên.',
          createdAt: ts
        });
      } else if (scenario === 'FORBIDDEN_ADMIN_ACCESS') {
        pushSecLog({
          type: 'FORBIDDEN_ADMIN_ACCESS',
          severity: 'high',
          userId: u.id,
          email: u.email,
          path: '/api/admin/security-logs',
          detail: `Tài khoản role="student" (${u.email}) cố truy cập API quản trị Admin (403).`,
          createdAt: ts
        });
      } else if (scenario === 'CONCURRENT_DEVICE_BLOCKED') {
        pushSecLog({
          type: 'CONCURRENT_DEVICE_BLOCKED',
          severity: 'high',
          userId: u.id,
          email: u.email,
          path: '/api/video/sign',
          detail: `Phát hiện chia sẻ tài khoản (409): thiết bị ${devB} cố xem đồng thời với ${devA} tại khóa ${course.id}.`,
          createdAt: ts
        });
      } else if (scenario === 'CONCURRENT_DEVICE_KICKED') {
        pushSecLog({
          type: 'CONCURRENT_DEVICE_KICKED',
          severity: 'high',
          userId: u.id,
          email: u.email,
          path: '/api/video/heartbeat',
          detail: `Ngắt phiên thiết bị ${devA} (409) do ${devB} đã chiếm quyền phát video.`,
          createdAt: ts
        });
      } else if (scenario === 'SIGNED_URL_TAMPERED') {
        pushSecLog({
          type: 'SIGNED_URL_TAMPERED',
          severity: 'high',
          userId: u.id,
          email: u.email,
          path: '/api/video/stream',
          detail: `Chữ ký HMAC-SHA256 bị giả mạo (403) trên Signed URL của ${course.id}/l1!`,
          createdAt: ts
        });
      } else if (scenario === 'SIGNED_URL_EXPIRED') {
        pushSecLog({
          type: 'SIGNED_URL_EXPIRED',
          severity: 'medium',
          userId: u.id,
          email: u.email,
          path: '/api/video/stream',
          detail: `Truy cập luồng video ${course.id}/l1 bằng Signed URL đã hết hạn TTL 60s (403).`,
          createdAt: ts
        });
      } else {
        pushSecLog({
          type: 'VIDEO_ACCESS_DENIED',
          severity: 'medium',
          userId: u.id,
          email: u.email,
          path: '/api/video/sign',
          detail: `Tài khoản ${u.email} chưa mua khóa ${course.id} nhưng cố xin Signed URL (403).`,
          createdAt: ts
        });
      }
    }
  });

  securityLogs.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  // Đánh lại mã SEC tuần tự theo thời gian
  securityLogs.forEach((log, i) => {
    log.id = `SEC-${pad(i + 1, 4)}`;
  });

  // ==================== 8. GHI VÀO data/db.json ====================

  const dbPayload = {
    users,
    memberships,
    courses,
    progress,
    orders,
    certificates,
    mockExams,
    emailFunnelLogs,
    affiliates,
    eventLogs,
    securityLogs,
    analyticsSeed: {
      seededAt: new Date().toISOString(),
      period: '2026-07 to 2026-12',
      note: 'Dashboard BI tính toán trực tiếp thời gian thực từ các collection thật trong data/db.json.'
    }
  };

  writeDB(dbPayload);

  // In báo cáo thống kê sau khi seed
  const paidOrders = orders.filter(o => o.status === 'paid');
  const totalRevenue = paidOrders.reduce((s, o) => s + o.amount, 0);
  const byMonth = {};
  for (const m of MONTHS) {
    const mOrders = orders.filter(o => o.createdAt.startsWith(m.key));
    const mPaid = mOrders.filter(o => o.status === 'paid');
    byMonth[m.key] = {
      orders: mOrders.length,
      paid: mPaid.length,
      revenue: mPaid.reduce((s, o) => s + o.amount, 0)
    };
  }

  console.log('=== SEED DATA 6 THÁNG THÀNH CÔNG (data/db.json) ===');
  console.log(`- Users:        ${users.length} (4 mẫu gốc + ${users.length - 4} học viên 6 tháng)`);
  console.log(`- Products:     ${courses.length} (${courses.filter(c => c.productType === 'course').length} khóa học + ${courses.filter(c => c.productType === 'document').length} tài liệu luyện thi)`);
  console.log(`- Orders:       ${orders.length} (paid: ${paidOrders.length}, pending: ${orders.filter(o => o.status === 'pending').length}, cancelled: ${orders.filter(o => o.status === 'cancelled').length})`);
  console.log(`- Total Rev:    ${totalRevenue.toLocaleString('vi-VN')} VNĐ`);
  console.log(`- Certificates: ${certificates.length}`);
  console.log(`- EventLogs:    ${eventLogs.length}`);
  console.log(`- SecurityLogs: ${securityLogs.length}`);
  console.log('- Xu hướng 6 tháng:');
  for (const [k, v] of Object.entries(byMonth)) {
    console.log(`   ${k}: ${v.orders} đơn (${v.paid} paid) | Doanh thu: ${v.revenue.toLocaleString('vi-VN')} VNĐ`);
  }
}

if (require.main === module) {
  runSeed();
}

module.exports = { runSeed };
