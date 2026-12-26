const authService = require('../services/auth.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON } = require('../utils/http');
const { getClientIp, requireAuth } = require('../utils/security');

async function register(req, res) {
  const body = await parseBody(req);
  const result = authService.register(body, { ip: getClientIp(req) });
  return sendJSON(res, 201, result);
}

async function login(req, res) {
  const body = await parseBody(req);
  const result = authService.login(body, { ip: getClientIp(req) });
  return sendJSON(res, 200, result);
}

async function getProfile(req, res, parsedUrl) {
  const authPayload = requireAuth(req, {
    AppError,
    securityRepo,
    pathname: parsedUrl.pathname
  });
  const requestedUserId = parsedUrl.searchParams.get('userId');
  const data = authService.getProfile(requestedUserId, authPayload, { ip: getClientIp(req) });
  return sendJSON(res, 200, data);
}

module.exports = {
  register,
  login,
  getProfile
};
