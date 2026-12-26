const { readDB } = require('./db.repository');

function findAllCourses() {
  return readDB().courses;
}

function findAllMemberships() {
  return readDB().memberships;
}

function findCourseById(courseId) {
  return readDB().courses.find(c => c.id === courseId) || null;
}

function findMembershipById(planId) {
  return readDB().memberships.find(m => m.id === planId) || null;
}

module.exports = {
  findAllCourses,
  findAllMemberships,
  findCourseById,
  findMembershipById
};
