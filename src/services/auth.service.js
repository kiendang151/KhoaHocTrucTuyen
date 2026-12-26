const userRepo = require('../repositories/user.repository');
const certRepo = require('../repositories/certificate.repository');
const { AppError } = require('../utils/http');

function sanitizeUser(user) {
  const { password, ...safeUser } = user;
  return safeUser;
}

function hasCourseAccess(user, courseId) {
  if (!user) return false;
  if (user.membership === 'monthly' || user.membership === 'yearly') return true;
  return Array.isArray(user.purchasedCourses) && user.purchasedCourses.includes(courseId);
}

function register({ name, email, password, source }) {
  if (!name || !email || !password) {
    throw new AppError(400, 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (userRepo.findByEmail(normalizedEmail)) {
    throw new AppError(409, 'Email này đã được đăng ký.');
  }

  const newUser = userRepo.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password),
    membership: 'none',
    purchasedCourses: [],
    activeDeviceId: null,
    lastHeartbeat: 0,
    source: source || 'direct',
    createdAt: new Date().toISOString()
  });

  return sanitizeUser(newUser);
}

function login({ email, password }) {
  if (!email || !password) {
    throw new AppError(400, 'Vui lòng nhập email và mật khẩu.');
  }

  const user = userRepo.findByEmail(email);
  if (!user || user.password !== String(password)) {
    throw new AppError(401, 'Sai email hoặc mật khẩu.');
  }

  return sanitizeUser(user);
}

function getProfile(userId) {
  if (!userId) {
    throw new AppError(400, 'Thiếu tham số userId.');
  }

  const user = userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'Không tìm thấy người dùng.');
  }

  return {
    user: sanitizeUser(user),
    progress: userRepo.getProgressByUserId(userId),
    certificates: certRepo.findByUserId(userId)
  };
}

module.exports = {
  sanitizeUser,
  hasCourseAccess,
  register,
  login,
  getProfile
};
