const adminService = require('../services/admin.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON } = require('../utils/http');
const { getClientIp, requireAdmin } = require('../utils/security');

async function createCourse(req, res, parsedUrl) {
  const admin = requireAdmin(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const body = await parseBody(req);
  const course = adminService.createCourse(body, admin, { ip: getClientIp(req) });
  return sendJSON(res, 201, { course });
}

async function updateCourse(req, res, parsedUrl) {
  const admin = requireAdmin(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const courseId = decodeURIComponent(parsedUrl.pathname.replace('/api/admin/courses/', '').trim());
  const body = await parseBody(req);
  const course = adminService.updateCourse(courseId, body, admin, { ip: getClientIp(req) });
  return sendJSON(res, 200, { course });
}

async function deleteCourse(req, res, parsedUrl) {
  const admin = requireAdmin(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const courseId = decodeURIComponent(parsedUrl.pathname.replace('/api/admin/courses/', '').trim());
  const removed = adminService.deleteCourse(courseId, admin, { ip: getClientIp(req) });
  return sendJSON(res, 200, { deleted: true, course: removed });
}

async function listOrders(req, res, parsedUrl) {
  requireAdmin(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const orders = adminService.listAllOrders({
    status: parsedUrl.searchParams.get('status'),
    userId: parsedUrl.searchParams.get('userId')
  });
  return sendJSON(res, 200, { total: orders.length, orders });
}

async function changeOrderStatus(req, res, parsedUrl) {
  const admin = requireAdmin(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const match = parsedUrl.pathname.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
  const orderId = match ? decodeURIComponent(match[1]) : '';
  const body = await parseBody(req);
  const order = adminService.changeOrderStatus(orderId, body.status, admin, { ip: getClientIp(req) });
  return sendJSON(res, 200, { order });
}

async function getSecurityLogs(req, res, parsedUrl) {
  requireAdmin(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const data = adminService.getSecurityLogs({
    type: parsedUrl.searchParams.get('type'),
    severity: parsedUrl.searchParams.get('severity'),
    limit: parsedUrl.searchParams.get('limit') || 100
  });
  return sendJSON(res, 200, data);
}

module.exports = {
  createCourse,
  updateCourse,
  deleteCourse,
  listOrders,
  changeOrderStatus,
  getSecurityLogs
};
