const crypto = require('crypto');
const userRepo = require('../repositories/user.repository');
const courseRepo = require('../repositories/course.repository');
const orderRepo = require('../repositories/order.repository');
const securityRepo = require('../repositories/security.repository');
const eventRepo = require('../repositories/event.repository');
const { sanitizeUser } = require('./auth.service');
const { sanitizeText } = require('../utils/security');
const { AppError } = require('../utils/http');

const PAYMENT_HMAC_SECRET = process.env.PAYMENT_HMAC_SECRET || 'eduprep-payment-integrity-2026';
const VIETQR_BANK_ID = process.env.VIETQR_BANK_ID || 'MB';
const VIETQR_ACCOUNT_NO = process.env.VIETQR_ACCOUNT_NO || '0388123456';
const VIETQR_ACCOUNT_NAME = process.env.VIETQR_ACCOUNT_NAME || 'EDUPREP VN';

function computeOrderIntegrityHash({ id, userId, type, itemId, amount }) {
  const payload = `${id}:${userId}:${type}:${itemId}:${amount}`;
  return crypto.createHmac('sha256', PAYMENT_HMAC_SECRET).update(payload).digest('hex');
}

function verifyOrderIntegrity(order) {
  if (!order || !order.integrityHash) return true; // Tương thích ngược với đơn seed cũ
  const expected = computeOrderIntegrityHash(order);
  const bufA = Buffer.from(order.integrityHash, 'utf-8');
  const bufB = Buffer.from(expected, 'utf-8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function buildVietQR({ orderId, amount }) {
  const transferContent = `EDUPREP ${orderId}`;
  const vietqrUrl =
    `https://img.vietqr.io/image/${VIETQR_BANK_ID}-${VIETQR_ACCOUNT_NO}-compact2.png` +
    `?amount=${encodeURIComponent(amount)}` +
    `&addInfo=${encodeURIComponent(transferContent)}` +
    `&accountName=${encodeURIComponent(VIETQR_ACCOUNT_NAME)}`;

  return {
    bankId: VIETQR_BANK_ID,
    accountNo: VIETQR_ACCOUNT_NO,
    accountName: VIETQR_ACCOUNT_NAME,
    amount,
    transferContent,
    vietqrUrl
  };
}

function createOrder({ type, itemId, refCode, clientAmount, utmSource }, authPayload, context = {}) {
  if (!type) {
    throw new AppError(400, 'Thiếu loại đơn hàng (type: course | monthly | yearly).');
  }

  const userId = authPayload.sub;
  const user = userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'Người dùng không tồn tại.');
  }

  let serverAmount = 0;
  let resolvedItemId = itemId;
  let itemName = '';
  let resolvedCycle = 'one_time';

  if (type === 'monthly' || type === 'yearly') {
    const plan = courseRepo.findMembershipById(type);
    if (!plan) {
      throw new AppError(400, 'Gói thành viên Pro không tồn tại.');
    }
    serverAmount = Number(plan.price) || 0;
    resolvedItemId = plan.id;
    itemName = plan.name;
    resolvedCycle = type;
  } else if (type === 'course') {
    const course = courseRepo.findCourseById(itemId);
    if (!course) {
      throw new AppError(400, 'Khóa học không tồn tại.');
    }
    serverAmount = Number(course.price) || 0;
    itemName = course.title;
    resolvedCycle = 'one_time';
  } else {
    throw new AppError(400, 'Loại đơn hàng không hợp lệ (chỉ nhận course, monthly, yearly).');
  }

  // Kiểm tra tính toàn vẹn dữ liệu thanh toán (chống giả mạo số tiền từ client)
  if (clientAmount !== undefined && Number(clientAmount) !== serverAmount) {
    securityRepo.addLog({
      type: 'PAYMENT_INTEGRITY_VIOLATION',
      severity: 'high',
      userId,
      email: user.email,
      ip: context.ip,
      path: '/api/orders',
      detail: `Client gửi số tiền ${clientAmount} khác giá hệ thống ${serverAmount} cho ${type}:${resolvedItemId}.`
    });
    throw new AppError(
      400,
      'Dữ liệu số tiền thanh toán không khớp với hệ thống (vi phạm toàn vẹn thanh toán).',
      'PAYMENT_INTEGRITY_VIOLATION'
    );
  }

  const orderId = orderRepo.nextOrderId();
  const vietqr = buildVietQR({ orderId, amount: serverAmount });
  const cleanRefCode = refCode ? sanitizeText(refCode) : null;

  const orderBase = {
    id: orderId,
    userId,
    type,
    billingCycle: resolvedCycle,
    itemId: resolvedItemId,
    itemName,
    amount: serverAmount,
    status: 'pending', // 'pending' | 'paid' | 'cancelled'
    paymentMethod: 'vietqr',
    refCode: cleanRefCode,
    vietqr,
    createdAt: new Date().toISOString()
  };

  const order = orderRepo.createPendingOrder({
    ...orderBase,
    integrityHash: computeOrderIntegrityHash(orderBase)
  });

  eventRepo.addEvent({
    eventName: 'begin_checkout',
    userId,
    courseId: type === 'course' ? resolvedItemId : null,
    orderId: order.id,
    amount: serverAmount,
    utmSource: sanitizeText(utmSource) || (cleanRefCode ? 'affiliate' : user.source || 'direct'),
    refCode: cleanRefCode,
    deviceType: context.deviceType || 'desktop',
    path: '/api/orders'
  });

  return { order, vietqr };
}

