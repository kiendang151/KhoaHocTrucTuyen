const { readDB, writeDB } = require('./db.repository');

function findAll(userId = null) {
  const db = readDB();
  return userId ? db.orders.filter(o => o.userId === userId) : db.orders;
}

function createOrderAndGrantAccess({ userId, type, itemId, amount, refCode }) {
  const db = readDB();
  const user = db.users.find(u => u.id === userId);
  if (!user) return null;

  if (type === 'monthly' || type === 'yearly') {
    user.membership = type;
  } else if (type === 'course') {
    if (!Array.isArray(user.purchasedCourses)) user.purchasedCourses = [];
    if (!user.purchasedCourses.includes(itemId)) {
      user.purchasedCourses.push(itemId);
    }
  }

  const order = {
    id: 'ORD-' + (1000 + db.orders.length + 1),
    userId: user.id,
    type,
    itemId,
    amount,
    status: 'paid',
    refCode: refCode || null,
    createdAt: new Date().toISOString()
  };
  db.orders.push(order);

  // Cộng hoa hồng Affiliate nếu đơn hàng đến từ link CTV (phối hợp với Thành viên 2)
  if (refCode && Array.isArray(db.affiliates)) {
    const affiliate = db.affiliates.find(a => a.refCode === refCode);
    if (affiliate) {
      affiliate.conversions = (affiliate.conversions || 0) + 1;
      affiliate.totalEarned =
        (affiliate.totalEarned || 0) + Math.round(amount * (affiliate.commissionRate || 0.2));
    }
  }

  writeDB(db);
  return { order, user };
}

module.exports = {
  findAll,
  createOrderAndGrantAccess
};
