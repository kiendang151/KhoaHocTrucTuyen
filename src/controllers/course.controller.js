const fs = require('fs');
const courseService = require('../services/course.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON, SECURITY_HEADERS } = require('../utils/http');
const { getClientIp, requireAuth, verifyJWT } = require('../utils/security');

async function listCatalog(req, res) {
  const data = courseService.listCatalog();
  return sendJSON(res, 200, data);
}

async function getCourseDetail(req, res, parsedUrl) {
  const courseId = parsedUrl.pathname.replace('/api/courses/', '').trim();
  const course = courseService.getCourseDetail(courseId);
  return sendJSON(res, 200, { course });
}

async function markLessonComplete(req, res, parsedUrl) {
  const authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  const body = await parseBody(req);
  const data = courseService.markLessonComplete(body, authPayload);
  return sendJSON(res, 200, data);
}

async function getLessonPdf(req, res, parsedUrl, courseId, lessonId) {
  let authPayload;
  const queryToken = parsedUrl.searchParams.get('token');
  if (req.headers && (req.headers.authorization || req.headers.Authorization)) {
    authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  } else if (queryToken) {
    const verified = verifyJWT(queryToken);
    if (!verified.valid) {
      throw new AppError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', verified.reason);
    }
    authPayload = verified.payload;
  } else {
    authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  }

  const { pdfPath, fileName } = courseService.getLessonPdfInfo(
    { courseId, lessonId },
    authPayload,
    { ip: getClientIp(req) }
  );

  const isDownload = parsedUrl.searchParams.get('download') === '1';
  const stat = fs.statSync(pdfPath);
  res.writeHead(200, {
    'Content-Type': 'application/pdf',
    'Content-Length': stat.size,
    'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${fileName}"`,
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS
  });
  return fs.createReadStream(pdfPath).pipe(res);
}

async function getMaterialPdf(req, res, parsedUrl, materialId) {
  let authPayload;
  const queryToken = parsedUrl.searchParams.get('token');
  if (req.headers && (req.headers.authorization || req.headers.Authorization)) {
    authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  } else if (queryToken) {
    const verified = verifyJWT(queryToken);
    if (!verified.valid) {
      throw new AppError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', verified.reason);
    }
    authPayload = verified.payload;
  } else {
    authPayload = requireAuth(req, { AppError, securityRepo, pathname: parsedUrl.pathname });
  }

  const { pdfPath, fileName } = courseService.getMaterialPdfInfo(
    { materialId },
    authPayload,
    { ip: getClientIp(req) }
  );

  const isDownload = parsedUrl.searchParams.get('download') === '1';
  const stat = fs.statSync(pdfPath);
  res.writeHead(200, {
    'Content-Type': 'application/pdf',
    'Content-Length': stat.size,
    'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${fileName}"`,
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS
  });
  return fs.createReadStream(pdfPath).pipe(res);
}

module.exports = {
  listCatalog,
  getCourseDetail,
  markLessonComplete,
  getLessonPdf,
  getMaterialPdf
};
