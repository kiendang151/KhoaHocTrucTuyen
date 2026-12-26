const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const userRepo = require('../repositories/user.repository');
const courseRepo = require('../repositories/course.repository');
const securityRepo = require('../repositories/security.repository');
const eventRepo = require('../repositories/event.repository');
const { AppError } = require('../utils/http');

const MEDIA_DIR = path.resolve(__dirname, '..', '..', 'media');
const HMAC_SECRET = process.env.HMAC_SECRET || 'eduprep-hmac-secret-2026-v1';
const DEVICE_LOCK_TIMEOUT_MS = 15000;
const SIGNED_URL_TTL_MS = 60000;

function hasCourseAccess(user, courseId) {
  if (!user) return false;
  if (user.role === 'admin') return true;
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

function createSignedUrl({ courseId, lessonId, deviceId, forceTakeover }, authPayload, context = {}) {
  const userId = authPayload.sub;
  if (!courseId || !lessonId || !deviceId) {
    throw new AppError(400, 'Thiếu thông tin courseId, lessonId hoặc deviceId.', 'MISSING_PARAMS');
  }

  const user = userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'Người dùng không tồn tại.', 'USER_NOT_FOUND');
  }

  const course = courseRepo.findCourseById(courseId);
  if (!course) {
    throw new AppError(404, 'Khóa học không tồn tại.', 'COURSE_NOT_FOUND');
  }

  const lesson = (course.lessons || []).find(l => l.id === lessonId);
  if (!lesson) {
    throw new AppError(404, 'Bài học không tồn tại.', 'LESSON_NOT_FOUND');
  }

  if (!hasCourseAccess(user, courseId)) {
    securityRepo.addLog({
      type: 'VIDEO_ACCESS_DENIED',
      severity: 'medium',
      userId,
      email: user.email,
      ip: context.ip,
      path: '/api/video/sign',
      detail: `Tài khoản ${user.email} chưa mua khóa ${courseId} nhưng cố xin Signed URL.`
    });
    throw new AppError(
      403,
      'Bạn chưa mua khóa học này hoặc chưa đăng ký gói thành viên.',
      'ACCESS_DENIED'
    );
  }

  const now = Date.now();
  const isActiveOnOtherDevice =
    user.activeDeviceId &&
    user.activeDeviceId !== deviceId &&
    now - (user.lastHeartbeat || 0) < DEVICE_LOCK_TIMEOUT_MS;

  if (isActiveOnOtherDevice && !forceTakeover) {
    securityRepo.addLog({
      type: 'CONCURRENT_DEVICE_BLOCKED',
      severity: 'high',
      userId,
      email: user.email,
      ip: context.ip,
      path: '/api/video/sign',
      detail: `Phát hiện chia sẻ tài khoản: thiết bị ${deviceId} cố xem đồng thời với ${user.activeDeviceId}.`
    });
    throw new AppError(
      409,
      `Tài khoản đang phát video trên thiết bị khác (${user.activeDeviceId}). Không cho phép xem đồng thời!`,
      'DEVICE_CONFLICT',
      { activeDeviceId: user.activeDeviceId }
    );
  }

  userRepo.updateDeviceSession(userId, deviceId, now);

  eventRepo.addEvent({
    eventName: 'video_play',
    userId,
    courseId,
    utmSource: user.source || 'direct',
    deviceType: context.deviceType || 'desktop',
    path: `/course.html?courseId=${courseId}`
  });

  const expires = now + SIGNED_URL_TTL_MS;
  const sig = signVideoPayload(userId, courseId, lessonId, deviceId, expires);
  const signedUrl =
    `/api/video/stream?userId=${encodeURIComponent(userId)}` +
    `&courseId=${encodeURIComponent(courseId)}` +
    `&lessonId=${encodeURIComponent(lessonId)}` +
    `&deviceId=${encodeURIComponent(deviceId)}` +
    `&expires=${expires}` +
    `&sig=${sig}`;

  return {
    signedUrl,
    expires,
    ttlSeconds: SIGNED_URL_TTL_MS / 1000,
    sig,
    deviceId
  };
}

