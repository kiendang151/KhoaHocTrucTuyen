/**
 * src/routes/analytics.routes.js — Tầng 1 (Routes)
 * Định tuyến các API Dashboard BI của Thành viên 3.
 */

const analyticsController = require('../controllers/analytics.controller');

async function handleAnalyticsRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/analytics' && req.method === 'GET') {
    await analyticsController.getAnalytics(req, res, parsedUrl);
    return true;
  }

  if (pathname === '/api/analytics/drilldown' && req.method === 'GET') {
    await analyticsController.getDrilldown(req, res, parsedUrl);
    return true;
  }

  if (pathname === '/api/analytics/summary' && req.method === 'GET') {
    await analyticsController.getSummary(req, res, parsedUrl);
    return true;
  }

  return false;
}

module.exports = handleAnalyticsRoutes;
