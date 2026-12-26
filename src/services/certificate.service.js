const crypto = require('crypto');
const userRepo = require('../repositories/user.repository');
const courseRepo = require('../repositories/course.repository');
const certRepo = require('../repositories/certificate.repository');
const { AppError } = require('../utils/http');

function generateUniqueCertCode() {
  const existing = certRepo.findAll();
  const year = new Date().getFullYear();
  let code = '';
  do {
    const randomNum = crypto.randomInt(1000, 9999);
    code = `CERT-${year}-${randomNum}`;
  } while (existing.some(c => c.certCode === code));
  return code;
}

function issueCertificate({ courseId }, authPayload) {
  const userId = authPayload.sub;
  if (!courseId) {
    throw new AppError(400, 'Thiếu courseId.');
  }

  const user = userRepo.findById(userId);
  const course = courseRepo.findCourseById(courseId);
  if (!user || !course) {
    throw new AppError(404, 'Không tìm thấy học viên hoặc khóa học.');
  }

  const progress = userRepo.getProgressByUserId(userId);
  const completed = progress[courseId] || [];
  const totalLessons = (course.lessons || []).length;

  if (completed.length < totalLessons) {
    throw new AppError(
      400,
      `Bạn mới hoàn thành ${completed.length}/${totalLessons} bài học. Cần hoàn thành 100% để nhận chứng chỉ.`,
      'INCOMPLETE_COURSE'
    );
  }

  let cert = certRepo.findByUserAndCourse(userId, courseId);
  let created = false;

  if (!cert) {
    cert = certRepo.create({
      certCode: generateUniqueCertCode(),
      userId: user.id,
      userName: user.name,
      courseId: course.id,
      courseTitle: course.title,
      issuedAt: new Date().toISOString()
    });
    created = true;
  }

  return {
    created,
    certificate: cert,
    verifyUrl: `/verify.html?code=${encodeURIComponent(cert.certCode)}`
  };
}

function verifyCertificate(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    throw new AppError(400, 'Vui lòng nhập mã chứng chỉ.', null, { valid: false });
  }

  const cert = certRepo.findByCode(cleanCode);
  if (!cert) {
    throw new AppError(404, 'Không tìm thấy chứng chỉ hợp lệ với mã này.', null, { valid: false });
  }

  return { valid: true, certificate: cert };
}

module.exports = {
  issueCertificate,
  verifyCertificate
};
