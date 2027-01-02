const orderService = require('../services/order.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON } = require('../utils/http');
const { getClientIp, requireAuth } = require('../utils/security');

function detectDeviceType(req) {
  const ua = String((req.headers && req.headers['user-agent']) || '').toLowerCase();
  if (/tablet|ipad/.test(ua)) return 'tablet';
  if (/mobile|android|iphone/.test(ua)) return 'mobile';
  return 'desktop';
}

async function createOrder(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const body = await parseBody(req);
  const result = orderService.createOrder(body, authPayload, {
    ip: getClientIp(req),
    deviceType: detectDeviceType(req)
  });
  return sendJSON(res, 201, result);
}

async function confirmOrder(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const match = parsedUrl.pathname.match(/^\/api\/orders\/([^/]+)\/confirm$/);
  const orderId = match ? decodeURIComponent(match[1]) : '';
  const result = orderService.confirmOrder(orderId, authPayload, {
    ip: getClientIp(req),
    deviceType: detectDeviceType(req)
  });
  return sendJSON(res, 200, result);
}

async function cancelOrder(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const match = parsedUrl.pathname.match(/^\/api\/orders\/([^/]+)\/cancel$/);
  const orderId = match ? decodeURIComponent(match[1]) : '';
  const body = await parseBody(req);
  const result = orderService.cancelOrder(orderId, body.reason, authPayload, {
    ip: getClientIp(req)
  });
  return sendJSON(res, 200, result);
}

async function listOrders(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const requestedUserId = parsedUrl.searchParams.get('userId');
  const status = parsedUrl.searchParams.get('status');
  const orders = orderService.listOrders({ requestedUserId, status }, authPayload);
  return sendJSON(res, 200, { orders });
}

async function listVouchers(req, res) {
  return sendJSON(res, 200, { vouchers: orderService.listVouchers() });
}

async function previewVoucher(req, res) {
  const body = await parseBody(req);
  const result = orderService.previewVoucher(body);
  return sendJSON(res, 200, result);
}

module.exports = {
  createOrder,
  confirmOrder,
  cancelOrder,
  listOrders,
  listVouchers,
  previewVoucher
};
