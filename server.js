const http = require('http');
const { URL } = require('url');
const handleApiRoutes = require('./src/routes');
const { CORS_HEADERS, AppError, sendJSON, serveStaticFile } = require('./src/utils/http');

const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }

  try {
    const handledByApi = await handleApiRoutes(req, res, parsedUrl);
    if (handledByApi) return;

    return serveStaticFile(res, parsedUrl.pathname);
  } catch (err) {
    if (err instanceof AppError) {
      return sendJSON(res, err.statusCode, {
        error: err.code || err.message,
        message: err.message,
        ...(err.extra || {})
      });
    }

    console.error('[Server Error]', err);
    return sendJSON(res, 500, { error: 'Lỗi hệ thống', detail: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`EduPrep VN Server (4-Layer Architecture) đang chạy tại: http://localhost:${PORT}`);
});
