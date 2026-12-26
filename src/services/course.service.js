const courseRepo = require('../repositories/course.repository');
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

module.exports = {
  listCatalog,
  getCourseDetail
};
