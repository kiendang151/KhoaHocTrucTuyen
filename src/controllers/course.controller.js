const courseService = require('../services/course.service');
const securityRepo = require('../repositories/security.repository');
const { AppError, parseBody, sendJSON } = require('../utils/http');
const { requireAuth } = require('../utils/security');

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

module.exports = {
  listCatalog,
  getCourseDetail,
  markLessonComplete
};
