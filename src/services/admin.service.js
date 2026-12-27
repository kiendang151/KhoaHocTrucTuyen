const courseRepo = require('../repositories/course.repository');
const orderRepo = require('../repositories/order.repository');
const securityRepo = require('../repositories/security.repository');
const { sanitizeText } = require('../utils/security');
const { AppError } = require('../utils/http');

function createCourse(body, adminPayload, context = {}) {
  const title = sanitizeText(body.title);
  const price = Number(body.price);

  if (!title || !Number.isFinite(price) || price < 0) {
    throw new AppError(400, 'Vui lòng nhập tên khóa học (title) và giá hợp lệ (price >= 0).');
  }

  const course = courseRepo.createCourse({
    id: body.id ? sanitizeText(body.id) : undefined,
    title,
    category: sanitizeText(body.category) || 'Tổng hợp',
    price,
    instructor: sanitizeText(body.instructor) || 'Giảng viên EduPrep',
    description: sanitizeText(body.description) || '',
    lessons: Array.isArray(body.lessons) ? body.lessons : []
  });

  securityRepo.addLog({
    type: 'ADMIN_COURSE_CREATED',
    severity: 'low',
    userId: adminPayload.sub,
    email: adminPayload.email,
    ip: context.ip,
    path: '/api/admin/courses',
    detail: `Admin tạo khóa học ${course.id} (${course.title}).`
  });

  return course;
}

function updateCourse(courseId, body, adminPayload, context = {}) {
  if (body.price !== undefined && (!Number.isFinite(Number(body.price)) || Number(body.price) < 0)) {
    throw new AppError(400, 'Giá khóa học không hợp lệ.');
  }

  const updated = courseRepo.updateCourse(courseId, {
    ...(body.title !== undefined ? { title: sanitizeText(body.title) } : {}),
    ...(body.category !== undefined ? { category: sanitizeText(body.category) } : {}),
    ...(body.price !== undefined ? { price: Number(body.price) } : {}),
    ...(body.instructor !== undefined ? { instructor: sanitizeText(body.instructor) } : {}),
    ...(body.description !== undefined ? { description: sanitizeText(body.description) } : {}),
    ...(Array.isArray(body.lessons) ? { lessons: body.lessons } : {})
  });

  if (!updated) {
    throw new AppError(404, 'Không tìm thấy khóa học để cập nhật.');
  }

  securityRepo.addLog({
    type: 'ADMIN_COURSE_UPDATED',
    severity: 'low',
    userId: adminPayload.sub,
    email: adminPayload.email,
    ip: context.ip,
    path: `/api/admin/courses/${courseId}`,
    detail: `Admin cập nhật khóa học ${courseId}.`
  });

  return updated;
}

function deleteCourse(courseId, adminPayload, context = {}) {
  const removed = courseRepo.deleteCourse(courseId);
  if (!removed) {
    throw new AppError(404, 'Không tìm thấy khóa học để xóa.');
  }

  securityRepo.addLog({
    type: 'ADMIN_COURSE_DELETED',
    severity: 'medium',
    userId: adminPayload.sub,
    email: adminPayload.email,
    ip: context.ip,
    path: `/api/admin/courses/${courseId}`,
    detail: `Admin đã xóa khóa học ${courseId} (${removed.title}).`
  });

  return removed;
}

function listAllOrders({ status = null, userId = null } = {}) {
  return orderRepo.findAll({ userId, status });
}

function changeOrderStatus(orderId, status, adminPayload, context = {}) {
  if (!['pending', 'paid', 'cancelled'].includes(status)) {
    throw new AppError(400, 'Trạng thái đơn hàng chỉ nhận: pending, paid, cancelled.');
  }

  const existing = orderRepo.findById(orderId);
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.');
  }

  let updatedOrder;
  if (status === 'paid') {
    const res = orderRepo.markOrderPaidAndGrantAccess(orderId);
    updatedOrder = res.order;
  } else {
    updatedOrder = orderRepo.updateOrderStatus(orderId, status, 'Cập nhật bởi Admin');
  }

  securityRepo.addLog({
    type: 'ADMIN_ORDER_STATUS_UPDATED',
    severity: 'medium',
    userId: adminPayload.sub,
    email: adminPayload.email,
    ip: context.ip,
    path: `/api/admin/orders/${orderId}/status`,
    detail: `Admin đổi trạng thái đơn ${orderId}: ${existing.status} -> ${status}.`
  });

  return updatedOrder;
}

function getSecurityLogs(filters) {
  const logs = securityRepo.findLogs(filters);
  const byType = {};
  const bySeverity = { low: 0, medium: 0, high: 0 };

  for (const log of logs) {
    byType[log.type] = (byType[log.type] || 0) + 1;
    if (bySeverity[log.severity] !== undefined) {
      bySeverity[log.severity] += 1;
    }
  }

  return {
    total: logs.length,
    summary: { byType, bySeverity },
    logs
  };
}

module.exports = {
  createCourse,
  updateCourse,
  deleteCourse,
  listAllOrders,
  changeOrderStatus,
  getSecurityLogs
};
