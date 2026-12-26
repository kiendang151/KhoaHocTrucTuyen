const authService = require('../services/auth.service');
const { parseBody, sendJSON } = require('../utils/http');

async function register(req, res) {
  const body = await parseBody(req);
  const user = authService.register(body);
  return sendJSON(res, 201, { user });
}

async function login(req, res) {
  const body = await parseBody(req);
  const user = authService.login(body);
  return sendJSON(res, 200, { user });
}

async function getProfile(req, res, parsedUrl) {
  const userId = parsedUrl.searchParams.get('userId');
  const data = authService.getProfile(userId);
  return sendJSON(res, 200, data);
}

module.exports = {
  register,
  login,
  getProfile
};
