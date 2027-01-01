const { readDB, writeDB } = require('./db.repository');
const { IELTS_PLACEMENT_EXAMS } = require('../utils/placement-exams');

function findAllExams() {
  const db = readDB();
  const baseExams = Array.isArray(db.mockExams) ? db.mockExams : [];
  const expectedIds = new Set(IELTS_PLACEMENT_EXAMS.map(e => e.id));
  const isUpToDate =
    baseExams.length === IELTS_PLACEMENT_EXAMS.length &&
    baseExams.every(e => e && expectedIds.has(e.id) && Array.isArray(e.questions) && e.questions.length >= 8);

  if (!isUpToDate) {
    db.mockExams = JSON.parse(JSON.stringify(IELTS_PLACEMENT_EXAMS));
    writeDB(db);
    return db.mockExams;
  }
  return baseExams;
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
