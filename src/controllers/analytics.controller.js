/**
 * src/controllers/analytics.controller.js — Tầng 2 (Controller)
 * Tiếp nhận query params bộ lọc động, gọi analyticsService và trả JSON.
 */

const analyticsService = require('../services/analytics.service');
const { sendJSON } = require('../utils/http');

function extractCommonFilters(searchParams) {
  return {
    from: searchParams.get('from') || null,
    to: searchParams.get('to') || null,
    month: searchParams.get('month') || null,
    category: searchParams.get('category') || null,
    source: searchParams.get('source') || searchParams.get('utmSource') || searchParams.get('utm_source') || null,
    deviceType: searchParams.get('deviceType') || searchParams.get('device_type') || null
  };
}

async function getAnalytics(req, res, parsedUrl) {
  const filters = extractCommonFilters(parsedUrl.searchParams);
  const data = analyticsService.getDashboardData(filters);
  return sendJSON(res, 200, data);
}

async function getDrilldown(req, res, parsedUrl) {
  const filters = extractCommonFilters(parsedUrl.searchParams);
  const drillType = parsedUrl.searchParams.get('drillType') || parsedUrl.searchParams.get('type') || 'month';
  const value = parsedUrl.searchParams.get('value') || '';
  const limit = parsedUrl.searchParams.get('limit') || 60;

  const data = analyticsService.getDrilldownData({
    ...filters,
    drillType,
    value,
    limit
  });
  return sendJSON(res, 200, data);
}

async function getSummary(req, res) {
  const summary = analyticsService.getDatasetSummary();
  return sendJSON(res, 200, summary);
}

module.exports = {
  getAnalytics,
  getDrilldown,
  getSummary
};
