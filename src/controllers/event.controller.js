const eventService = require('../services/event.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON } = require('../utils/http');
const { extractBearerToken, verifyJWT, requireAdmin } = require('../utils/security');

function detectDeviceType(req) {
  const ua = String((req.headers && req.headers['user-agent']) || '').toLowerCase();
  if (/tablet|ipad/.test(ua)) return 'tablet';
  if (/mobile|android|iphone/.test(ua)) return 'mobile';
  return 'desktop';
}

async function trackEvent(req, res) {
  const body = await parseBody(req);

  // Tự động gắn userId nếu trình duyệt gửi kèm JWT hợp lệ (vẫn cho phép khách vãng lai tracking)
  let userId = null;
  const token = extractBearerToken(req);
  if (token) {
    const verified = verifyJWT(token);
    if (verified.valid) userId = verified.payload.sub;
  }

  const event = eventService.trackEvent(body, {
    userId,
    deviceType: detectDeviceType(req)
  });
  return sendJSON(res, 201, { event });
}

async function listEvents(req, res, parsedUrl) {
  requireAdmin(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const events = eventService.listEvents({
    eventName: parsedUrl.searchParams.get('eventName'),
    utmSource: parsedUrl.searchParams.get('utmSource'),
    deviceType: parsedUrl.searchParams.get('deviceType'),
    limit: parsedUrl.searchParams.get('limit') || 200
  });
  return sendJSON(res, 200, { total: events.length, events });
}

module.exports = {
  trackEvent,
  listEvents
};
