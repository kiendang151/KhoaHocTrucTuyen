const fs = require('fs');
const path = require('path');
const courseRepo = require('../repositories/course.repository');
const userRepo = require('../repositories/user.repository');
const securityRepo = require('../repositories/security.repository');
const { hasCourseAccess, hasLessonAccess } = require('./video.service');
const { AppError } = require('../utils/http');

const MATERIALS_DIR = path.resolve(__dirname, '..', '..', 'materials');

function listCatalog() {
  const courses = courseRepo.findAllCourses();
  const memberships = courseRepo.findAllMemberships();
  const materials = courseRepo.findAllMaterials();
  return {
    courses,
    memberships,
    materials,
    totalCatalogCount: courses.length + memberships.length + materials.length
  };
}

function hasMaterialAccess(user, materialId) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.membership === 'monthly' || user.membership === 'yearly') return true;
  return Array.isArray(user.purchasedMaterials) && user.purchasedMaterials.includes(materialId);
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

function getMaterialPdfInfo({ materialId }, authPayload, context = {}) {
  const userId = authPayload.sub;
  const user = userRepo.findById(userId);
  const material = courseRepo.findMaterialById(materialId);
  if (!user || !material) {
    throw new AppError(404, 'Không tìm thấy học viên hoặc tài liệu ôn thi.');
  }

  if (!hasMaterialAccess(user, material.id)) {
    securityRepo.addLog({
      type: 'PDF_ACCESS_DENIED',
      severity: 'medium',
      userId,
      email: user.email,
      ip: context.ip,
      path: `/api/courses/materials/${material.id}/pdf`,
      detail: `Tài khoản ${user.email} chưa mua tài liệu ${material.id} nhưng cố tải file PDF.`
    });
    throw new AppError(
      403,
      'Bạn chưa sở hữu tài liệu này hoặc Gói Thành Viên Pro nên không thể tải file PDF.',
      'ACCESS_DENIED'
    );
  }

  const safeKey = String(material.samplePdfKey || 'c1-l1').replace(/[^a-zA-Z0-9_-]/g, '');
  const pdfPath = path.join(MATERIALS_DIR, `${safeKey}.pdf`);
  if (!pdfPath.startsWith(MATERIALS_DIR) || !fs.existsSync(pdfPath)) {
    throw new AppError(404, 'File PDF của tài liệu này đang được cập nhật.');
  }

  return {
    pdfPath,
    fileName: `EduPrep-${material.id}.pdf`,
    material
  };
}

module.exports = {
  listCatalog,
  getCourseDetail,
  markLessonComplete,
  getLessonPdfInfo,
  getMaterialPdfInfo,
  hasMaterialAccess
};
