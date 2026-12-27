const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'eduprep-jwt-secret-2026-v1';
const JWT_EXPIRES_IN_SEC = 24 * 60 * 60; // 24 giờ

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-XSS-Protection': '1; mode=block'
};

// ==================== PASSWORD HASHING (SCRYPT + SALT) ====================

function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt:${salt}:${derivedKey}`;
}

function verifyPassword(plainPassword, storedPassword) {
  if (typeof storedPassword !== 'string' || !storedPassword) return false;

  // Chuẩn mã hóa scrypt:<salt>:<hash>
  if (storedPassword.startsWith('scrypt:')) {
    const parts = storedPassword.split(':');
    if (parts.length !== 3) return false;
    const [, salt, storedHash] = parts;
    const derived = crypto.scryptSync(String(plainPassword), salt, 64);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  }

  // Fallback tương thích ngược nếu dữ liệu seed cũ chưa hash
  const bufA = Buffer.from(String(plainPassword), 'utf-8');
  const bufB = Buffer.from(storedPassword, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ==================== JWT (HMAC-SHA256) ====================

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf-8');
}

function signJWT(payload, expiresInSec = JWT_EXPIRES_IN_SEC) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + expiresInSec
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${signingInput}.${signature}`;
}

function verifyJWT(token) {
  if (typeof token !== 'string') return { valid: false, reason: 'MISSING_TOKEN' };
  const parts = token.split('.');
  if (parts.length !== 3) return { valid: false, reason: 'MALFORMED_TOKEN' };

  const [encodedHeader, encodedPayload, providedSig] = parts;
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const bufA = Buffer.from(providedSig, 'utf-8');
  const bufB = Buffer.from(expectedSig, 'utf-8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp && nowSec > payload.exp) {
      return { valid: false, reason: 'TOKEN_EXPIRED' };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: 'INVALID_PAYLOAD' };
  }
}

function extractBearerToken(req) {
  const authHeader = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim();
}

// ==================== INPUT SANITIZATION & AUTH GUARDS ====================

function sanitizeText(value) {
  return String(value || '')
    .replace(/[<>]/g, '')
    .trim();
}

function getClientIp(req) {
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || '127.0.0.1';
}

function requireAuth(req, { AppError, securityRepo, pathname }) {
  const token = extractBearerToken(req);
  if (!token) {
    if (securityRepo) {
      securityRepo.addLog({
        type: 'MISSING_JWT',
        severity: 'low',
        ip: getClientIp(req),
        path: pathname || req.url,
        detail: 'Truy cập API yêu cầu xác thực nhưng thiếu Bearer JWT token.'
      });
    }
    throw new AppError(401, 'Vui lòng đăng nhập (thiếu JWT token).', 'UNAUTHORIZED');
  }

  const verified = verifyJWT(token);
  if (!verified.valid) {
    if (securityRepo) {
      securityRepo.addLog({
        type: 'INVALID_JWT',
        severity: 'high',
        ip: getClientIp(req),
        path: pathname || req.url,
        detail: `JWT không hợp lệ (${verified.reason}).`
      });
    }
    throw new AppError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.', verified.reason);
  }

  return verified.payload;
}

function requireAdmin(req, deps) {
  const authUser = requireAuth(req, deps);
  if (authUser.role !== 'admin') {
    if (deps.securityRepo) {
      deps.securityRepo.addLog({
        type: 'FORBIDDEN_ADMIN_ACCESS',
        severity: 'high',
        userId: authUser.sub,
        email: authUser.email,
        ip: getClientIp(req),
        path: deps.pathname || req.url,
        detail: `Tài khoản role="${authUser.role}" cố truy cập API quản trị Admin.`
      });
    }
    throw new deps.AppError(403, 'Bạn không có quyền quản trị (Admin) để thực hiện thao tác này.', 'FORBIDDEN');
  }
  return authUser;
}

module.exports = {
  SECURITY_HEADERS,
  hashPassword,
  verifyPassword,
  signJWT,
  verifyJWT,
  extractBearerToken,
  sanitizeText,
  getClientIp,
  requireAuth,
  requireAdmin
};
