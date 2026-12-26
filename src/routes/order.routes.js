const orderController = require('../controllers/order.controller');

async function handleOrderRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/orders' && req.method === 'POST') {
    await orderController.createOrder(req, res);
    return true;
  }
  if (pathname === '/api/orders' && req.method === 'GET') {
    await orderController.listOrders(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleOrderRoutes;
