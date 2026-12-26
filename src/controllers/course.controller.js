const courseService = require('../services/course.service');
const { parseBody, sendJSON } = require('../utils/http');

async function listCatalog(req, res) {
  const data = courseService.listCatalog();
  return sendJSON(res, 200, data);
}

async function getCourseDetail(req, res, parsedUrl) {
  const courseId = parsedUrl.pathname.replace('/api/courses/', '').trim();
  const course = courseService.getCourseDetail(courseId);
  return sendJSON(res, 200, { course });
}

async function markLessonComplete(req, res) {
  const body = await parseBody(req);
  const data = courseService.markLessonComplete(body);
  return sendJSON(res, 200, data);
}

module.exports = {
  listCatalog,
  getCourseDetail,
  markLessonComplete
};
