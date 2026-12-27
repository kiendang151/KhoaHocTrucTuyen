const authController = require('../controllers/auth.controller');

async function handleAuthRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/auth/register' && req.method === 'POST') {
    await authController.register(req, res);
    return true;
  }
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    await authController.login(req, res);
    return true;
  }
  if ((pathname === '/api/users/me' || pathname === '/api/auth/me') && req.method === 'GET') {
    await authController.getProfile(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleAuthRoutes;