function authorizeStream({ userId, courseId, lessonId, deviceId, expires, sig }, context = {}) {
  if (!userId || !courseId || !lessonId || !deviceId || !expires || !sig) {
    throw new AppError(400, 'Thiếu tham số xác thực Signed URL.', 'INVALID_PARAMS');
  }

  const expiresMs = Number(expires);
  if (!Number.isFinite(expiresMs) || Date.now() > expiresMs) {
    securityRepo.addLog({
      type: 'SIGNED_URL_EXPIRED',
      severity: 'medium',
      userId,
      ip: context.ip,
      path: '/api/video/stream',
      detail: `Truy cập luồng video ${courseId}/${lessonId} bằng Signed URL đã hết hạn.`
    });
    throw new AppError(403, 'Signed URL đã hết hạn. Vui lòng xin cấp link mới.', 'URL_EXPIRED');
  }

  const expectedSig = signVideoPayload(userId, courseId, lessonId, deviceId, expires);
  if (!verifySignatureSafe(sig, expectedSig)) {
    securityRepo.addLog({
      type: 'SIGNED_URL_TAMPERED',
      severity: 'high',
      userId,
      ip: context.ip,
      path: '/api/video/stream',
      detail: `Chữ ký HMAC-SHA256 bị giả mạo trên Signed URL của ${courseId}/${lessonId}!`
    });
    throw new AppError(
      403,
      'Chữ ký Signed URL không hợp lệ (nghi vấn giả mạo URL)!',
      'INVALID_SIGNATURE'
    );
  }

  const user = userRepo.findById(userId);
  if (!user || !hasCourseAccess(user, courseId)) {
    throw new AppError(403, 'Tài khoản không có quyền truy cập nội dung này.', 'ACCESS_DENIED');
  }

  if (user.activeDeviceId !== deviceId) {
    securityRepo.addLog({
      type: 'SESSION_REVOKED',
      severity: 'medium',
      userId,
      email: user.email,
      ip: context.ip,
      path: '/api/video/stream',
      detail: `Thiết bị ${deviceId} bị từ chối phát do phiên đã chuyển sang ${user.activeDeviceId}.`
    });
    throw new AppError(409, 'Phiên phát video đã bị thiết bị khác chiếm quyền.', 'SESSION_REVOKED');
  }

  const course = courseRepo.findCourseById(courseId);
  const lesson = course ? (course.lessons || []).find(l => l.id === lessonId) : null;
  const mp4Path = path.join(MEDIA_DIR, 'sample-lesson.mp4');
  const hasMp4 = fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 0;

  return {
    mp4Path: hasMp4 ? mp4Path : null,
    streamInfo: {
      status: 'STREAM_AUTHORIZED',
      courseId,
      lessonId,
      courseTitle: course ? course.title : courseId,
      lessonTitle: lesson ? lesson.title : lessonId,
      duration: lesson ? lesson.duration : '15:00',
      watermarkedUser: `${user.name} (${user.email}) • Device: ${deviceId}`,
      verifiedAt: new Date().toISOString()
    }
  };
}

function heartbeat({ deviceId }, authPayload, context = {}) {
  const userId = authPayload.sub;
  if (!deviceId) {
    throw new AppError(400, 'Thiếu deviceId.');
  }

  const user = userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'Người dùng không tồn tại.');
  }

  if (user.activeDeviceId && user.activeDeviceId !== deviceId) {
    securityRepo.addLog({
      type: 'CONCURRENT_DEVICE_KICKED',
      severity: 'high',
      userId,
      email: user.email,
      ip: context.ip,
      path: '/api/video/heartbeat',
      detail: `Ngắt phiên thiết bị ${deviceId} do ${user.activeDeviceId} đã chiếm quyền.`
    });
    throw new AppError(
      409,
      `Phiên xem video đã bị ngắt do thiết bị khác (${user.activeDeviceId}) đang sử dụng tài khoản này!`,
      'DEVICE_CONFLICT',
      { activeDeviceId: user.activeDeviceId }
    );
  }

  const serverTime = Date.now();
  userRepo.updateDeviceSession(userId, deviceId, serverTime);
  return { ok: true, activeDeviceId: deviceId, serverTime };
}

function stopPlayback({ deviceId }, authPayload) {
  const userId = authPayload.sub;
  if (!deviceId) {
    throw new AppError(400, 'Thiếu deviceId.');
  }

  const user = userRepo.findById(userId);
  if (user && user.activeDeviceId === deviceId) {
    userRepo.updateDeviceSession(userId, null, 0);
  }
  return { ok: true, released: true };
}

module.exports = {
  hasCourseAccess,
  createSignedUrl,
  authorizeStream,
  heartbeat,
  stopPlayback
};
