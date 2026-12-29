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
  const pdfMatch = pathname.match(/^\/api\/courses\/([^/]+)\/lessons\/([^/]+)\/pdf$/);
  if (pdfMatch && req.method === 'GET') {
    await courseController.getLessonPdf(
      req,
      res,
      parsedUrl,
      decodeURIComponent(pdfMatch[1]),
      decodeURIComponent(pdfMatch[2])
    );
    return true;
  }
  if (pathname.startsWith('/api/courses/') && req.method === 'GET') {
    await courseController.getCourseDetail(req, res, parsedUrl);
    return true;
  }
  return false;
}

module.exports = handleCourseRoutes;
