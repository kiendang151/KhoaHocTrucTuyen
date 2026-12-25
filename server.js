const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon'
};

const DEFAULT_DB = {
  users: [],
  memberships: [],
  courses: [],
  progress: {},
  orders: [],
  certificates: [],
  mockExams: [],
  emailFunnelLogs: [],
  affiliates: [],
  analyticsSeed: {}
};

// ==================== HELPER FUNCTIONS ====================

function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    return { ...DEFAULT_DB };
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8').trim();
  if (!raw) {
    return { ...DEFAULT_DB };
  }
  return { ...DEFAULT_DB, ...JSON.parse(raw) };
}

function writeDB(data) {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function sendJSON(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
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
        reject(new Error('Payload quá lớn'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Dữ liệu JSON không hợp lệ'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeUser(user) {
  const { password, ...safeUser } = user;
  return safeUser;
}

function serveStaticFile(res, pathname) {
  const targetPath = pathname === '/' ? '/index.html' : pathname;
  const safeRelativePath = path.normalize(targetPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safeRelativePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden');
  }

  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    return fs.createReadStream(fullPath).pipe(res);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
}

// ==================== HTTP SERVER & ROUTER ====================

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  // Hỗ trợ CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  try {
    // 1. Health check
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJSON(res, 200, { status: 'ok', timestamp: new Date().toISOString() });
    }

    // ==================== AUTH APIs ====================

    // Đăng ký tài khoản mới
    if (pathname === '/api/auth/register' && req.method === 'POST') {
      const { name, email, password, source } = await parseBody(req);
      if (!name || !email || !password) {
        return sendJSON(res, 400, { error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.' });
      }

      const db = readDB();
      const normalizedEmail = String(email).trim().toLowerCase();
      if (db.users.some(u => u.email.toLowerCase() === normalizedEmail)) {
        return sendJSON(res, 409, { error: 'Email này đã được đăng ký.' });
      }

      const newUser = {
        id: 'u' + (db.users.length + 1),
        name: String(name).trim(),
        email: normalizedEmail,
        password: String(password),
        membership: 'none', // 'none' | 'monthly' | 'yearly'
        purchasedCourses: [],
        activeDeviceId: null,
        lastHeartbeat: 0,
        source: source || 'direct', // 'seo' | 'affiliate' | 'email' | 'ads' | 'direct'
        createdAt: new Date().toISOString()
      };

      db.users.push(newUser);
      writeDB(db);
      return sendJSON(res, 201, { user: sanitizeUser(newUser) });
    }

    // Đăng nhập
    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const { email, password } = await parseBody(req);
      if (!email || !password) {
        return sendJSON(res, 400, { error: 'Vui lòng nhập email và mật khẩu.' });
      }

      const db = readDB();
      const normalizedEmail = String(email).trim().toLowerCase();
      const user = db.users.find(
        u => u.email.toLowerCase() === normalizedEmail && u.password === String(password)
      );

      if (!user) {
        return sendJSON(res, 401, { error: 'Sai email hoặc mật khẩu.' });
      }

      return sendJSON(res, 200, { user: sanitizeUser(user) });
    }

    // Lấy thông tin tài khoản hiện tại theo userId
    if (pathname === '/api/users/me' && req.method === 'GET') {
      const userId = parsedUrl.searchParams.get('userId');
      if (!userId) {
        return sendJSON(res, 400, { error: 'Thiếu tham số userId.' });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      if (!user) {
        return sendJSON(res, 404, { error: 'Không tìm thấy người dùng.' });
      }

      return sendJSON(res, 200, {
        user: sanitizeUser(user),
        progress: (db.progress && db.progress[userId]) || {},
        certificates: db.certificates.filter(c => c.userId === userId)
      });
    }

    // ==================== COURSES & MEMBERSHIPS APIs ====================

    // Lấy danh sách khóa học lẻ và gói thành viên
    if (pathname === '/api/courses' && req.method === 'GET') {
      const db = readDB();
      return sendJSON(res, 200, {
        courses: db.courses,
        memberships: db.memberships
      });
    }

    // Lấy chi tiết 1 khóa học theo id: GET /api/courses/:id
    if (pathname.startsWith('/api/courses/') && req.method === 'GET') {
      const courseId = pathname.replace('/api/courses/', '').trim();
      const db = readDB();
      const course = db.courses.find(c => c.id === courseId);
      if (!course) {
        return sendJSON(res, 404, { error: 'Không tìm thấy khóa học.' });
      }
      return sendJSON(res, 200, { course });
    }

    // ==================== ORDERS APIs ====================

    // Mua khóa học lẻ hoặc đăng ký gói thành viên (monthly / yearly)
    if (pathname === '/api/orders' && req.method === 'POST') {
      const { userId, type, itemId, refCode } = await parseBody(req);
      if (!userId || !type) {
        return sendJSON(res, 400, { error: 'Thiếu thông tin userId hoặc loại đơn hàng (type).' });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      if (!user) {
        return sendJSON(res, 404, { error: 'Người dùng không tồn tại.' });
      }

      let amount = 0;
      let resolvedItemId = itemId;

      if (type === 'monthly' || type === 'yearly') {
        const plan = db.memberships.find(m => m.id === type);
        if (!plan) {
          return sendJSON(res, 400, { error: 'Gói thành viên không tồn tại.' });
        }
        amount = plan.price;
        resolvedItemId = plan.id;
        user.membership = type;
      } else if (type === 'course') {
        const course = db.courses.find(c => c.id === itemId);
        if (!course) {
          return sendJSON(res, 400, { error: 'Khóa học không tồn tại.' });
        }
        amount = course.price;
        if (!Array.isArray(user.purchasedCourses)) {
          user.purchasedCourses = [];
        }
        if (!user.purchasedCourses.includes(course.id)) {
          user.purchasedCourses.push(course.id);
        }
      } else {
        return sendJSON(res, 400, { error: 'Loại đơn hàng không hợp lệ (chỉ nhận course, monthly, yearly).' });
      }

      const order = {
        id: 'ORD-' + (1000 + db.orders.length + 1),
        userId: user.id,
        type,
        itemId: resolvedItemId,
        amount,
        refCode: refCode || null,
        createdAt: new Date().toISOString()
      };
      db.orders.push(order);

      // Ghi nhận hoa hồng Affiliate nếu đơn hàng đến từ link CTV (phối hợp với Thành viên 2)
      if (refCode && Array.isArray(db.affiliates)) {
        const affiliate = db.affiliates.find(a => a.refCode === refCode);
        if (affiliate) {
          affiliate.conversions = (affiliate.conversions || 0) + 1;
          affiliate.totalEarned =
            (affiliate.totalEarned || 0) + Math.round(amount * (affiliate.commissionRate || 0.2));
        }
      }

      writeDB(db);
      return sendJSON(res, 201, { order, user: sanitizeUser(user) });
    }

    // Lấy lịch sử đơn hàng (có thể lọc theo ?userId=...)
    if (pathname === '/api/orders' && req.method === 'GET') {
      const userId = parsedUrl.searchParams.get('userId');
      const db = readDB();
      const orders = userId ? db.orders.filter(o => o.userId === userId) : db.orders;
      return sendJSON(res, 200, { orders });
    }

    // ==================== CHẶNG 2 (THÀNH VIÊN 1) ====================
    // TODO: Thêm API Bảo vệ Video (POST /api/video/sign, GET /api/video/stream, POST /api/video/heartbeat)
    // TODO: Thêm API Tiến độ & Chứng chỉ QR (POST /api/courses/progress, POST /api/certificates/issue, GET /api/certificates/verify)

    // ==================== MODULE TIẾP THỊ SỐ (THÀNH VIÊN 2) ====================
    // TODO: Thêm API Đề thi thử SEO, Phễu Email, Affiliate (/api/mock-exams, /api/email-funnel, /api/affiliate)

    // ==================== MODULE DASHBOARD (THÀNH VIÊN 3) ====================
    // TODO: Thêm API Phân tích trực quan (GET /api/analytics)

    // Nếu là đường dẫn /api/* không khớp route nào
    if (pathname.startsWith('/api/')) {
      return sendJSON(res, 404, { error: `API không tồn tại: ${req.method} ${pathname}` });
    }

    // ==================== STATIC FILES (FRONTEND) ====================
    return serveStaticFile(res, pathname);
  } catch (err) {
    console.error('[Server Error]', err);
    return sendJSON(res, 500, { error: 'Lỗi hệ thống', detail: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`EduPrep VN Server đang chạy tại: http://localhost:${PORT}`);
});
