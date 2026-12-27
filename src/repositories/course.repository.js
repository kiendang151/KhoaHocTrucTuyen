const { readDB, writeDB } = require('./db.repository');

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

function createCourse(courseData) {
  const db = readDB();
  const nextNum = db.courses.length + 1;
  const price = Number(courseData.price) || 0;
  const newCourse = {
    id: courseData.id || `c${nextNum}`,
    title: courseData.title,
    category: courseData.category || 'IELTS Nền tảng',
    price,
    monthlyPrice: price,
    yearlyPrice: price,
    instructor: courseData.instructor || 'Giảng viên EduPrep',
    description: courseData.description || '',
    lessons: Array.isArray(courseData.lessons) ? courseData.lessons : []
  };
  db.courses.push(newCourse);
  writeDB(db);
  return newCourse;
}

function updateCourse(courseId, updates) {
  const db = readDB();
  const idx = db.courses.findIndex(c => c.id === courseId);
  if (idx === -1) return null;

  const existing = db.courses[idx];
  const updated = {
    ...existing,
    ...(updates.title !== undefined ? { title: updates.title } : {}),
    ...(updates.category !== undefined ? { category: updates.category } : {}),
    ...(updates.price !== undefined
      ? {
          price: Number(updates.price),
          monthlyPrice: Number(updates.price),
          yearlyPrice: Number(updates.price)
        }
      : {}),
    ...(updates.instructor !== undefined ? { instructor: updates.instructor } : {}),
    ...(updates.description !== undefined ? { description: updates.description } : {}),
    ...(Array.isArray(updates.lessons) ? { lessons: updates.lessons } : {})
  };

  db.courses[idx] = updated;
  writeDB(db);
  return updated;
}

function deleteCourse(courseId) {
  const db = readDB();
  const idx = db.courses.findIndex(c => c.id === courseId);
  if (idx === -1) return null;
  const [removed] = db.courses.splice(idx, 1);
  writeDB(db);
  return removed;
}

module.exports = {
  findAllCourses,
  findAllMemberships,
  findCourseById,
  findMembershipById,
  createCourse,
  updateCourse,
  deleteCourse
};
