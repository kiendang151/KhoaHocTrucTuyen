const { readDB, writeDB } = require('./db.repository');

// Bổ sung 2 đề thi thử chuẩn SEO (TOEIC & Toán THPT) bên cạnh đề IELTS có sẵn trong db.json
// để người dùng test đa danh mục & thuật toán gợi ý khóa học mà không làm bẩn file db.json gốc.
const EXTRA_MOCK_EXAMS = [
  {
    id: 'exam-toeic-01',
    title: 'Đề thi thử TOEIC Compact Part 5-6 (Chuẩn Format ETS 2026)',
    slug: 'de-thi-thu-toeic-ets-2026',
    category: 'Ngoại ngữ',
    targetKeyword: 'TOEIC',
    durationMinutes: 10,
    seoDescription: 'Thi thử TOEIC Reading Part 5-6 miễn phí chuẩn cấu trúc ETS, chấm điểm tự động và gợi ý lộ trình đạt 800+.',
    questions: [
      {
        id: 'tq1',
        question: 'All employees must submit their travel expense reports ____ Friday afternoon.',
        options: ['by', 'until', 'during', 'within'],
        answerIndex: 0,
        explanation: "Giới từ 'by + mốc thời gian' mang nghĩa 'trước hoặc muộn nhất là vào thời điểm đó' (hạn chót)."
      },
      {
        id: 'tq2',
        question: 'Ms. Tanaka was promoted to Regional Director because of her ____ leadership skills.',
        options: ['exception', 'exceptional', 'exceptionally', 'excepted'],
        answerIndex: 1,
        explanation: "Trước cụm danh từ 'leadership skills' cần một tính từ bổ nghĩa -> chọn 'exceptional' (xuất sắc)."
      },
      {
        id: 'tq3',
        question: 'The new warehouse software allows inventory levels to be tracked ____ than before.',
        options: ['accurate', 'accurately', 'more accurately', 'most accurate'],
        answerIndex: 2,
        explanation: "Có từ 'than' (so sánh hơn) và bổ nghĩa cho động từ 'tracked' nên dùng trạng từ so sánh hơn 'more accurately'."
      },
      {
        id: 'tq4',
        question: '____ the heavy rain, the outdoor product launch attracted over three hundred guests.',
        options: ['Although', 'Even if', 'Notwithstanding', 'Whereas'],
        answerIndex: 2,
        explanation: "'Notwithstanding' (= Despite / In spite of) là giới từ đi kèm cụm danh từ 'the heavy rain'."
      }
    ]
  },
  {
    id: 'exam-math-01',
    title: 'Đề thi thử Toán THPT Quốc Gia — Chuyên đề Hàm số & Tích phân 2026',
    slug: 'de-thi-thu-toan-thpt-quoc-gia-2026',
    category: 'Luyện thi ĐH',
    targetKeyword: 'Toán',
    durationMinutes: 15,
    seoDescription: 'Đề thi thử Toán THPT Quốc Gia miễn phí có lời giải chi tiết chuyên đề Hàm số, Cực trị và Tích phân.',
    questions: [
      {
        id: 'mq1',
        question: 'Cho hàm số y = x³ - 3x + 2. Giá trị cực đại của hàm số đã cho bằng bao nhiêu?',
        options: ['0', '4', '2', '-1'],
        answerIndex: 1,
        explanation: "Ta có y' = 3x² - 3 = 0 <=> x = -1 hoặc x = 1. Đổi dấu từ (+) sang (-) tại x = -1 => y_CĐ = y(-1) = (-1)³ - 3(-1) + 2 = 4."
      },
      {
        id: 'mq2',
        question: 'Họ nguyên hàm của hàm số f(x) = 2x + cos(x) trên R là:',
        options: ['x² + sin(x) + C', 'x² - sin(x) + C', '2 + sin(x) + C', '2x² + sin(x) + C'],
        answerIndex: 0,
        explanation: '∫(2x + cos x)dx = x² + sin(x) + C.'
      },
      {
        id: 'mq3',
        question: 'Tích phân I = ∫(từ 0 đến 1) của (3x² + 1)dx có giá trị bằng:',
        options: ['1', '2', '3', '4'],
        answerIndex: 1,
        explanation: 'I = (x³ + x) thế cận từ 0 đến 1 = (1 + 1) - 0 = 2.'
      },
      {
        id: 'mq4',
        question: 'Số điểm cực trị của hàm số y = |x² - 4x + 3| là:',
        options: ['1', '2', '3', '4'],
        answerIndex: 2,
        explanation: 'Hàm g(x) = x² - 4x + 3 có 1 điểm cực trị (x = 2) và cắt trục hoành tại 2 nghiệm phân biệt (x = 1, x = 3) => |g(x)| có 1 + 2 = 3 điểm cực trị.'
      }
    ]
  }
];

