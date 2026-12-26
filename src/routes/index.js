const { sendJSON } = require('../utils/http');
const handleAuthRoutes = require('./auth.routes');
const handleCourseRoutes = require('./course.routes');
const handleOrderRoutes = require('./order.routes');
const handleVideoRoutes = require('./video.routes');
const handleCertificateRoutes = require('./certificate.routes');

// Danh sách các module route (Thành viên 2 & 3 chỉ cần tạo file route riêng và thêm vào mảng này)
const routeHandlers = [
  handleAuthRoutes,
  handleCourseRoutes,
  handleOrderRoutes,
  handleVideoRoutes,
  handleCertificateRoutes
  // TODO (Thành viên 2): thêm handleMarketingRoutes (mock-exams, email-funnel, affiliate)
  // TODO (Thành viên 3): thêm handleAnalyticsRoutes (dashboard analytics)
];

async function handleApiRoutes(req, res, parsedUrl) {
  if (parsedUrl.pathname === '/api/health' && req.method === 'GET') {
    sendJSON(res, 200, { status: 'ok', architecture: '4-layer', timestamp: new Date().toISOString() });
    return true;
  }

  for (const handler of routeHandlers) {
    const handled = await handler(req, res, parsedUrl);
    if (handled) return true;
  }

  if (parsedUrl.pathname.startsWith('/api/')) {
    sendJSON(res, 404, { error: `API không tồn tại: ${req.method} ${parsedUrl.pathname}` });
    return true;
  }

  return false;
}

module.exports = handleApiRoutes;
