const orderService = require('../services/order.service');
const { parseBody, sendJSON } = require('../utils/http');

async function createOrder(req, res) {
  const body = await parseBody(req);
  const result = orderService.createOrder(body);
  return sendJSON(res, 201, result);
}

async function listOrders(req, res, parsedUrl) {
  const userId = parsedUrl.searchParams.get('userId');
  const orders = orderService.listOrders(userId);
  return sendJSON(res, 200, { orders });
}

module.exports = {
  createOrder,
  listOrders
};
