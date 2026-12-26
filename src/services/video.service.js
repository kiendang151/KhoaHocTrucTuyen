const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const userRepo = require('../repositories/user.repository');
const courseRepo = require('../repositories/course.repository');
const { hasCourseAccess } = require('./auth.service');
const { AppError } = require('../utils/http');

const MEDIA_DIR = path.resolve(__dirname, '..', '..', 'media');
const HMAC_SECRET = process.env.HMAC_SECRET || 'eduprep-hmac-secret-2026-v1';
const DEVICE_LOCK_TIMEOUT_MS = 15000;
const SIGNED_URL_TTL_MS = 60000;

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

function createSignedUrl({ userId, courseId, lessonId, deviceId, forceTakeover }) {
  if (!userId || !courseId || !lessonId || !deviceId) {
    throw new AppError(400, 'Thiếu thông tin userId, courseId, lessonId hoặc deviceId.', 'MISSING_PARAMS');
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
    throw new AppError(
      409,
      `Tài khoản đang phát video trên thiết bị khác (${user.activeDeviceId}). Không cho phép xem đồng thời!`,
      'DEVICE_CONFLICT',
      { activeDeviceId: user.activeDeviceId }
    );
  }

  userRepo.updateDeviceSession(userId, deviceId, now);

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

function authorizeStream({ userId, courseId, lessonId, deviceId, expires, sig }) {
  if (!userId || !courseId || !lessonId || !deviceId || !expires || !sig) {
    throw new AppError(400, 'Thiếu tham số xác thực Signed URL.', 'INVALID_PARAMS');
  }

  const expiresMs = Number(expires);
  if (!Number.isFinite(expiresMs) || Date.now() > expiresMs) {
    throw new AppError(403, 'Signed URL đã hết hạn. Vui lòng xin cấp link mới.', 'URL_EXPIRED');
  }

  const expectedSig = signVideoPayload(userId, courseId, lessonId, deviceId, expires);
  if (!verifySignatureSafe(sig, expectedSig)) {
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

function heartbeat({ userId, deviceId }) {
  if (!userId || !deviceId) {
    throw new AppError(400, 'Thiếu userId hoặc deviceId.');
  }

  const user = userRepo.findById(userId);
  if (!user) {
    throw new AppError(404, 'Người dùng không tồn tại.');
  }

  if (user.activeDeviceId && user.activeDeviceId !== deviceId) {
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

function stopPlayback({ userId, deviceId }) {
  if (!userId || !deviceId) {
    throw new AppError(400, 'Thiếu userId hoặc deviceId.');
  }

  const user = userRepo.findById(userId);
  if (user && user.activeDeviceId === deviceId) {
    userRepo.updateDeviceSession(userId, null, 0);
  }
  return { ok: true, released: true };
}

module.exports = {
  createSignedUrl,
  authorizeStream,
  heartbeat,
  stopPlayback
};
