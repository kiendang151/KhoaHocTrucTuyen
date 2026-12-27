const fs = require('fs');
const videoService = require('../services/video.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON, SECURITY_HEADERS } = require('../utils/http');
const { getClientIp, requireAuth, verifyJWT } = require('../utils/security');

function detectDeviceType(req) {
  const ua = String((req.headers && req.headers['user-agent']) || '').toLowerCase();
  if (/tablet|ipad/.test(ua)) return 'tablet';
  if (/mobile|android|iphone/.test(ua)) return 'mobile';
  return 'desktop';
}

async function signVideo(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const body = await parseBody(req);
  const result = videoService.createSignedUrl(body, authPayload, {
    ip: getClientIp(req),
    deviceType: detectDeviceType(req)
  });
  return sendJSON(res, 200, result);
}

async function streamVideo(req, res, parsedUrl) {
  const params = {
    userId: parsedUrl.searchParams.get('userId'),
    courseId: parsedUrl.searchParams.get('courseId'),
    lessonId: parsedUrl.searchParams.get('lessonId'),
    deviceId: parsedUrl.searchParams.get('deviceId'),
    expires: parsedUrl.searchParams.get('expires'),
    sig: parsedUrl.searchParams.get('sig')
  };

  const { mp4Path, streamInfo } = videoService.authorizeStream(params, { ip: getClientIp(req) });

  if (mp4Path) {
    const stat = fs.statSync(mp4Path);
    const range = req.headers.range;
    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': 'video/mp4',
        'Cache-Control': 'no-store',
        ...SECURITY_HEADERS
      });
      return fs.createReadStream(mp4Path, { start, end }).pipe(res);
    }

    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': 'video/mp4',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS
    });
    return fs.createReadStream(mp4Path).pipe(res);
  }

  return sendJSON(res, 200, streamInfo);
}

async function heartbeat(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const body = await parseBody(req);
  const result = videoService.heartbeat(body, authPayload, { ip: getClientIp(req) });
  return sendJSON(res, 200, result);
}

async function stopPlayback(req, res, parsedUrl) {
  const body = await parseBody(req);
  // Hỗ trợ cả Bearer header lẫn body.token khi trình duyệt gọi qua navigator.sendBeacon lúc đóng tab
  let authPayload;
  if (req.headers && (req.headers.authorization || req.headers.Authorization)) {
    authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  } else if (body.token) {
    const verified = verifyJWT(body.token);
    if (!verified.valid) {
      throw new AppError(401, 'JWT token không hợp lệ.', verified.reason);
    }
    authPayload = verified.payload;
  } else {
    authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  }

  const result = videoService.stopPlayback(body, authPayload);
  return sendJSON(res, 200, result);
}

module.exports = {
  signVideo,
  streamVideo,
  heartbeat,
  stopPlayback
};
