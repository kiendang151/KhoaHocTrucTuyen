const userRepo = require('../repositories/user.repository');
const securityRepo = require('../repositories/security.repository');
const { AppError } = require('../utils/http');
const {
  hashPassword,
  verifyPassword,
  signJWT,
  sanitizeText
} = require('../utils/security');

function sanitizeUser(user) {
  const { password, ...safeUser } = user;
  return safeUser;
}

function issueUserToken(user) {
  return signJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role || 'student'
  });
}

function register({ name, email, password, source }, context = {}) {
  const cleanName = sanitizeText(name);
  const normalizedEmail = sanitizeText(email).toLowerCase();

  if (!cleanName || !normalizedEmail || !password) {
    throw new AppError(400, 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.');
  }

  if (String(password).length < 6) {
    throw new AppError(400, 'Mật khẩu phải có ít nhất 6 ký tự.');
  }

  if (userRepo.findByEmail(normalizedEmail)) {
    throw new AppError(409, 'Email này đã được đăng ký.');
  }

  const newUser = userRepo.create({
    name: cleanName,
    email: normalizedEmail,
    password: hashPassword(password),
    role: 'student',
    membership: 'none',
    purchasedCourses: [],
    purchasedMaterials: [],
    activeDeviceId: null,
    lastHeartbeat: 0,
    source: sanitizeText(source) || 'direct',
    createdAt: new Date().toISOString()
  });

  securityRepo.addLog({
    type: 'USER_REGISTERED',
    severity: 'low',
    userId: newUser.id,
    email: newUser.email,
    ip: context.ip,
    path: '/api/auth/register',
    detail: `Đăng ký tài khoản mới (nguồn: ${newUser.source}).`
  });

  return {
    user: sanitizeUser(newUser),
    token: issueUserToken(newUser)
  };
}

function login({ email, password }, context = {}) {
  const normalizedEmail = sanitizeText(email).toLowerCase();
  if (!normalizedEmail || !password) {
    throw new AppError(400, 'Vui lòng nhập email và mật khẩu.');
  }

  const user = userRepo.findByEmail(normalizedEmail);
  if (!user || !verifyPassword(password, user.password)) {
    securityRepo.addLog({
      type: 'LOGIN_FAILED',
      severity: 'medium',
      userId: user ? user.id : null,
      email: normalizedEmail,
      ip: context.ip,
      path: '/api/auth/login',
      detail: 'Đăng nhập thất bại: sai email hoặc mật khẩu.'
    });
    throw new AppError(401, 'Sai email hoặc mật khẩu.', 'INVALID_CREDENTIALS');
  }

  return {
    user: sanitizeUser(user),
    token: issueUserToken(user)
  };
}

function getProfile(requestedUserId, authPayload, context = {}) {
  const targetUserId = requestedUserId || authPayload.sub;

  // Phân quyền: học viên chỉ xem được hồ sơ của chính mình; Admin được xem mọi học viên
  if (authPayload.role !== 'admin' && targetUserId !== authPayload.sub) {
    securityRepo.addLog({
      type: 'UNAUTHORIZED_PROFILE_ACCESS',
      severity: 'high',
      userId: authPayload.sub,
      email: authPayload.email,
      ip: context.ip,
      path: '/api/users/me',
      detail: `Tài khoản ${authPayload.sub} cố xem hồ sơ của tài khoản ${targetUserId}.`
    });
    throw new AppError(403, 'Bạn không có quyền xem thông tin của tài khoản khác.', 'FORBIDDEN');
  }

  const user = userRepo.findById(targetUserId);
  if (!user) {
    throw new AppError(404, 'Không tìm thấy người dùng.');
  }

  return {
    user: sanitizeUser(user),
    progress: userRepo.getProgressByUserId(targetUserId),
    certificates: userRepo.getCertificatesByUserId(targetUserId)
  };
}

module.exports = {
  sanitizeUser,
  register,
  login,
  getProfile
};
