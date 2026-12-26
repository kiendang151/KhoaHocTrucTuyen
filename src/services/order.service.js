const userRepo = require('../repositories/user.repository');
const courseRepo = require('../repositories/course.repository');
const orderRepo = require('../repositories/order.repository');
const { sanitizeUser } = require('./auth.service');
const { AppError } = require('../utils/http');

function createOrder({ userId, type, itemId, refCode }) {
  if (!userId || !type) {
    throw new AppError(400, 'Thiếu thông tin userId hoặc loại đơn hàng (type).');
  }

  const user = userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'Người dùng không tồn tại.');
  }

  let amount = 0;
  let resolvedItemId = itemId;

  if (type === 'monthly' || type === 'yearly') {
    const plan = courseRepo.findMembershipById(type);
    if (!plan) {
      throw new AppError(400, 'Gói thành viên không tồn tại.');
    }
    amount = plan.price;
    resolvedItemId = plan.id;
  } else if (type === 'course') {
    const course = courseRepo.findCourseById(itemId);
    if (!course) {
      throw new AppError(400, 'Khóa học không tồn tại.');
    }
    amount = course.price;
  } else {
    throw new AppError(400, 'Loại đơn hàng không hợp lệ (chỉ nhận course, monthly, yearly).');
  }

  const result = orderRepo.createOrderAndGrantAccess({
    userId,
    type,
    itemId: resolvedItemId,
    amount,
    refCode
  });

  return {
    order: result.order,
    user: sanitizeUser(result.user)
  };
}

function listOrders(userId = null) {
  return orderRepo.findAll(userId);
}

module.exports = {
  createOrder,
  listOrders
};