function confirmOrder(orderId, authPayload, context = {}) {
  const existing = orderRepo.findById(orderId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.');
  }

  if (authPayload.role !== 'admin' && existing.userId !== authPayload.sub) {
    securityRepo.addLog({
      type: 'UNAUTHORIZED_ORDER_ACTION',
      severity: 'high',
      userId: authPayload.sub,
      email: authPayload.email,
      ip: context.ip,
      path: `/api/orders/${orderId}/confirm`,
      detail: `Tài khoản ${authPayload.sub} cố xác nhận đơn hàng ${orderId} của ${existing.userId}.`
    });
    throw new AppError(403, 'Bạn không có quyền xác nhận đơn hàng này.', 'FORBIDDEN');
  }

  if (existing.status === 'cancelled') {
    throw new AppError(400, 'Không thể xác nhận đơn hàng đã bị hủy.');
  }

  if (!verifyOrderIntegrity(existing)) {
    securityRepo.addLog({
      type: 'PAYMENT_INTEGRITY_VIOLATION',
      severity: 'high',
      userId: authPayload.sub,
      email: authPayload.email,
      ip: context.ip,
      path: `/api/orders/${orderId}/confirm`,
      detail: `Chữ ký toàn vẹn integrityHash của đơn hàng ${orderId} không khớp!`
    });
    throw new AppError(400, 'Đơn hàng có dấu hiệu bị chỉnh sửa dữ liệu thanh toán!', 'PAYMENT_INTEGRITY_VIOLATION');
  }

  const result = orderRepo.markOrderPaidAndGrantAccess(orderId);
  if (result.newlyPaid) {
    eventRepo.addEvent({
      eventName: 'purchase',
      userId: result.order.userId,
      courseId: result.order.type === 'course' ? result.order.itemId : null,
      orderId: result.order.id,
      amount: result.order.amount,
      utmSource: result.order.refCode ? 'affiliate' : result.user.source || 'direct',
      refCode: result.order.refCode,
      deviceType: context.deviceType || 'desktop',
      path: `/api/orders/${orderId}/confirm`
    });
  }

  return {
    order: result.order,
    user: sanitizeUser(result.user)
  };
}

function cancelOrder(orderId, reason, authPayload, context = {}) {
  const existing = orderRepo.findById(orderId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.');
  }

  if (authPayload.role !== 'admin' && existing.userId !== authPayload.sub) {
    throw new AppError(403, 'Bạn không có quyền hủy đơn hàng này.', 'FORBIDDEN');
  }

  if (existing.status === 'paid') {
    throw new AppError(400, 'Không thể hủy đơn hàng đã thanh toán thành công.');
  }

  const cleanReason = sanitizeText(reason) || 'Người dùng tự hủy';
  const cancelledOrder = orderRepo.updateOrderStatus(orderId, 'cancelled', cleanReason);
  const cancelledCount = orderRepo.countCancelledByUser(existing.userId);

  securityRepo.addLog({
    type: cancelledCount >= 2 ? 'ABNORMAL_ORDER_CANCELLATION' : 'ORDER_CANCELLED',
    severity: cancelledCount >= 2 ? 'high' : 'low',
    userId: authPayload.sub,
    email: authPayload.email,
    ip: context.ip,
    path: `/api/orders/${orderId}/cancel`,
    detail: `Hủy đơn ${orderId} (lý do: ${cleanReason}). Tổng đơn hủy của user: ${cancelledCount}.`
  });

  return { order: cancelledOrder };
}

function listOrders({ requestedUserId, status }, authPayload) {
  const effectiveUserId = authPayload.role === 'admin' ? requestedUserId || null : authPayload.sub;
  return orderRepo.findAll({ userId: effectiveUserId, status: status || null });
}

module.exports = {
  createOrder,
  confirmOrder,
  cancelOrder,
  listOrders
};
