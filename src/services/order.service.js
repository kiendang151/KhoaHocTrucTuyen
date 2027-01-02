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

const VOUCHERS = {
  HOCBONG20: {
    code: 'HOCBONG20',
    title: 'Học bổng Phễu Email Bước 3 (Giảm 20%)',
    discountType: 'percent',
    discountValue: 20,
    minOrderAmount: 0
  },
  IELTS10: {
    code: 'IELTS10',
    title: 'Ưu đãi Học viên mới (Giảm 10%)',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 0
  },
  CHAOHE500K: {
    code: 'CHAOHE500K',
    title: 'Giảm thẳng 500.000đ cho đơn từ 2.500.000đ',
    discountType: 'fixed',
    discountValue: 500000,
    minOrderAmount: 2500000
  }
};

function listVouchers() {
  return Object.values(VOUCHERS);
}

function calculateVoucherDiscount(voucherCode, originalAmount, { cartTotalAmount = null } = {}) {
  const cleanCode = sanitizeText(voucherCode || '').toUpperCase();
  if (!cleanCode) {
    return {
      voucher: null,
      voucherCode: null,
      originalAmount,
      discountAmount: 0,
      finalAmount: originalAmount
    };
  }

  const voucher = VOUCHERS[cleanCode];
  if (!voucher) {
    throw new AppError(
      400,
      `Mã giảm giá "${cleanCode}" không tồn tại hoặc đã hết hạn.`,
      'INVALID_VOUCHER'
    );
  }

  const effectiveTotal =
    cartTotalAmount !== null && cartTotalAmount !== undefined && Number(cartTotalAmount) > 0
      ? Number(cartTotalAmount)
      : originalAmount;

  if (effectiveTotal < voucher.minOrderAmount) {
    throw new AppError(
      400,
      `Mã ${cleanCode} chỉ áp dụng cho đơn từ ${voucher.minOrderAmount.toLocaleString('vi-VN')}đ trở lên.`,
      'VOUCHER_MIN_ORDER_NOT_MET'
    );
  }

  let discountAmount = 0;
  if (voucher.discountType === 'percent') {
    discountAmount = Math.round((originalAmount * voucher.discountValue) / 100);
  } else if (voucher.discountType === 'fixed') {
    if (effectiveTotal > originalAmount) {
      discountAmount = Math.min(
        originalAmount,
        Math.round((voucher.discountValue * originalAmount) / effectiveTotal)
      );
    } else {
      discountAmount = Math.min(originalAmount, voucher.discountValue);
    }
  }

  const finalAmount = Math.max(0, originalAmount - discountAmount);
  return {
    voucher,
    voucherCode: cleanCode,
    originalAmount,
    discountAmount,
    finalAmount
  };
}

function resolveCatalogItem(type, itemId) {
  if (type === 'monthly' || type === 'yearly') {
    const plan = courseRepo.findMembershipById(type);
    if (!plan) {
      throw new AppError(400, 'Gói thành viên Pro không tồn tại.');
    }
    return {
      serverAmount: Number(plan.price) || 0,
      resolvedItemId: plan.id,
      itemName: plan.name,
      resolvedCycle: type
    };
  }
  if (type === 'course') {
    const course = courseRepo.findCourseById(itemId);
    if (!course) {
      throw new AppError(400, 'Khóa học không tồn tại.');
    }
    return {
      serverAmount: Number(course.price) || 0,
      resolvedItemId: itemId,
      itemName: course.title,
      category: course.category || 'Khóa học IELTS',
      productType: 'course',
      resolvedCycle: 'one_time'
    };
  }
  if (type === 'material') {
    const material = courseRepo.findMaterialById(itemId);
    if (!material) {
      throw new AppError(400, 'Tài liệu ôn thi không tồn tại.');
    }
    return {
      serverAmount: Number(material.price) || 0,
      resolvedItemId: material.id,
      itemName: material.title,
      category: material.category || 'Tài liệu IELTS',
      productType: 'material',
      resolvedCycle: 'one_time'
    };
  }
  throw new AppError(400, 'Loại đơn hàng không hợp lệ (chỉ nhận course, material, monthly, yearly).');
}

function previewVoucher({ voucherCode, items = [] }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError(400, 'Giỏ hàng đang trống, không thể áp dụng mã giảm giá.');
  }

  const resolvedItems = items.map(it => {
    const info = resolveCatalogItem(it.type, it.itemId);
    return {
      type: it.type,
      itemId: info.resolvedItemId,
      itemName: info.itemName,
      originalAmount: info.serverAmount
    };
  });

  const originalTotal = resolvedItems.reduce((sum, it) => sum + it.originalAmount, 0);
  const pricedItems = resolvedItems.map(it => {
    const pricing = calculateVoucherDiscount(voucherCode, it.originalAmount, {
      cartTotalAmount: originalTotal
    });
    return {
      ...it,
      discountAmount: pricing.discountAmount,
      finalAmount: pricing.finalAmount
    };
  });

  const totalDiscount = pricedItems.reduce((sum, it) => sum + it.discountAmount, 0);
  const finalTotal = Math.max(0, originalTotal - totalDiscount);
  const cleanCode = sanitizeText(voucherCode || '').toUpperCase();

  return {
    valid: true,
    voucher: VOUCHERS[cleanCode] || null,
    voucherCode: cleanCode || null,
    originalTotal,
    discountAmount: totalDiscount,
    finalTotal,
    items: pricedItems
  };
}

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

