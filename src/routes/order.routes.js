const orderController = require('../controllers/order.controller');

async function handleOrderRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/orders/vouchers' && req.method === 'GET') {
    await orderController.listVouchers(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/orders/voucher/preview' && req.method === 'POST') {
    await orderController.previewVoucher(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/orders' && req.method === 'POST') {
    await orderController.createOrder(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/orders' && req.method === 'GET') {
    await orderController.listOrders(req, res, parsedUrl);
    return true;
  }
  if (/^\/api\/orders\/[^/]+\/confirm$/.test(pathname) && req.method === 'POST') {
    await orderController.confirmOrder(req, res, parsedUrl);
    return true;
  }
  if (/^\/api\/orders\/[^/]+\/cancel$/.test(pathname) && req.method === 'POST') {
    await orderController.cancelOrder(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleOrderRoutes;
