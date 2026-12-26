const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MEDIA_DIR = path.join(__dirname, 'media');

const HMAC_SECRET = process.env.HMAC_SECRET || 'eduprep-hmac-secret-2026-v1';
const DEVICE_LOCK_TIMEOUT_MS = 15000; // 15 giây không gửi heartbeat coi như đã thoát phiên
const SIGNED_URL_TTL_MS = 60000; // Signed URL có hiệu lực trong 60 giây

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

function hasCourseAccess(user, courseId) {
  if (!user) return false;
  if (user.membership === 'monthly' || user.membership === 'yearly') return true;
  return Array.isArray(user.purchasedCourses) && user.purchasedCourses.includes(courseId);
}

function signVideoPayload(userId, courseId, lessonId, deviceId, expires) {
  const payload = `${userId}:${courseId}:${lessonId}:${deviceId}:${expires}`;
  return crypto.createHmac('sha256', HMAC_SECRET).update(payload).digest('hex');
}

function verifySignatureSafe(providedSig, expectedSig) {
  if (typeof providedSig !== 'string' || typeof expectedSig !== 'string') return false;
  const bufA = Buffer.from(providedSig, 'utf-8');
  const bufB = Buffer.from(expectedSig, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateUniqueCertCode(existingCertificates) {
  const year = new Date().getFullYear();
  let code = '';
  do {
    const randomNum = crypto.randomInt(1000, 9999);
    code = `CERT-${year}-${randomNum}`;
  } while (existingCertificates.some(c => c.certCode === code));
  return code;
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

    // ==================== CHẶNG 2 (THÀNH VIÊN 1): BẢO VỆ VIDEO ====================

    // 1. Cấp Signed URL (HMAC-SHA256 + TTL) & kiểm tra chống chia sẻ nhiều thiết bị đồng thời
    if (pathname === '/api/video/sign' && req.method === 'POST') {
      const { userId, courseId, lessonId, deviceId, forceTakeover } = await parseBody(req);
      if (!userId || !courseId || !lessonId || !deviceId) {
        return sendJSON(res, 400, {
          error: 'MISSING_PARAMS',
          message: 'Thiếu thông tin userId, courseId, lessonId hoặc deviceId.'
        });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      if (!user) {
        return sendJSON(res, 404, { error: 'USER_NOT_FOUND', message: 'Người dùng không tồn tại.' });
      }

      const course = db.courses.find(c => c.id === courseId);
      if (!course) {
        return sendJSON(res, 404, { error: 'COURSE_NOT_FOUND', message: 'Khóa học không tồn tại.' });
      }

      const lesson = (course.lessons || []).find(l => l.id === lessonId);
      if (!lesson) {
        return sendJSON(res, 404, { error: 'LESSON_NOT_FOUND', message: 'Bài học không tồn tại.' });
      }

      if (!hasCourseAccess(user, courseId)) {
        return sendJSON(res, 403, {
          error: 'ACCESS_DENIED',
          message: 'Bạn chưa mua khóa học này hoặc chưa đăng ký gói thành viên.'
        });
      }

      const now = Date.now();
      const isActiveOnOtherDevice =
        user.activeDeviceId &&
        user.activeDeviceId !== deviceId &&
        now - (user.lastHeartbeat || 0) < DEVICE_LOCK_TIMEOUT_MS;

      if (isActiveOnOtherDevice && !forceTakeover) {
        return sendJSON(res, 409, {
          error: 'DEVICE_CONFLICT',
          message: `Tài khoản đang phát video trên thiết bị khác (${user.activeDeviceId}). Không cho phép xem đồng thời!`,
          activeDeviceId: user.activeDeviceId
        });
      }

      // Gán phiên hiện tại cho deviceId này
      user.activeDeviceId = deviceId;
      user.lastHeartbeat = now;
      writeDB(db);

      const expires = now + SIGNED_URL_TTL_MS;
      const sig = signVideoPayload(userId, courseId, lessonId, deviceId, expires);
      const signedUrl =
        `/api/video/stream?userId=${encodeURIComponent(userId)}` +
        `&courseId=${encodeURIComponent(courseId)}` +
        `&lessonId=${encodeURIComponent(lessonId)}` +
        `&deviceId=${encodeURIComponent(deviceId)}` +
        `&expires=${expires}` +
        `&sig=${sig}`;

      return sendJSON(res, 200, {
        signedUrl,
        expires,
        ttlSeconds: SIGNED_URL_TTL_MS / 1000,
        sig,
        deviceId
      });
    }

    // 2. Xác thực Signed URL (chữ ký + thời hạn + thiết bị) và trả luồng video
    if (pathname === '/api/video/stream' && req.method === 'GET') {
      const userId = parsedUrl.searchParams.get('userId');
      const courseId = parsedUrl.searchParams.get('courseId');
      const lessonId = parsedUrl.searchParams.get('lessonId');
      const deviceId = parsedUrl.searchParams.get('deviceId');
      const expires = parsedUrl.searchParams.get('expires');
      const sig = parsedUrl.searchParams.get('sig');

      if (!userId || !courseId || !lessonId || !deviceId || !expires || !sig) {
        return sendJSON(res, 400, {
          error: 'INVALID_PARAMS',
          message: 'Thiếu tham số xác thực Signed URL.'
        });
      }

      const expiresMs = Number(expires);
      if (!Number.isFinite(expiresMs) || Date.now() > expiresMs) {
        return sendJSON(res, 403, {
          error: 'URL_EXPIRED',
          message: 'Signed URL đã hết hạn. Vui lòng xin cấp link mới.'
        });
      }

      const expectedSig = signVideoPayload(userId, courseId, lessonId, deviceId, expires);
      if (!verifySignatureSafe(sig, expectedSig)) {
        return sendJSON(res, 403, {
          error: 'INVALID_SIGNATURE',
          message: 'Chữ ký Signed URL không hợp lệ (nghi vấn giả mạo URL)!'
        });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      if (!user || !hasCourseAccess(user, courseId)) {
        return sendJSON(res, 403, {
          error: 'ACCESS_DENIED',
          message: 'Tài khoản không có quyền truy cập nội dung này.'
        });
      }

      if (user.activeDeviceId !== deviceId) {
        return sendJSON(res, 409, {
          error: 'SESSION_REVOKED',
          message: 'Phiên phát video đã bị thiết bị khác chiếm quyền.'
        });
      }

      const course = db.courses.find(c => c.id === courseId);
      const lesson = course ? (course.lessons || []).find(l => l.id === lessonId) : null;

      // Nếu tồn tại file media/sample-lesson.mp4 thì stream thực tế với HTTP Range (206)
      const mp4Path = path.join(MEDIA_DIR, 'sample-lesson.mp4');
      if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 0) {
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

      // Chế độ stream bài giảng mô phỏng khi chưa đặt file MP4 vào thư mục media/
      return sendJSON(res, 200, {
        status: 'STREAM_AUTHORIZED',
        courseId,
        lessonId,
        courseTitle: course ? course.title : courseId,
        lessonTitle: lesson ? lesson.title : lessonId,
        duration: lesson ? lesson.duration : '15:00',
        watermarkedUser: `${user.name} (${user.email}) • Device: ${deviceId}`,
        verifiedAt: new Date().toISOString()
      });
    }

    // 3. Heartbeat định kỳ để duy trì phiên & phát hiện xung đột thiết bị
    if (pathname === '/api/video/heartbeat' && req.method === 'POST') {
      const { userId, deviceId } = await parseBody(req);
      if (!userId || !deviceId) {
        return sendJSON(res, 400, { error: 'Thiếu userId hoặc deviceId.' });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      if (!user) {
        return sendJSON(res, 404, { error: 'Người dùng không tồn tại.' });
      }

      if (user.activeDeviceId && user.activeDeviceId !== deviceId) {
        return sendJSON(res, 409, {
          error: 'DEVICE_CONFLICT',
          message: `Phiên xem video đã bị ngắt do thiết bị khác (${user.activeDeviceId}) đang sử dụng tài khoản này!`,
          activeDeviceId: user.activeDeviceId
        });
      }

      user.activeDeviceId = deviceId;
      user.lastHeartbeat = Date.now();
      writeDB(db);
      return sendJSON(res, 200, {
        ok: true,
        activeDeviceId: deviceId,
        serverTime: user.lastHeartbeat
      });
    }

    // 4. Dừng phát video và giải phóng khóa thiết bị
    if (pathname === '/api/video/stop' && req.method === 'POST') {
      const { userId, deviceId } = await parseBody(req);
      if (!userId || !deviceId) {
        return sendJSON(res, 400, { error: 'Thiếu userId hoặc deviceId.' });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      if (user && user.activeDeviceId === deviceId) {
        user.activeDeviceId = null;
        user.lastHeartbeat = 0;
        writeDB(db);
      }

      return sendJSON(res, 200, { ok: true, released: true });
    }

    // ==================== CHẶNG 2 (THÀNH VIÊN 1): TIẾN ĐỘ & CHỨNG CHỈ QR ====================

    // 5. Lưu tiến độ hoàn thành bài học
    if (pathname === '/api/courses/progress' && req.method === 'POST') {
      const { userId, courseId, lessonId } = await parseBody(req);
      if (!userId || !courseId || !lessonId) {
        return sendJSON(res, 400, { error: 'Thiếu userId, courseId hoặc lessonId.' });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      const course = db.courses.find(c => c.id === courseId);
      if (!user || !course) {
        return sendJSON(res, 404, { error: 'Không tìm thấy học viên hoặc khóa học.' });
      }

      if (!hasCourseAccess(user, courseId)) {
        return sendJSON(res, 403, { error: 'Bạn chưa có quyền học khóa học này.' });
      }

      const lessonExists = (course.lessons || []).some(l => l.id === lessonId);
      if (!lessonExists) {
        return sendJSON(res, 404, { error: 'Bài học không thuộc khóa học này.' });
      }

      if (!db.progress) db.progress = {};
      if (!db.progress[userId]) db.progress[userId] = {};
      if (!Array.isArray(db.progress[userId][courseId])) db.progress[userId][courseId] = [];

      if (!db.progress[userId][courseId].includes(lessonId)) {
        db.progress[userId][courseId].push(lessonId);
        writeDB(db);
      }

      const completedLessons = db.progress[userId][courseId];
      const totalLessons = course.lessons.length;
      const progressPercent = totalLessons > 0 ? Math.round((completedLessons.length / totalLessons) * 100) : 0;

      return sendJSON(res, 200, {
        completedLessons,
        totalLessons,
        progressPercent,
        canIssueCertificate: completedLessons.length >= totalLessons
      });
    }

    // 6. Cấp chứng chỉ điện tử có mã xác thực QR khi hoàn thành 100% khóa học
    if (pathname === '/api/certificates/issue' && req.method === 'POST') {
      const { userId, courseId } = await parseBody(req);
      if (!userId || !courseId) {
        return sendJSON(res, 400, { error: 'Thiếu userId hoặc courseId.' });
      }

      const db = readDB();
      const user = db.users.find(u => u.id === userId);
      const course = db.courses.find(c => c.id === courseId);
      if (!user || !course) {
        return sendJSON(res, 404, { error: 'Không tìm thấy học viên hoặc khóa học.' });
      }

      const completed = (db.progress && db.progress[userId] && db.progress[userId][courseId]) || [];
      const totalLessons = (course.lessons || []).length;
      if (completed.length < totalLessons) {
        return sendJSON(res, 400, {
          error: 'INCOMPLETE_COURSE',
          message: `Bạn mới hoàn thành ${completed.length}/${totalLessons} bài học. Cần hoàn thành 100% để nhận chứng chỉ.`
        });
      }

      let cert = db.certificates.find(c => c.userId === userId && c.courseId === courseId);
      let statusCode = 200;

      if (!cert) {
        cert = {
          certCode: generateUniqueCertCode(db.certificates),
          userId: user.id,
          userName: user.name,
          courseId: course.id,
          courseTitle: course.title,
          issuedAt: new Date().toISOString()
        };
        db.certificates.push(cert);
        writeDB(db);
        statusCode = 201;
      }

      return sendJSON(res, statusCode, {
        certificate: cert,
        verifyUrl: `/verify.html?code=${encodeURIComponent(cert.certCode)}`
      });
    }

    // 7. Tra cứu & xác thực chứng chỉ điện tử qua mã (dùng khi quét QR)
    if (pathname === '/api/certificates/verify' && req.method === 'GET') {
      const code = (parsedUrl.searchParams.get('code') || '').trim().toUpperCase();
      if (!code) {
        return sendJSON(res, 400, { valid: false, message: 'Vui lòng nhập mã chứng chỉ.' });
      }

      const db = readDB();
      const cert = db.certificates.find(c => c.certCode.toUpperCase() === code);
      if (!cert) {
        return sendJSON(res, 404, {
          valid: false,
          message: 'Không tìm thấy chứng chỉ hợp lệ với mã này.'
        });
      }

      return sendJSON(res, 200, { valid: true, certificate: cert });
    }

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
