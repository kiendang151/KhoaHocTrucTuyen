const { readDB, writeDB } = require('./db.repository');

function findAll({ userId = null, status = null } = {}) {
  const db = readDB();
  let list = Array.isArray(db.orders) ? [...db.orders] : [];
  if (userId) list = list.filter(o => o.userId === userId);
  if (status) list = list.filter(o => o.status === status);
  return list;
}

function findById(orderId) {
  const db = readDB();
  return (db.orders || []).find(o => o.id === orderId) || null;
}

function countCancelledByUser(userId) {
  const db = readDB();
  return (db.orders || []).filter(o => o.userId === userId && o.status === 'cancelled').length;
}

function nextOrderId() {
  const db = readDB();
  return 'ORD-' + (1000 + (db.orders || []).length + 1);
}

function createPendingOrder(orderData) {
  const db = readDB();
  if (!Array.isArray(db.orders)) db.orders = [];
  db.orders.push(orderData);
  writeDB(db);
  return orderData;
}

function markOrderPaidAndGrantAccess(orderId) {
  const db = readDB();
  const order = (db.orders || []).find(o => o.id === orderId);
  if (!order) return null;

  const user = (db.users || []).find(u => u.id === order.userId);
  if (!user) return null;

  const wasAlreadyPaid = order.status === 'paid';
  order.status = 'paid';
  order.paidAt = order.paidAt || new Date().toISOString();

  if (order.type === 'monthly' || order.type === 'yearly') {
    user.membership = order.type;
  } else if (order.type === 'course') {
    if (!Array.isArray(user.purchasedCourses)) user.purchasedCourses = [];
    if (!user.purchasedCourses.includes(order.itemId)) {
      user.purchasedCourses.push(order.itemId);
    }
  } else if (order.type === 'material') {
    if (!Array.isArray(user.purchasedMaterials)) user.purchasedMaterials = [];
    if (!user.purchasedMaterials.includes(order.itemId)) {
      user.purchasedMaterials.push(order.itemId);
    }
  }

  // Chỉ cộng hoa hồng Affiliate 1 lần khi chuyển sang paid
  if (!wasAlreadyPaid && order.refCode && Array.isArray(db.affiliates)) {
    const affiliate = db.affiliates.find(a => a.refCode === order.refCode);
    if (affiliate) {
      affiliate.conversions = (affiliate.conversions || 0) + 1;
      affiliate.totalEarned =
        (affiliate.totalEarned || 0) + Math.round(order.amount * (affiliate.commissionRate || 0.2));
    }
  }

  writeDB(db);
  return { order, user, newlyPaid: !wasAlreadyPaid };
}

function updateOrderStatus(orderId, status, reason = null) {
  const db = readDB();
  const order = (db.orders || []).find(o => o.id === orderId);
  if (!order) return null;

  order.status = status;
  if (status === 'cancelled') {
    order.cancelledAt = new Date().toISOString();
    if (reason) order.cancelReason = reason;
  }
  writeDB(db);
  return order;
}

module.exports = {
  findAll,
  findById,
  countCancelledByUser,
  nextOrderId,
  createPendingOrder,
  markOrderPaidAndGrantAccess,
  updateOrderStatus
};
