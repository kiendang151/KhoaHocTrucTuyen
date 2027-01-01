/**
 * src/repositories/analytics.repository.js — Tầng 4 (Repository)
 * Đọc dữ liệu thật từ data/db.json và chuẩn hóa/lọc theo tham số BI.
 */

const { readDB } = require('./db.repository');

const SOURCE_LABELS = {
  seo: 'SEO (Đề thi thử)',
  affiliate: 'Affiliate CTV',
  email_funnel: 'Email Funnel',
  direct: 'Direct',
  social_ads: 'Social Ads'
};

const SECURITY_GROUPS = {
  payment_error: {
    key: 'payment_error',
    label: 'Lỗi thanh toán (Toàn vẹn giá)',
    shortLabel: 'Lỗi thanh toán',
    types: ['PAYMENT_INTEGRITY_VIOLATION']
  },
  auth_anomaly: {
    key: 'auth_anomaly',
    label: 'Đăng nhập & Truy cập bất thường',
    shortLabel: 'Đăng nhập bất thường',
    types: [
      'LOGIN_FAILED',
      'INVALID_JWT',
      'MISSING_JWT',
      'FORBIDDEN_ADMIN_ACCESS',
      'UNAUTHORIZED_PROFILE_ACCESS',
      'UNAUTHORIZED_ORDER_ACTION'
    ]
  },
  device_conflict_409: {
    key: 'device_conflict_409',
    label: 'Xung đột đa thiết bị (409)',
    shortLabel: 'Đa thiết bị 409',
    types: ['CONCURRENT_DEVICE_BLOCKED', 'CONCURRENT_DEVICE_KICKED', 'SESSION_REVOKED']
  },
  signed_url_403: {
    key: 'signed_url_403',
    label: 'Giả mạo / Hết hạn Signed URL & PDF (403)',
    shortLabel: 'Signed URL/PDF 403',
    types: ['SIGNED_URL_TAMPERED', 'SIGNED_URL_EXPIRED', 'VIDEO_ACCESS_DENIED', 'PDF_ACCESS_DENIED']
  },
  abnormal_cancel: {
    key: 'abnormal_cancel',
    label: 'Đơn hủy bất thường & Click ảo',
    shortLabel: 'Hủy đơn & Click ảo',
    types: ['ABNORMAL_ORDER_CANCELLATION', 'ORDER_CANCELLED', 'AFFILIATE_CLICK_FRAUD']
  }
};

function classifySecurityType(type) {
  for (const group of Object.values(SECURITY_GROUPS)) {
    if (group.types.includes(type)) return group.key;
  }
  return 'auth_anomaly';
}

function getSourceLabel(source) {
  return SOURCE_LABELS[source] || source || 'Direct';
}

