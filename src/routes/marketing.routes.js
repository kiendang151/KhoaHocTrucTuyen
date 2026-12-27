const marketingController = require('../controllers/marketing.controller');

async function handleMarketingRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  // 1. Đề thi thử SEO & Gợi ý khóa học theo điểm
  if (pathname === '/api/marketing/exams' && req.method === 'GET') {
    await marketingController.listExams(req, res);
    return true;
  }

  const submitMatch = pathname.match(/^\/api\/marketing\/exams\/([^/]+)\/submit$/);
  if (submitMatch && req.method === 'POST') {
    await marketingController.submitExam(req, res, decodeURIComponent(submitMatch[1]));
    return true;
  }

  const examDetailMatch = pathname.match(/^\/api\/marketing\/exams\/([^/]+)$/);
  if (examDetailMatch && req.method === 'GET') {
    await marketingController.getExamDetail(req, res, decodeURIComponent(examDetailMatch[1]));
    return true;
  }

  // 2. Phễu Email nuôi dưỡng 3 bước
  if (pathname === '/api/marketing/email-funnel' && req.method === 'GET') {
    await marketingController.getEmailFunnel(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/marketing/email-funnel/subscribe' && req.method === 'POST') {
    await marketingController.subscribeEmailFunnel(req, res);
    return true;
  }
  if (pathname === '/api/marketing/email-funnel/advance' && req.method === 'POST') {
    await marketingController.advanceEmailFunnel(req, res);
    return true;
  }

  // 3. Tiếp thị liên kết Affiliate
  if (pathname === '/api/marketing/affiliates' && req.method === 'GET') {
    await marketingController.getAffiliates(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/marketing/affiliates/click' && req.method === 'POST') {
    await marketingController.trackAffiliateClick(req, res);
    return true;
  }
  if (pathname === '/api/marketing/affiliates/register' && req.method === 'POST') {
    await marketingController.registerAffiliate(req, res);
    return true;
  }

  return false;
}

module.exports = handleMarketingRoutes;
