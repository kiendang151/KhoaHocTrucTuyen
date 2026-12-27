const adminController = require('../controllers/admin.controller');

async function handleAdminRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/admin/courses' && req.method === 'POST') {
    await adminController.createCourse(req, res, parsedUrl);
    return true;
  }
  if (/^\/api\/admin\/courses\/[^/]+$/.test(pathname) && req.method === 'PUT') {
    await adminController.updateCourse(req, res, parsedUrl);
    return true;
  }
  if (/^\/api\/admin\/courses\/[^/]+$/.test(pathname) && req.method === 'DELETE') {
    await adminController.deleteCourse(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/admin/orders' && req.method === 'GET') {
    await adminController.listOrders(req, res, parsedUrl);
    return true;
  }
  if (/^\/api\/admin\/orders\/[^/]+\/status$/.test(pathname) && req.method === 'PUT') {
    await adminController.changeOrderStatus(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/admin/security-logs' && req.method === 'GET') {
    await adminController.getSecurityLogs(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleAdminRoutes;
