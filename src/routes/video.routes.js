const videoController = require('../controllers/video.controller');

async function handleVideoRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/video/sign' && req.method === 'POST') {
    await videoController.signVideo(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/video/stream' && req.method === 'GET') {
    await videoController.streamVideo(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/video/heartbeat' && req.method === 'POST') {
    await videoController.heartbeat(req, res, parsedUrl);
    return true;
  }
  if (pathname === '/api/video/stop' && req.method === 'POST') {
    await videoController.stopPlayback(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleVideoRoutes;
