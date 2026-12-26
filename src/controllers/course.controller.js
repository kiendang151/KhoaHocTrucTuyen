const courseService = require('../services/course.service');
const { sendJSON } = require('../utils/http');

async function listCatalog(req, res) {
  const data = courseService.listCatalog();
  return sendJSON(res, 200, data);
}

async function getCourseDetail(req, res, parsedUrl) {
  const courseId = parsedUrl.pathname.replace('/api/courses/', '').trim();
  const course = courseService.getCourseDetail(courseId);
  return sendJSON(res, 200, { course });
}

module.exports = {
  listCatalog,
  getCourseDetail
};
