const { sendJSON } = require('../utils/http');
const dbRepo = require('../repositories/db.repository');
const handleAuthRoutes = require('./auth.routes');
const handleCourseRoutes = require('./course.routes');
const handleOrderRoutes = require('./order.routes');
const handleEventRoutes = require('./event.routes');
const handleAdminRoutes = require('./admin.routes');
const handleVideoRoutes = require('./video.routes');
const handleCertificateRoutes = require('./certificate.routes');
const handleMarketingRoutes = require('./marketing.routes');
const handleAnalyticsRoutes = require('./analytics.routes');

const routeHandlers = [
  handleAuthRoutes,
  handleCourseRoutes,
  handleOrderRoutes,
  handleEventRoutes,
  handleAdminRoutes,
  handleVideoRoutes,
  handleCertificateRoutes,
  handleMarketingRoutes,
  handleAnalyticsRoutes
];

async function handleApiRoutes(req, res, parsedUrl) {
  if (parsedUrl.pathname === '/api/health' && req.method === 'GET') {
    sendJSON(res, 200, {
      status: 'ok',
      architecture: '4-layer',
      stage: 'integrated',
      dbEngine: dbRepo.getStorageEngine(),
      timestamp: new Date().toISOString()
    });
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