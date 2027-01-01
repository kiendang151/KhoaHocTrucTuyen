const marketingService = require('../services/marketing.service');
const { parseBody, sendJSON } = require('../utils/http');
const { getClientIp } = require('../utils/security');

// ==================== MOCK EXAMS & GỢI Ý KHÓA HỌC ====================

async function listExams(req, res) {
  const exams = marketingService.listExams();
  return sendJSON(res, 200, { exams });
}

async function getExamDetail(req, res, idOrSlug) {
  const exam = marketingService.getExamDetail(idOrSlug);
  return sendJSON(res, 200, { exam });
}

async function submitExam(req, res, idOrSlug) {
  const body = await parseBody(req);
  const result = marketingService.submitExam(idOrSlug, body);
  return sendJSON(res, 200, result);
}

// ==================== PHỄU EMAIL NUÔI DƯỠNG 3 BƯỚC ====================

async function getEmailFunnel(req, res, parsedUrl) {
  const email = parsedUrl.searchParams.get('email');
  const data = marketingService.getEmailFunnelOverview({ email });
  return sendJSON(res, 200, data);
}

async function subscribeEmailFunnel(req, res) {
  const body = await parseBody(req);
  const data = marketingService.subscribeEmailFunnel(body);
  return sendJSON(res, 201, data);
}

async function advanceEmailFunnel(req, res) {
  const body = await parseBody(req);
  const data = marketingService.advanceEmailFunnelStep(body);
  return sendJSON(res, 201, data);
}

// ==================== AFFILIATE MARKETING ====================

async function getAffiliates(req, res, parsedUrl) {
  const refCode = parsedUrl.searchParams.get('refCode');
  const data = marketingService.getAffiliateDashboard({ refCode });
  return sendJSON(res, 200, data);
}

async function trackAffiliateClick(req, res) {
  const body = await parseBody(req);
  const data = marketingService.trackAffiliateClick(body, {
    ip: getClientIp(req),
    userAgent: (req.headers && req.headers['user-agent']) || ''
  });
  return sendJSON(res, 200, data);
}

async function registerAffiliate(req, res) {
  const body = await parseBody(req);
  const affiliate = marketingService.registerAffiliate(body);
  return sendJSON(res, 201, { affiliate });
}

module.exports = {
  listExams,
  getExamDetail,
  submitExam,
  getEmailFunnel,
  subscribeEmailFunnel,
  advanceEmailFunnel,
  getAffiliates,
  trackAffiliateClick,
  registerAffiliate
};