function createOrder(
  { type, itemId, refCode, clientAmount, utmSource, voucherCode, cartTotalAmount },
  authPayload,
  context = {}
) {
  if (!type) {
    throw new AppError(400, 'Thiếu loại đơn hàng (type: course | monthly | yearly).');
  }

  const userId = authPayload.sub;
  const user = userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'Người dùng không tồn tại.');
  }

  const {
    serverAmount: baseAmount,
    resolvedItemId,
    itemName,
    category: resolvedCategory,
    productType: resolvedProductType,
    resolvedCycle
  } = resolveCatalogItem(type, itemId);

  const pricing = calculateVoucherDiscount(voucherCode, baseAmount, {
    cartTotalAmount
  });
  const serverAmount = pricing.finalAmount;

  // Kiểm tra tính toàn vẹn dữ liệu thanh toán (chống giả mạo số tiền từ client)
  if (clientAmount !== undefined && Number(clientAmount) !== serverAmount) {
    securityRepo.addLog({
      type: 'PAYMENT_INTEGRITY_VIOLATION',
      severity: 'high',
      userId,
      email: user.email,
      ip: context.ip,
      path: '/api/orders',
      detail: `Client gửi số tiền ${clientAmount} khác giá hệ thống ${serverAmount} (gốc ${baseAmount}${pricing.voucherCode ? `, mã ${pricing.voucherCode}` : ''}) cho ${type}:${resolvedItemId}.`
    });
    throw new AppError(
      400,
      'Dữ liệu số tiền thanh toán không khớp với hệ thống (vi phạm toàn vẹn thanh toán).',
      'PAYMENT_INTEGRITY_VIOLATION'
    );
  }

  // Chặn mua lại khóa học, tài liệu hoặc Gói Pro đã sở hữu
  const purchasedList = Array.isArray(user.purchasedCourses) ? user.purchasedCourses : [];
  const purchasedMaterials = Array.isArray(user.purchasedMaterials) ? user.purchasedMaterials : [];
  const allCourses = courseRepo.findAllCourses();
  const ownsAllCourses =
    allCourses.length > 0 && allCourses.every(c => purchasedList.includes(c.id));

  if (user.role === 'admin') {
    throw new AppError(
      409,
      'Tài khoản Admin đã có toàn quyền truy cập tất cả khóa học và tài liệu, không cần mua.',
      'ALREADY_OWNED'
    );
  }

  if (type === 'course') {
    if (user.membership === 'monthly' || user.membership === 'yearly') {
      throw new AppError(
        409,
        'Tài khoản của bạn đang kích hoạt Gói Pro (đã mở toàn bộ khóa học), không cần mua lẻ khóa này.',
        'ALREADY_OWNED'
      );
    }
    if (purchasedList.includes(resolvedItemId)) {
      throw new AppError(
        409,
        'Bạn đã sở hữu khóa học này rồi, không thể mua lại.',
        'ALREADY_OWNED'
      );
    }
  } else if (type === 'material') {
    if (user.membership === 'monthly' || user.membership === 'yearly') {
      throw new AppError(
        409,
        'Tài khoản Gói Pro đã được mở khóa miễn phí toàn bộ 45 tài liệu PDF, không cần mua lẻ.',
        'ALREADY_OWNED'
      );
    }
    if (purchasedMaterials.includes(resolvedItemId)) {
      throw new AppError(
        409,
        'Bạn đã sở hữu tài liệu ôn thi này rồi, hãy tải PDF ngay!',
        'ALREADY_OWNED'
      );
    }
  } else if (type === 'monthly') {
    if (user.membership === 'monthly' || user.membership === 'yearly') {
      throw new AppError(
        409,
        'Tài khoản của bạn đã kích hoạt Gói Thành Viên Pro rồi, không cần đăng ký lại.',
        'ALREADY_OWNED'
      );
    }
    if (ownsAllCourses) {
      throw new AppError(
        409,
        'Bạn đã sở hữu toàn bộ khóa học trên hệ thống, không cần đăng ký thêm Gói Pro.',
        'ALREADY_OWNED'
      );
    }
  } else if (type === 'yearly') {
    if (user.membership === 'yearly') {
      throw new AppError(
        409,
        'Tài khoản của bạn đang sử dụng Gói Pro Năm rồi, không cần đăng ký lại.',
        'ALREADY_OWNED'
      );
    }
    if (ownsAllCourses) {
      throw new AppError(
        409,
        'Bạn đã sở hữu toàn bộ khóa học trên hệ thống, không cần đăng ký thêm Gói Pro.',
        'ALREADY_OWNED'
      );
    }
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
    category: resolvedCategory || (type === 'monthly' || type === 'yearly' ? 'Gói Thành Viên Pro' : 'Khóa học IELTS'),
    productType: resolvedProductType || (type === 'monthly' || type === 'yearly' ? 'membership' : 'course'),
    originalAmount: baseAmount,
    discountAmount: pricing.discountAmount,
    voucherCode: pricing.voucherCode,
    amount: serverAmount,
    status: 'pending', // 'pending' | 'paid' | 'cancelled'
    paymentMethod: 'vietqr',
    refCode: cleanRefCode,
    vietqr: {
      ...vietqr,
      voucherCode: pricing.voucherCode,
      discountAmount: pricing.discountAmount,
      originalAmount: baseAmount
    },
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
  listOrders,
  listVouchers,
  previewVoucher
};
