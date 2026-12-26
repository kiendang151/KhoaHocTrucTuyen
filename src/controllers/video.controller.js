const fs = require('fs');
const videoService = require('../services/video.service');
const { parseBody, sendJSON } = require('../utils/http');

async function signVideo(req, res) {
  const body = await parseBody(req);
  const result = videoService.createSignedUrl(body);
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

  const { mp4Path, streamInfo } = videoService.authorizeStream(params);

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
        'Cache-Control': 'no-store'
      });
      return fs.createReadStream(mp4Path, { start, end }).pipe(res);
    }

    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': 'video/mp4',
      'Cache-Control': 'no-store'
    });
    return fs.createReadStream(mp4Path).pipe(res);
  }

  return sendJSON(res, 200, streamInfo);
}

async function heartbeat(req, res) {
  const body = await parseBody(req);
  const result = videoService.heartbeat(body);
  return sendJSON(res, 200, result);
}

async function stopPlayback(req, res) {
  const body = await parseBody(req);
  const result = videoService.stopPlayback(body);
  return sendJSON(res, 200, result);
}

module.exports = {
  signVideo,
  streamVideo,
  heartbeat,
  stopPlayback
};