function parseDateBoundary(dateStr, isEnd = false) {
  if (!dateStr) return null;
  const clean = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return new Date(`${clean}T${isEnd ? '23:59:59.999' : '00:00:00.000'}Z`);
  }
  const d = new Date(clean);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isInDateRange(isoStr, { fromDate, toDate, month }) {
  if (!isoStr) return false;
  if (month && !String(isoStr).startsWith(month)) return false;
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return false;
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

function getSnapshot() {
  const db = readDB();
  const users = Array.isArray(db.users) ? db.users : [];
  const courses = Array.isArray(db.courses) ? db.courses : [];
  const memberships = Array.isArray(db.memberships) ? db.memberships : [];
  const orders = Array.isArray(db.orders) ? db.orders : [];
  const certificates = Array.isArray(db.certificates) ? db.certificates : [];
  const affiliates = Array.isArray(db.affiliates) ? db.affiliates : [];
  const eventLogs = Array.isArray(db.eventLogs) ? db.eventLogs : [];
  const securityLogs = Array.isArray(db.securityLogs) ? db.securityLogs : [];
  const emailFunnelLogs = Array.isArray(db.emailFunnelLogs) ? db.emailFunnelLogs : [];
  const mockExams = Array.isArray(db.mockExams) ? db.mockExams : [];
  const progress = db.progress && typeof db.progress === 'object' ? db.progress : {};

  const userMap = new Map(users.map(u => [u.id, u]));
  const courseMap = new Map(courses.map(c => [c.id, c]));
  const membershipMap = new Map(memberships.map(m => [m.id, m]));

  // Chuẩn hóa đơn hàng (đảm bảo luôn có category, productType, utmSource, itemName kể cả đơn mới tạo từ order.service)
  const enrichedOrders = orders.map(ord => {
    const user = userMap.get(ord.userId);
    const course = ord.type === 'course' ? courseMap.get(ord.itemId) : null;
    const plan = ord.type !== 'course' ? membershipMap.get(ord.type) : null;

    const category =
      ord.category ||
      (ord.type === 'course' ? (course ? course.category : 'Khác') : 'Gói thành viên');
    const productType =
      ord.productType ||
      (ord.type === 'course' ? (course && course.productType ? course.productType : 'course') : 'membership');
    const itemName =
      ord.itemName ||
      (course ? course.title : plan ? plan.name : ord.itemId);
    const utmSource =
      ord.utmSource || (ord.refCode ? 'affiliate' : user && user.source ? user.source : 'direct');

    return {
      ...ord,
      category,
      productType,
      itemName,
      utmSource,
      userName: user ? user.name : ord.userId,
      userEmail: user ? user.email : ''
    };
  });

  // Gắn ánh xạ thiết bị phổ biến nhất của từng order/user từ eventLogs (để hỗ trợ lọc theo deviceType)
  const orderDeviceMap = new Map();
  const userDeviceMap = new Map();
  for (const evt of eventLogs) {
    if (evt.orderId && evt.deviceType) orderDeviceMap.set(evt.orderId, evt.deviceType);
    if (evt.userId && evt.deviceType && !userDeviceMap.has(evt.userId)) {
      userDeviceMap.set(evt.userId, evt.deviceType);
    }
  }

  for (const ord of enrichedOrders) {
    ord.deviceType = ord.deviceType || orderDeviceMap.get(ord.id) || userDeviceMap.get(ord.userId) || 'desktop';
  }

  const enrichedEvents = eventLogs.map(evt => {
    const course = evt.courseId ? courseMap.get(evt.courseId) : null;
    return {
      ...evt,
      utmSource: evt.utmSource || 'direct',
      deviceType: evt.deviceType || 'desktop',
      category: course ? course.category : null
    };
  });

  const enrichedSecurityLogs = securityLogs.map(log => {
    const user = log.userId ? userMap.get(log.userId) : null;
    return {
      ...log,
      group: classifySecurityType(log.type),
      utmSource: user && user.source ? user.source : 'direct',
      deviceType: (log.userId && userDeviceMap.get(log.userId)) || 'desktop',
      userName: user ? user.name : log.email || 'Khách vãng lai'
    };
  });

  return {
    users,
    students: users.filter(u => u.role !== 'admin'),
    courses,
    memberships,
    orders: enrichedOrders,
    certificates,
    affiliates,
    eventLogs: enrichedEvents,
    securityLogs: enrichedSecurityLogs,
    emailFunnelLogs,
    mockExams,
    progress,
    userMap,
    courseMap
  };
}

function getFilteredData(filters = {}) {
  const snapshot = getSnapshot();
  const fromDate = parseDateBoundary(filters.from, false);
  const toDate = parseDateBoundary(filters.to, true);
  const month = filters.month && /^\d{4}-\d{2}$/.test(filters.month) ? filters.month : null;
  const category = filters.category && filters.category !== 'all' ? filters.category : null;
  const source = filters.source && filters.source !== 'all' ? filters.source : null;
  const deviceType = filters.deviceType && filters.deviceType !== 'all' ? filters.deviceType : null;

  const dateFilter = { fromDate, toDate, month };

  const orders = snapshot.orders.filter(ord => {
    if (!isInDateRange(ord.createdAt, dateFilter)) return false;
    if (category && ord.category !== category) return false;
    if (source && ord.utmSource !== source) return false;
    if (deviceType && ord.deviceType !== deviceType) return false;
    return true;
  });

  // Lọc học viên theo thời gian đăng ký, nguồn, thiết bị (và nếu lọc category thì giữ học viên có đơn/tiến độ trong danh mục đó)
  const categoryCourseIds = category
    ? new Set(snapshot.courses.filter(c => c.category === category).map(c => c.id))
    : null;
  const orderUserIds = new Set(orders.map(o => o.userId));

  const students = snapshot.students.filter(u => {
    if (!isInDateRange(u.createdAt, dateFilter)) return false;
    if (source && (u.source || 'direct') !== source) return false;
    if (deviceType) {
      const userOrders = orders.some(o => o.userId === u.id);
      const userEvents = snapshot.eventLogs.some(e => e.userId === u.id && e.deviceType === deviceType);
      if (!userOrders && !userEvents) return false;
    }
    if (category) {
      if (orderUserIds.has(u.id)) return true;
      if (category === 'Gói thành viên') {
        return u.membership === 'monthly' || u.membership === 'yearly';
      }
      const uProg = snapshot.progress[u.id] || {};
      const hasProgInCat = Object.keys(uProg).some(cid => categoryCourseIds.has(cid));
      const hasCourseInCat = (u.purchasedCourses || []).some(cid => categoryCourseIds.has(cid));
      return hasProgInCat || hasCourseInCat;
    }
    return true;
  });

  const eventLogs = snapshot.eventLogs.filter(evt => {
    if (!isInDateRange(evt.createdAt, dateFilter)) return false;
    if (source && evt.utmSource !== source) return false;
    if (deviceType && evt.deviceType !== deviceType) return false;
    if (category) {
      if (category === 'Gói thành viên') return evt.courseId === null;
      return evt.category === category;
    }
    return true;
  });

  const securityLogs = snapshot.securityLogs.filter(log => {
    if (!isInDateRange(log.createdAt, dateFilter)) return false;
    if (source && log.utmSource !== source) return false;
    if (deviceType && log.deviceType !== deviceType) return false;
    return true;
  });

  const certificates = snapshot.certificates.filter(cert => {
    if (!isInDateRange(cert.issuedAt, dateFilter)) return false;
    const u = snapshot.userMap.get(cert.userId);
    const c = snapshot.courseMap.get(cert.courseId);
    if (source && (!u || (u.source || 'direct') !== source)) return false;
    if (category && category !== 'Gói thành viên' && (!c || c.category !== category)) return false;
    return true;
  });

  return {
    snapshot,
    filtered: { orders, students, eventLogs, securityLogs, certificates },
    normalizedFilters: {
      from: filters.from || null,
      to: filters.to || null,
      month,
      category,
      source,
      deviceType
    }
  };
}

module.exports = {
  SOURCE_LABELS,
  SECURITY_GROUPS,
  classifySecurityType,
  getSourceLabel,
  getSnapshot,
  getFilteredData
};