function findAllExams() {
  const db = readDB();
  const baseExams = Array.isArray(db.mockExams) ? db.mockExams : [];
  const merged = [...baseExams];

  for (const extra of EXTRA_MOCK_EXAMS) {
    if (!merged.some(e => e.id === extra.id || e.slug === extra.slug)) {
      merged.push(extra);
    }
  }
  return merged;
}

function findExamByIdOrSlug(idOrSlug) {
  const key = String(idOrSlug || '').trim().toLowerCase();
  if (!key) return null;
  return (
    findAllExams().find(
      e => String(e.id).toLowerCase() === key || String(e.slug).toLowerCase() === key
    ) || null
  );
}

function findAllCoursesAndMemberships() {
  const db = readDB();
  return {
    courses: Array.isArray(db.courses) ? db.courses : [],
    memberships: Array.isArray(db.memberships) ? db.memberships : []
  };
}

// ==================== EMAIL FUNNEL LOGS ====================

function findEmailLogs({ email = null } = {}) {
  const db = readDB();
  let logs = Array.isArray(db.emailFunnelLogs) ? [...db.emailFunnelLogs] : [];
  if (email) {
    const norm = String(email).trim().toLowerCase();
    logs = logs.filter(l => String(l.email || '').toLowerCase() === norm);
  }
  logs.sort((a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0));
  return logs;
}

function addEmailLog({
  email,
  stage,
  stepNumber = 1,
  subject,
  preview = '',
  examId = null,
  scorePercent = null,
  recommendedCourseId = null
}) {
  const db = readDB();
  if (!Array.isArray(db.emailFunnelLogs)) db.emailFunnelLogs = [];

  const nextIndex = db.emailFunnelLogs.length + 1;
  const entry = {
    id: 'EF-' + String(nextIndex).padStart(3, '0'),
    email: String(email).trim().toLowerCase(),
    stage,
    stepNumber,
    subject,
    preview,
    examId,
    scorePercent,
    recommendedCourseId,
    sentAt: new Date().toISOString()
  };

  db.emailFunnelLogs.push(entry);
  writeDB(db);
  return entry;
}

// ==================== AFFILIATES ====================

function findAllAffiliates() {
  const db = readDB();
  return Array.isArray(db.affiliates) ? db.affiliates : [];
}

function findAffiliateByCode(refCode) {
  const clean = String(refCode || '').trim().toUpperCase();
  if (!clean) return null;
  return findAllAffiliates().find(a => String(a.refCode).toUpperCase() === clean) || null;
}

function incrementAffiliateClick(refCode) {
  const db = readDB();
  if (!Array.isArray(db.affiliates)) db.affiliates = [];
  const clean = String(refCode || '').trim().toUpperCase();
  const affiliate = db.affiliates.find(a => String(a.refCode).toUpperCase() === clean);
  if (!affiliate) return null;

  affiliate.clicks = (Number(affiliate.clicks) || 0) + 1;
  affiliate.lastClickAt = new Date().toISOString();
  writeDB(db);
  return affiliate;
}

function createAffiliate({ refCode, partnerName, commissionRate = 0.2 }) {
  const db = readDB();
  if (!Array.isArray(db.affiliates)) db.affiliates = [];

  const newAffiliate = {
    refCode: String(refCode).trim().toUpperCase(),
    partnerName: String(partnerName).trim(),
    clicks: 0,
    conversions: 0,
    commissionRate: Number(commissionRate) || 0.2,
    totalEarned: 0,
    createdAt: new Date().toISOString()
  };

  db.affiliates.push(newAffiliate);
  writeDB(db);
  return newAffiliate;
}

function findOrdersByRefCode(refCode = null) {
  const db = readDB();
  const orders = Array.isArray(db.orders) ? db.orders : [];
  if (refCode) {
    const clean = String(refCode).trim().toUpperCase();
    return orders.filter(o => String(o.refCode || '').toUpperCase() === clean);
  }
  return orders.filter(o => Boolean(o.refCode));
}

// ==================== EVENT LOGGING CHO PHỄU TIẾP THỊ ====================

function addEventLog({
  eventName,
  userId = null,
  courseId = null,
  orderId = null,
  amount = null,
  utmSource = 'direct',
  utmCampaign = null,
  refCode = null,
  deviceType = 'desktop',
  path = '/'
}) {
  const db = readDB();
  if (!Array.isArray(db.eventLogs)) db.eventLogs = [];
  const entry = {
    id: 'EVT-' + String(db.eventLogs.length + 1).padStart(5, '0'),
    eventName,
    userId,
    courseId,
    orderId,
    amount,
    utmSource,
    utmCampaign,
    refCode,
    deviceType,
    path,
    createdAt: new Date().toISOString()
  };
  db.eventLogs.push(entry);
  writeDB(db);
  return entry;
}

module.exports = {
  findAllExams,
  findExamByIdOrSlug,
  findAllCoursesAndMemberships,
  findEmailLogs,
  addEmailLog,
  findAllAffiliates,
  findAffiliateByCode,
  incrementAffiliateClick,
  createAffiliate,
  findOrdersByRefCode,
  addEventLog
};
