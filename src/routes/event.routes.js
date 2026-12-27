const eventController = require('../controllers/event.controller');

async function handleEventRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/events' && req.method === 'POST') {
    await eventController.trackEvent(req, res);
    return true;
  }
  if (pathname === '/api/events' && req.method === 'GET') {
    await eventController.listEvents(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleEventRoutes;
