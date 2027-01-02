const fs = require('fs');
const path = require('path');
const { SECURITY_HEADERS } = require('./security');

const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon'
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

class AppError extends Error {
  constructor(statusCode, message, code = null, extra = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.extra = extra;
  }
}

function sendJSON(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...CORS_HEADERS,
    ...SECURITY_HEADERS
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.destroy();
        reject(new AppError(413, 'Payload quá lớn.'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new AppError(400, 'Dữ liệu JSON không hợp lệ.'));
      }
    });
    req.on('error', reject);
  });
}

const FRIENDLY_ROUTES = {
  '/': '/login.html',
  '/dang-nhap': '/login.html',
  '/khoa-hoc': '/index.html',
  '/phong-hoc': '/course.html',
  '/thi-thu': '/mock-exam.html',
  '/xac-thuc-chung-chi': '/verify.html',
  '/cong-tac-vien': '/affiliate.html',
  '/bang-dieu-khien': '/dashboard.html'
};

function resolveFriendlyPath(pathname) {
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (FRIENDLY_ROUTES[clean]) return FRIENDLY_ROUTES[clean];
  if (clean.startsWith('/thi-thu/')) return '/mock-exam.html';
  return pathname;
}

function serveStaticFile(res, pathname) {
  const targetPath = resolveFriendlyPath(pathname);
  const safeRelativePath = path.normalize(targetPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safeRelativePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
    return res.end('403 Forbidden');
  }

  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      ...SECURITY_HEADERS
    });
    return fs.createReadStream(fullPath).pipe(res);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
  res.end('404 Not Found');
}

module.exports = {
  CORS_HEADERS,
  SECURITY_HEADERS,
  AppError,
  sendJSON,
  parseBody,
  serveStaticFile
};
