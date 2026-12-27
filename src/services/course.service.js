const courseRepo = require('../repositories/course.repository');
const userRepo = require('../repositories/user.repository');
const { hasCourseAccess } = require('./video.service');
const { AppError } = require('../utils/http');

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

module.exports = {
  listCatalog,
  getCourseDetail,
  markLessonComplete
};
