const fs = require('fs');
const path = require('path');
const courseRepo = require('../repositories/course.repository');
const userRepo = require('../repositories/user.repository');
const securityRepo = require('../repositories/security.repository');
const { hasCourseAccess, hasLessonAccess } = require('./video.service');
const { AppError } = require('../utils/http');

const MATERIALS_DIR = path.resolve(__dirname, '..', '..', 'materials');

function listCatalog() {
  return {
    courses: courseRepo.findAllCourses(),
    memberships: courseRepo.findAllMemberships()
  };
}

function getCourseDetail(courseId) {
  const course = courseRepo.findCourseById(courseId);
  if (!course) {
    throw new AppError(404, 'Không tìm thấy khóa học.');
  }
  return course;
}

function markLessonComplete({ courseId, lessonId }, authPayload) {
  const userId = authPayload.sub;
  if (!courseId || !lessonId) {
    throw new AppError(400, 'Thiếu courseId hoặc lessonId.');
  }

  const user = userRepo.findById(userId);
  const course = courseRepo.findCourseById(courseId);
  if (!user || !course) {
    throw new AppError(404, 'Không tìm thấy học viên hoặc khóa học.');
  }

  if (!hasCourseAccess(user, courseId)) {
    throw new AppError(403, 'Bạn chưa có quyền học khóa học này.');
  }

  const lessonExists = (course.lessons || []).some(l => l.id === lessonId);
  if (!lessonExists) {
    throw new AppError(404, 'Bài học không thuộc khóa học này.');
  }

  const completedLessons = userRepo.addCompletedLesson(userId, courseId, lessonId);
  const totalLessons = course.lessons.length;
  const progressPercent = totalLessons > 0 ? Math.round((completedLessons.length / totalLessons) * 100) : 0;

  return {
    completedLessons,
    totalLessons,
    progressPercent,
    canIssueCertificate: completedLessons.length >= totalLessons
  };
}

function getLessonPdfInfo({ courseId, lessonId }, authPayload, context = {}) {
  const userId = authPayload.sub;
  const user = userRepo.findById(userId);
  const course = courseRepo.findCourseById(courseId);
  if (!user || !course) {
    throw new AppError(404, 'Không tìm thấy học viên hoặc khóa học.');
  }

  const lesson = (course.lessons || []).find(l => l.id === lessonId);
  if (!lesson) {
    throw new AppError(404, 'Bài học không tồn tại trong khóa học này.');
  }

  if (!hasLessonAccess(user, course, lessonId)) {
    securityRepo.addLog({
      type: 'PDF_ACCESS_DENIED',
      severity: 'medium',
      userId,
      email: user.email,
      ip: context.ip,
      path: `/api/courses/${courseId}/lessons/${lessonId}/pdf`,
      detail: `Tài khoản ${user.email} chưa mua khóa ${courseId} nhưng cố tải tài liệu PDF bài ${lessonId}.`
    });
    throw new AppError(
      403,
      'Bạn chưa đăng ký khóa học này hoặc gói Pro nên không thể xem/tải tài liệu PDF bài này.',
      'ACCESS_DENIED'
    );
  }

  const safeCourseId = String(courseId).replace(/[^a-zA-Z0-9_-]/g, '');
  const safeLessonId = String(lessonId).replace(/[^a-zA-Z0-9_-]/g, '');
  const pdfPath = path.join(MATERIALS_DIR, `${safeCourseId}-${safeLessonId}.pdf`);
  if (!pdfPath.startsWith(MATERIALS_DIR) || !fs.existsSync(pdfPath)) {
    throw new AppError(404, 'Tài liệu PDF của bài học này đang được cập nhật.');
  }

  return {
    pdfPath,
    fileName: `EduPrep-${safeCourseId}-${safeLessonId}.pdf`,
    course,
    lesson
  };
}

module.exports = {
  listCatalog,
  getCourseDetail,
  markLessonComplete,
  getLessonPdfInfo
};
