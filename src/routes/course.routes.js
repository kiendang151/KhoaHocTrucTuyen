const courseController = require('../controllers/course.controller');

async function handleCourseRoutes(req, res, parsedUrl) {
  const { pathname } = parsedUrl;

  if (pathname === '/api/courses' && req.method === 'GET') {
    await courseController.listCatalog(req, res);
    return true;
  }
  if (pathname === '/api/courses/progress' && req.method === 'POST') {
    await courseController.markLessonComplete(req, res, parsedUrl);
    return true;
  }
  if (pathname.startsWith('/api/courses/') && req.method === 'GET') {
    await courseController.getCourseDetail(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleCourseRoutes;
